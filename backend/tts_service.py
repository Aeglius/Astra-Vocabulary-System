"""
Astra Vocabulary System - Ultra-Fast Multi-Tier Local Cached Audio Service
- Instant disk lookup (<1ms) via get_cached_tts().
- In-flight asyncio.Task coalescing so concurrent prefetch + live click NEVER drop or return 204.
- 3-Tier resilient audio pipeline (cached permanently to ./audio_cache/{us|uk|zh}/):
    Tier 1 (Words & Phrases, ~120ms): Direct Youdao Dictionary Studio US/UK MP3 (bypasses broken local proxies).
    Tier 2 (Sentences, ZH, or fallback, ~700ms): Direct Baidu Fanyi TTS US/UK/ZH MP3.
    Tier 3 (Neural fallback): Microsoft edge-tts (auto-detects Windows system proxy via urllib.request.getproxies()).
- Strictly validates MPEG/ID3 audio headers before writing to disk and cleans up any leftover .tmp.mp3 files.
"""

from __future__ import annotations

import asyncio
import hashlib
import re
import urllib.parse
import urllib.request
from pathlib import Path

from .database import AUDIO_CACHE_DIR

VOICE_MAP = {
    "us": "en-US-AndrewNeural",
    "uk": "en-GB-SoniaNeural",
    "zh": "zh-CN-XiaoxiaoNeural",
}

_in_flight: dict[str, asyncio.Task[Path | None]] = {}
_fetch_sem = asyncio.Semaphore(6)
_SENTENCE_PUNCT_RE = re.compile(r"[.!?;。！？；]")


def _norm_accent(accent: str) -> str:
    acc = (accent or "us").strip().lower()
    if acc == "uk":
        return "uk"
    if acc == "zh":
        return "zh"
    return "us"


def _cache_path(text: str, accent: str) -> Path:
    acc = _norm_accent(accent)
    sub = AUDIO_CACHE_DIR / acc
    sub.mkdir(parents=True, exist_ok=True)
    key = hashlib.sha1(f"{acc}:{text.strip().lower()}".encode("utf-8")).hexdigest()
    return sub / f"{key}.mp3"


def _is_valid_mp3(data: bytes) -> bool:
    """Verify bytes are genuine MPEG/ID3 audio and not an empty/HTML error page."""
    if not data or len(data) < 400:
        return False
    # ID3v2 header
    if data[:3] == b"ID3":
        return True
    # Raw MPEG audio frame sync (0xFF followed by 0xE0..0xFF)
    if data[0] == 0xFF and (data[1] & 0xE0) == 0xE0:
        return True
    # Occasional leading zero padding before MPEG frame sync
    idx = data.find(b"\xff")
    if 0 <= idx < 32 and idx + 1 < len(data) and (data[idx + 1] & 0xE0) == 0xE0:
        return True
    return False


def cleanup_broken_cache() -> int:
    """Purge leftover .tmp.mp3 and corrupt tiny files from audio_cache/."""
    removed = 0
    if not AUDIO_CACHE_DIR.exists():
        return 0
    for acc in ("us", "uk", "zh"):
        sub = AUDIO_CACHE_DIR / acc
        if not sub.exists():
            continue
        for f in sub.iterdir():
            if not f.is_file():
                continue
            try:
                if f.name.endswith(".tmp.mp3") or f.stat().st_size < 400:
                    f.unlink(missing_ok=True)
                    removed += 1
            except Exception:
                pass
    return removed


def get_cached_tts(text: str, accent: str = "us") -> Path | None:
    """Instant pure-disk check (<1ms). Never touches the network."""
    clean = (text or "").strip()
    if not clean or len(clean) > 350:
        return None
    target = _cache_path(clean, accent)
    if target.exists() and target.stat().st_size >= 400:
        return target
    return None


def _http_fetch_bytes(url: str, timeout: float, use_proxy: bool = False) -> bytes | None:
    try:
        handlers = [] if use_proxy else [urllib.request.ProxyHandler({})]
        opener = urllib.request.build_opener(*handlers)
        req = urllib.request.Request(
            url,
            headers={
                "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
                "Accept": "audio/mpeg,audio/*;q=0.9,*/*;q=0.5",
            },
        )
        with opener.open(req, timeout=timeout) as resp:
            if resp.status != 200:
                return None
            data = resp.read()
            if _is_valid_mp3(data):
                return data
    except Exception:
        return None
    return None


def _fetch_youdao_sync(clean: str, acc: str) -> bytes | None:
    """Studio dictionary US/UK MP3 for single words & short phrases (~120ms direct)."""
    if acc not in ("us", "uk"):
        return None
    if len(clean) > 56 or _SENTENCE_PUNCT_RE.search(clean) or len(clean.split()) > 6:
        return None
    tval = 1 if acc == "uk" else 2
    url = f"https://dict.youdao.com/dictvoice?audio={urllib.parse.quote(clean)}&type={tval}"
    # Try direct first (0.10-0.16s in China; avoids slow local proxy loops), then fallback to system proxy
    data = _http_fetch_bytes(url, timeout=2.5, use_proxy=False)
    if data:
        return data
    proxies = urllib.request.getproxies()
    if proxies:
        return _http_fetch_bytes(url, timeout=3.0, use_proxy=True)
    return None


