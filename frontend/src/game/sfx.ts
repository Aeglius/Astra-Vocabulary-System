/**
 * Zero-dependency Web Audio API Endfield Tactical Micro-SFX Synthesizer.
 * Crisp industrial telemetry beeps, rising combo chimes, shield blocks & boss alerts.
 */

let audioCtx: AudioContext | null = null;
let sfxMuted = false;

export function setGameSfxMuted(muted: boolean): void {
  sfxMuted = muted;
}

export function isGameSfxMuted(): boolean {
  return sfxMuted;
}

function getCtx(): AudioContext | null {
  if (sfxMuted || typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    try {
      audioCtx = new Ctor();
    } catch {
      return null;
    }
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function tone(
  freq: number,
  durSec: number,
  type: OscillatorType = 'triangle',
  gainPeak = 0.08,
  delaySec = 0,
  endFreq?: number
): void {
  const ctx = getCtx();
  if (!ctx) return;
  try {
    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + durSec);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durSec);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durSec + 0.02);
  } catch {
    // ignore Web Audio unlock errors
  }
}

export const gameSfx = {
  click() {
    tone(780, 0.045, 'square', 0.032, 0, 520);
  },
  nodeJump() {
    tone(520, 0.06, 'triangle', 0.06, 0, 860);
    tone(980, 0.07, 'sine', 0.05, 0.055);
  },
  hit(combo = 1) {
    const base = 520 + Math.min(combo, 12) * 34;
    tone(base, 0.075, 'triangle', 0.075, 0);
    tone(base * 1.25, 0.09, 'sine', 0.065, 0.05);
  },
  crit(combo = 1) {
    const base = 640 + Math.min(combo, 12) * 38;
    tone(base, 0.07, 'sawtooth', 0.055, 0);
    tone(base * 1.25, 0.08, 'triangle', 0.075, 0.045);
    tone(base * 1.5, 0.14, 'sine', 0.08, 0.095);
  },
  shieldBlock() {
    tone(420, 0.09, 'triangle', 0.07, 0, 680);
    tone(920, 0.12, 'sine', 0.06, 0.06, 760);
  },
  damage() {
    tone(190, 0.14, 'sawtooth', 0.08, 0, 95);
    tone(130, 0.18, 'square', 0.05, 0.07, 72);
  },
  relicDraft() {
    tone(587.3, 0.08, 'triangle', 0.065, 0);
    tone(880.0, 0.10, 'triangle', 0.07, 0.07);
    tone(1174.7, 0.16, 'sine', 0.075, 0.14);
  },
  bossAlert() {
    tone(320, 0.11, 'sawtooth', 0.065, 0, 220);
    tone(320, 0.11, 'sawtooth', 0.065, 0.16, 220);
    tone(440, 0.18, 'triangle', 0.07, 0.32, 280);
  },
  victory() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, idx) => tone(f, 0.18, 'triangle', 0.075, idx * 0.085));
  },
  defeat() {
    tone(310, 0.18, 'sawtooth', 0.06, 0, 240);
    tone(220, 0.24, 'triangle', 0.06, 0.18, 130);
  },
};
