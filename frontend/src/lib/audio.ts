import type { AccentType, BackendMode } from '../types';

export interface AudioPlayResult {
  ok: boolean;
  source: 'memory' | 'server' | 'remote' | 'webspeech' | 'blocked' | 'cancelled' | 'error';
}

let activeAudio: HTMLAudioElement | null = null;
let activeUtterance: SpeechSynthesisUtterance | null = null;
let activeStopResolver: (() => void) | null = null;
let cachedVoices: SpeechSynthesisVoice[] = [];
let speechEnabledMode: BackendMode = 'server';
let audioApiBase = '';
let playSeq = 0;

// In-memory decoded Blob URL cache for instant 0ms replay
const blobCache = new Map<string, string>();
// Deduplicate concurrent fetches for the same word/accent
const inflightFetches = new Map<string, Promise<string | null>>();

export function setAudioBackendMode(mode: BackendMode): void {
  speechEnabledMode = mode;
}

export function setAudioApiBase(base: string): void {
  audioApiBase = base.replace(/\/+$/, '');
}

function loadVoices(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  const v = window.speechSynthesis.getVoices();
  if (v.length > 0) cachedVoices = v;
  return cachedVoices;
}

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  loadVoices();
  window.speechSynthesis.onvoiceschanged = () => {
    loadVoices();
  };
}

export function stopAudio(): void {
  // Resolve any pending playback promise so loops (like WordbookBrowser player) never deadlock
  const resolver = activeStopResolver;
  activeStopResolver = null;
  if (resolver) {
    try {
      resolver();
    } catch {
      // ignore
    }
  }

  if (activeAudio) {
    try {
      activeAudio.onended = null;
      activeAudio.onerror = null;
      activeAudio.pause();
      activeAudio.currentTime = 0;
    } catch {
      // ignore
    }
    activeAudio = null;
  }

  activeUtterance = null;
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
        window.speechSynthesis.cancel();
      }
    } catch {
      // ignore
    }
  }
}

function pickInstantLocalVoice(targetLang: string): SpeechSynthesisVoice | undefined {
  const voices = loadVoices();
  if (voices.length === 0) return undefined;
  const langLower = targetLang.toLowerCase();
  const prefix = langLower.slice(0, 2);

  // CRITICAL FOR RELIABILITY: Strongly prefer localService === true voices!
  // Remote/Online voices in Chrome/Edge stream over Microsoft/Google servers and often stall silently in China.
  const localExact = voices.filter((v) => v.localService && v.lang.toLowerCase() === langLower);
  if (localExact.length > 0) {
    return (
      localExact.find((v) => /zira|david|mark|samantha|alex|aria|jenny|daniel|serena|huihui|yaoyao/i.test(v.name)) ||
      localExact[0]
    );
  }

  // Prefer ANY local English voice (e.g. Microsoft Zira en-US) over a stalling remote en-GB voice!
  const localPrefix = voices.filter((v) => v.localService && v.lang.toLowerCase().startsWith(prefix));
  if (localPrefix.length > 0) {
    return (
      localPrefix.find((v) => /zira|david|mark|samantha|alex|daniel|serena/i.test(v.name)) ||
      localPrefix[0]
    );
  }

  // Last resort only if zero local voices exist for this language
  return (
    voices.find((v) => v.lang.toLowerCase() === langLower) ||
    voices.find((v) => v.lang.toLowerCase().startsWith(prefix))
  );
}