def _fetch_baidu_sync(clean: str, acc: str) -> bytes | None:
    """Fast TTS MP3 for full sentences, phrases, words, and Chinese (~0.7s direct)."""
    lan = "uk" if acc == "uk" else ("zh" if acc == "zh" else "en")
    spd = 4 if acc == "zh" else 3
    url = f"https://fanyi.baidu.com/gettts?lan={lan}&text={urllib.parse.quote(clean)}&spd={spd}&source=web"
    data = _http_fetch_bytes(url, timeout=3.8, use_proxy=False)
    if data:
        return data
    proxies = urllib.request.getproxies()
    if proxies:
        return _http_fetch_bytes(url, timeout=4.0, use_proxy=True)
    return None


async def _fetch_edge_tts(clean: str, acc: str) -> bytes | None:
    """Neural edge-tts fallback with automatic Windows system proxy detection."""
    try:
        import edge_tts
    except Exception:
        return None

    voice = VOICE_MAP.get(acc, VOICE_MAP["us"])
    proxies = urllib.request.getproxies()
    sys_proxy = proxies.get("https") or proxies.get("http")
    # Try system proxy first if configured (common in China), otherwise direct
    proxy_candidates = [sys_proxy, None] if sys_proxy else [None]

    for proxy_url in proxy_candidates:
        try:
            comm = edge_tts.Communicate(clean, voice, proxy=proxy_url)

            async def _collect() -> bytes:
                buf = bytearray()
                async for chunk in comm.stream():
                    if chunk.get("type") == "audio":
                        buf.extend(chunk["data"])
                return bytes(buf)

            data = await asyncio.wait_for(_collect(), timeout=6.5)
            if _is_valid_mp3(data):
                return data
        except Exception:
            continue
    return None


async def _generate_and_store(clean: str, acc: str, target: Path) -> Path | None:
    async with _fetch_sem:
        # Re-check cache after acquiring semaphore
        if target.exists() and target.stat().st_size >= 400:
            return target

        data: bytes | None = None

        # Tier 1: Fast studio dictionary voice for English words & short phrases (~120ms)
        if acc in ("us", "uk"):
            data = await asyncio.to_thread(_fetch_youdao_sync, clean, acc)

        # Tier 2: Fast Baidu TTS for sentences, Chinese, or Youdao misses (~700ms)
        if not data:
            data = await asyncio.to_thread(_fetch_baidu_sync, clean, acc)

        # Tier 3: Neural Microsoft edge-tts (proxy-aware)
        if not data:
            data = await _fetch_edge_tts(clean, acc)

        if not data or not _is_valid_mp3(data):
            return None

        tmp = target.with_suffix(".tmp.mp3")
        try:
            tmp.write_bytes(data)
            tmp.replace(target)
            return target
        except Exception:
            return None
        finally:
            tmp.unlink(missing_ok=True)


async def get_or_generate_tts(text: str, accent: str = "us", cache_only: bool = False) -> Path | None:
    existing = get_cached_tts(text, accent)
    if existing is not None:
        return existing
    if cache_only:
        return None

    clean = (text or "").strip()
    if not clean or len(clean) > 350:
        return None
    acc = _norm_accent(accent)
    target = _cache_path(clean, acc)
    flight_key = f"{acc}:{clean.lower()}"

    # Coalesce concurrent requests onto a single shared asyncio.Task (NEVER return None while in flight!)
    task = _in_flight.get(flight_key)
    if task is None:
        task = asyncio.create_task(_generate_and_store(clean, acc, target))
        _in_flight[flight_key] = task

        def _cleanup(_: asyncio.Task[Path | None]) -> None:
            if _in_flight.get(flight_key) is task:
                _in_flight.pop(flight_key, None)

        task.add_done_callback(_cleanup)

    try:
        return await asyncio.shield(task)
    except Exception:
        return None


async def prefetch_tts_batch(texts: list[str], accent: str = "us") -> None:
    """Concurrently warm local audio cache for upcoming unit words (<1s per 20 words)."""
    acc = _norm_accent(accent)
    todo: list[str] = []
    seen: set[str] = set()
    for raw in texts[:25]:
        t = (raw or "").strip()
        if not t or t.lower() in seen:
            continue
        seen.add(t.lower())
        if get_cached_tts(t, acc) is None:
            todo.append(t)
    if not todo:
        return
    await asyncio.gather(*(get_or_generate_tts(t, acc, cache_only=False) for t in todo), return_exceptions=True)