export function speakViaWebSpeech(
  text: string,
  accent: AccentType = 'us',
  rate = 1.0,
  langOverride?: string,
  expectedSeq?: number
): Promise<AudioPlayResult> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      resolve({ ok: false, source: 'error' });
      return;
    }

    let settled = false;
    let safetyTimer: number | null = null;
    let startDelayTimer: number | null = null;

    const finish = (res: AudioPlayResult) => {
      if (settled) return;
      settled = true;
      if (safetyTimer !== null) window.clearTimeout(safetyTimer);
      if (startDelayTimer !== null) window.clearTimeout(startDelayTimer);
      if (activeStopResolver === cancelFinish) activeStopResolver = null;
      if (activeUtterance === utterRef) activeUtterance = null;
      resolve(res);
    };

    const cancelFinish = () => finish({ ok: false, source: 'cancelled' });
    activeStopResolver = cancelFinish;

    let utterRef: SpeechSynthesisUtterance | null = null;

    const doSpeak = () => {
      if (settled) return;
      if (expectedSeq !== undefined && expectedSeq !== playSeq) {
        finish({ ok: false, source: 'cancelled' });
        return;
      }
      try {
        const utter = new SpeechSynthesisUtterance(text);
        utterRef = utter;
        // Keep module-level reference to prevent Chromium garbage-collecting utter mid-speech!
        activeUtterance = utter;

        const targetLang = langOverride || (accent === 'uk' ? 'en-GB' : 'en-US');
        utter.lang = targetLang;
        utter.rate = Math.max(0.5, Math.min(2.0, rate));

        const voice = pickInstantLocalVoice(targetLang);
        if (voice) utter.voice = voice;

        utter.onend = () => finish({ ok: true, source: 'webspeech' });
        utter.onerror = (ev) => {
          const errCode = (ev as SpeechSynthesisErrorEvent)?.error;
          if (errCode === 'not-allowed') {
            finish({ ok: false, source: 'blocked' });
          } else if (errCode === 'canceled' || errCode === 'interrupted') {
            finish({ ok: false, source: 'cancelled' });
          } else {
            finish({ ok: false, source: 'error' });
          }
        };

        // Safety timeout so player queues never deadlock if browser fails to fire onend
        safetyTimer = window.setTimeout(
          () => finish({ ok: true, source: 'webspeech' }),
          Math.max(4500, Math.round((text.length * 160) / Math.max(0.6, rate)))
        );

        // Resume first in case Chromium auto-paused speechSynthesis while tab was idle
        try {
          window.speechSynthesis.resume();
        } catch {
          // ignore
        }
        window.speechSynthesis.speak(utter);
      } catch {
        finish({ ok: false, source: 'error' });
      }
    };

    // Chromium Windows bug: calling cancel() and speak() synchronously swallows the new utterance!
    // Wait 40ms after cancel() so Chromium flushes the speech queue cleanly.
    const needsFlush = window.speechSynthesis.speaking || window.speechSynthesis.pending;
    if (needsFlush) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
      startDelayTimer = window.setTimeout(doSpeak, 40);
    } else {
      doSpeak();
    }
  });
}

function playAudioUrl(
  url: string,
  rate: number,
  source: 'memory' | 'server' | 'remote'
): Promise<AudioPlayResult> {
  return new Promise((resolve) => {
    const audio = new Audio(url);
    audio.preload = 'auto';
    audio.playbackRate = Math.max(0.5, Math.min(2.0, rate));
    activeAudio = audio;

    let settled = false;
    const finish = (res: AudioPlayResult) => {
      if (settled) return;
      settled = true;
      audio.onended = null;
      audio.onerror = null;
      if (activeAudio === audio) activeAudio = null;
      if (activeStopResolver === onStop) activeStopResolver = null;
      resolve(res);
    };

    const onStop = () => finish({ ok: false, source: 'cancelled' });
    activeStopResolver = onStop;

    audio.onended = () => finish({ ok: true, source });
    audio.onerror = () => finish({ ok: false, source: 'error' });

    const playPromise = audio.play();
    if (playPromise) {
      playPromise.catch((err: unknown) => {
        const name = (err as { name?: string })?.name || '';
        if (name === 'NotAllowedError') {
          finish({ ok: false, source: 'blocked' });
        } else if (name === 'AbortError') {
          finish({ ok: false, source: 'cancelled' });
        } else {
          finish({ ok: false, source: 'error' });
        }
      });
    }
  });
}

function fetchServerTtsBlob(
  text: string,
  accent: 'us' | 'uk' | 'zh',
  timeoutMs: number
): Promise<string | null> {
  const key = `${accent}:${text.toLowerCase()}`;
  const cached = blobCache.get(key);
  if (cached) return Promise.resolve(cached);

  const existing = inflightFetches.get(key);
  if (existing) {
    // Share the single in-flight network request, bounded by caller timeout
    return new Promise((resolve) => {
      let done = false;
      const timer = window.setTimeout(() => {
        if (!done) {
          done = true;
          resolve(null);
        }
      }, timeoutMs);
      existing.then((url) => {
        if (!done) {
          done = true;
          window.clearTimeout(timer);
          resolve(url);
        }
      });
    });
  }

  const networkPromise: Promise<string | null> = fetch(
    `${audioApiBase}/api/tts?text=${encodeURIComponent(text)}&accent=${accent}`
  )
    .then(async (resp) => {
      if (resp.status !== 200) return null;
      const ct = resp.headers.get('content-type') || '';
      if (!ct.includes('audio') && !ct.includes('mpeg') && !ct.includes('octet-stream')) {
        return null;
      }
      const blob = await resp.blob();
      if (blob.size < 400) return null;
      const objUrl = URL.createObjectURL(blob);
      blobCache.set(key, objUrl);
      return objUrl;
    })
    .catch(() => null)
    .finally(() => {
      inflightFetches.delete(key);
    });

  inflightFetches.set(key, networkPromise);

  // Return promptly if network takes longer than timeoutMs, while letting networkPromise finish caching in background!
  return new Promise((resolve) => {
    let done = false;
    const timer = window.setTimeout(() => {
      if (!done) {
        done = true;
        resolve(null);
      }
    }, timeoutMs);
    networkPromise.then((url) => {
      if (!done) {
        done = true;
        window.clearTimeout(timer);
        resolve(url);
      }
    });
  });
}

/**
 * Quietly asks the local server to prefetch upcoming unit words into ./audio_cache/
 * concurrently (<1s per 20 words) without blocking any user action.
 */
export function prefetchUnitAudio(texts: string[], accent: AccentType = 'us'): void {
  if (speechEnabledMode !== 'server' || texts.length === 0) return;
  fetch(`${audioApiBase}/api/tts/prefetch`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ texts: texts.slice(0, 25), accent }),
  }).catch(() => {});
}

/**
 * Resilient Low-Latency English Pronunciation:
 * 1. In-memory Blob hit -> 0ms playback.
 * 2. Local server multi-tier cached MP3 (disk <2ms, Youdao studio word/phrase ~120ms, Baidu/edge-tts sentence ~700ms).
 * 3. Standalone GitHub Pages fallback: direct Youdao dictionary MP3 for words/phrases.
 * 4. Offline bulletproof local Web Speech API (GC-safe, cancel-flush-safe, strict localService priority).
 */
export async function playEnglishAudio(
  text: string,
  accent: AccentType = 'us',
  rate = 1.0
): Promise<AudioPlayResult> {
  const clean = (text || '').trim();
  if (!clean) return { ok: false, source: 'error' };
  const mySeq = ++playSeq;
  stopAudio();

  const key = `${accent}:${clean.toLowerCase()}`;

  // 1. Instant 0ms memory hit
  const memUrl = blobCache.get(key);
  if (memUrl) {
    if (mySeq !== playSeq) return { ok: false, source: 'cancelled' };
    const res = await playAudioUrl(memUrl, rate, 'memory');
    if (res.ok || res.source === 'blocked' || res.source === 'cancelled') return res;
    // Cached URL unexpectedly failed -> drop it and refetch
    blobCache.delete(key);
  }

  // 2. Local FastAPI multi-tier cached MP3 (fast Youdao / Baidu / edge-tts)
  if (speechEnabledMode === 'server') {
    const isSentence = clean.length > 48 || /[.!?;]/.test(clean);
    const timeoutMs = isSentence ? 2800 : 1800;
    const url = await fetchServerTtsBlob(clean, accent, timeoutMs);
    if (mySeq !== playSeq) return { ok: false, source: 'cancelled' };
    if (url) {
      const res = await playAudioUrl(url, rate, 'server');
      if (res.ok || res.source === 'blocked' || res.source === 'cancelled') return res;
    }
  } else {
    // 3. Standalone (GitHub Pages) direct dictionary audio for words & short phrases
    const isShort = clean.length <= 52 && !/[.!?;]/.test(clean) && clean.split(/\s+/).length <= 6;
    if (isShort) {
      const tval = accent === 'uk' ? 1 : 2;
      const directUrl = `https://dict.youdao.com/dictvoice?audio=${encodeURIComponent(clean)}&type=${tval}`;
      const res = await playAudioUrl(directUrl, rate, 'remote');
      if (mySeq !== playSeq) return { ok: false, source: 'cancelled' };
      if (res.ok || res.source === 'blocked' || res.source === 'cancelled') return res;
    }
  }

  // 4. Bulletproof local offline Web Speech API fallback
  if (mySeq !== playSeq) return { ok: false, source: 'cancelled' };
  return await speakViaWebSpeech(clean, accent, rate, undefined, mySeq);
}

export async function playChineseAudio(text: string, rate = 1.05): Promise<AudioPlayResult> {
  const clean = (text || '').trim();
  if (!clean) return { ok: false, source: 'error' };
  const mySeq = ++playSeq;
  stopAudio();

  if (speechEnabledMode === 'server') {
    const url = await fetchServerTtsBlob(clean, 'zh', 2000);
    if (mySeq !== playSeq) return { ok: false, source: 'cancelled' };
    if (url) {
      const res = await playAudioUrl(url, rate, 'server');
      if (res.ok || res.source === 'blocked' || res.source === 'cancelled') return res;
    }
  }

  if (mySeq !== playSeq) return { ok: false, source: 'cancelled' };
  return await speakViaWebSpeech(clean, 'us', rate, 'zh-CN', mySeq);
}
