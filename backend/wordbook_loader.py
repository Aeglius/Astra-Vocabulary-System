"""
Astra Vocabulary System - Wordbook Mounting & Import Engine
Supports:
  - Auto-mounting external JSON / CSV / XLSX / TXT files from ./wordbooks/
  - Admin upload & parsing of custom wordbooks (JSON, CSV, Excel .xlsx, TXT)
  - Automatic pyphen syllable segmentation & multi-sense structuring
  - Automatic alphabetical Unit partitioning (UnitA(1), UnitA(2), ...)
"""

from __future__ import annotations

import csv
import io
import json
import re
import sqlite3
from collections import defaultdict
from pathlib import Path
from typing import Any

import openpyxl
import pyphen

from .database import WORDBOOKS_DIR, utc_now_iso

HYPHENATOR = pyphen.Pyphen(lang="en_US")
POS_RE = re.compile(r"^(n|v|vt|vi|adj|adv|prep|conj|pron|int|num|art|aux)\.\s*", re.IGNORECASE)


def make_slug(name: str) -> str:
    base = re.sub(r"[^a-zA-Z0-9\u4e00-\u9fff]+", "-", name.strip()).strip("-").lower()
    if not base or not re.search(r"[a-z0-9]", base):
        import hashlib
        base = "book-" + hashlib.md5(name.encode("utf-8")).hexdigest()[:8]
    return base[:48]


def split_syllables(word: str) -> str:
    w = (word or "").strip()
    if " " in w or len(w) <= 3:
        return w
    if "-" in w:
        return "-".join(split_syllables(p) for p in w.split("-"))
    try:
        hy = HYPHENATOR.inserted(w, hyphen="•")
        return hy if "•" in hy else w
    except Exception:
        return w


def parse_meanings_from_text(text: str) -> tuple[list[dict[str, str]], str]:
    raw = (text or "").strip()
    if not raw:
        return [{"pos": "释义", "def": "暂无释义"}], "暂无释义"
    parts = [p.strip() for p in re.split(r"[;；\n|]+", raw) if p.strip()]
    meanings: list[dict[str, str]] = []
    cur_pos = "释义"
    for p in parts:
        m = POS_RE.match(p)
        if m:
            cur_pos = m.group(1).lower() + "."
            rest = p[m.end():].strip()
        else:
            rest = p
        if rest:
            meanings.append({"pos": cur_pos, "def": rest})
    if not meanings:
        meanings = [{"pos": "释义", "def": raw}]
    summary = raw if len(raw) <= 85 else raw[:82] + "…"
    return meanings[:6], summary


def auto_assign_units(entries: list[dict[str, Any]], chunk_size: int = 20) -> list[dict[str, Any]]:
    """Assign alphabetical units if entries do not already specify unit names."""
    has_units = any((e.get("unit") or e.get("unit_name") or "").strip() for e in entries)
    if has_units:
        for e in entries:
            e["unit"] = (e.get("unit") or e.get("unit_name") or "Unit1").strip()
        return entries

    sorted_entries = sorted(entries, key=lambda x: x["word"].lower())
    by_letter: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for e in sorted_entries:
        ch = e["word"][0].upper() if e["word"] else "Z"
        if not ("A" <= ch <= "Z"):
            ch = "Z"
        by_letter[ch].append(e)

    result: list[dict[str, Any]] = []
    letters = sorted(by_letter.keys())
    i = 0
    while i < len(letters):
        ch = letters[i]
        grp = list(by_letter[ch])
        label = ch
        while len(grp) < 12 and i + 1 < len(letters) and len(grp) + len(by_letter[letters[i + 1]]) <= 28:
            i += 1
            grp.extend(by_letter[letters[i]])
            label = f"{ch}-{letters[i]}"
        i += 1
        if len(grp) <= 26:
            uname = f"Unit{label}"
            for e in grp:
                e["unit"] = uname
                result.append(e)
        else:
            n_chunks = max(2, round(len(grp) / chunk_size))
            base = len(grp) // n_chunks
            rem = len(grp) % n_chunks
            idx = 0
            for c in range(n_chunks):
                sz = base + (1 if c < rem else 0)
                uname = f"Unit{label}({c + 1})"
                for e in grp[idx : idx + sz]:
                    e["unit"] = uname
                    result.append(e)
                idx += sz
    return result


def normalize_entry(raw: dict[str, Any]) -> dict[str, Any] | None:
    word = str(raw.get("word") or raw.get("headWord") or raw.get("term") or raw.get("单词") or "").strip()
    if not word:
        return None

    syllables = str(raw.get("syllables") or "").strip() or split_syllables(word)
    phonetic_us = str(raw.get("phonetic_us") or raw.get("usphone") or raw.get("phonetic") or raw.get("音标") or "").strip()
    phonetic_uk = str(raw.get("phonetic_uk") or raw.get("ukphone") or phonetic_us).strip()

    meanings = raw.get("meanings")
    summary = str(raw.get("summary") or raw.get("meaning") or raw.get("translation") or raw.get("释义") or raw.get("词义") or "").strip()
    if isinstance(meanings, list) and meanings:
        norm_m = []
        for m in meanings:
            if isinstance(m, dict) and m.get("def"):
                norm_m.append({"pos": str(m.get("pos") or "释义"), "def": str(m["def"])})
            elif isinstance(m, str) and m.strip():
                norm_m.append({"pos": "释义", "def": m.strip()})
        meanings = norm_m
        if not summary:
            summary = " ".join(f"{m['pos']}{m['def']}" for m in meanings[:3])[:85]
    else:
        meanings, summary = parse_meanings_from_text(summary)

    sentences = raw.get("sentences")
    norm_s: list[dict[str, str]] = []
    if isinstance(sentences, list):
        for s in sentences:
            if isinstance(s, dict) and (s.get("en") or s.get("sContent")):
                norm_s.append(
                    {
                        "en": str(s.get("en") or s.get("sContent") or "").strip(),
                        "cn": str(s.get("cn") or s.get("sCn") or "").strip(),
                    }
                )
    else:
        sen_en = str(raw.get("sentence_en") or raw.get("example_en") or raw.get("例句") or raw.get("例句英文") or "").strip()
        sen_cn = str(raw.get("sentence_cn") or raw.get("example_cn") or raw.get("例句翻译") or raw.get("例句中文") or "").strip()
        if sen_en:
            norm_s.append({"en": sen_en, "cn": sen_cn})

    phrases = raw.get("phrases") if isinstance(raw.get("phrases"), list) else []
    synonyms = raw.get("synonyms") if isinstance(raw.get("synonyms"), list) else []
    tags = raw.get("tags") if isinstance(raw.get("tags"), list) else []
    unit = str(raw.get("unit") or raw.get("unit_name") or raw.get("单元") or "").strip()

    return {
        "word": word,
        "word_lower": word.lower(),
        "syllables": syllables,
        "phonetic_us": phonetic_us,
        "phonetic_uk": phonetic_uk,
        "summary": summary,
        "meanings": meanings,
        "sentences": norm_s,
        "phrases": phrases,
        "synonyms": synonyms,
        "tags": tags,
        "unit": unit,
    }


def parse_uploaded_file(filename: str, content: bytes) -> tuple[dict[str, Any], list[dict[str, Any]]]:
    """Parse JSON / CSV / XLSX / TXT into (meta, normalized_entries)."""
    ext = Path(filename).suffix.lower()
    stem = Path(filename).stem
    meta: dict[str, Any] = {
        "id": make_slug(stem),
        "name": stem,
        "category": "自定义导入",
        "level": "自定义词书",
        "description": f"由 {filename} 导入的词书",
    }
    raw_items: list[dict[str, Any]] = []

    if ext == ".json":
        data = json.loads(content.decode("utf-8-sig"))
        if isinstance(data, dict) and isinstance(data.get("words"), list):
            meta["id"] = str(data.get("id") or meta["id"])
            meta["name"] = str(data.get("name") or meta["name"])
            meta["category"] = str(data.get("category") or meta["category"])
            meta["level"] = str(data.get("level") or meta["level"])
            meta["description"] = str(data.get("description") or meta["description"])
            raw_items = data["words"]
        elif isinstance(data, list):
            raw_items = data
    elif ext == ".csv":
        text = content.decode("utf-8-sig", errors="ignore")
        reader = csv.DictReader(io.StringIO(text))
        for row in reader:
            raw_items.append(dict(row))
    elif ext in (".xlsx", ".xls"):
        wb = openpyxl.load_workbook(io.BytesIO(content), read_only=True, data_only=True)
        ws = wb.active
        rows = list(ws.iter_rows(values_only=True))
        if rows:
            headers = [str(h or "").strip() for h in rows[0]]
            for r in rows[1:]:
                if not any(r):
                    continue
                raw_items.append({headers[i]: (r[i] if i < len(r) else "") for i in range(len(headers))})
    elif ext == ".txt":
        text = content.decode("utf-8-sig", errors="ignore")
        for line in text.splitlines():
            line = line.strip()
            if not line or line.startswith("#"):
                continue
            if "\t" in line:
                parts = line.split("\t")
            elif " - " in line:
                parts = line.split(" - ", 1)
            elif "," in line:
                parts = line.split(",", 1)
            else:
                parts = line.split(None, 1)
            w = parts[0].strip()
            m = parts[1].strip() if len(parts) > 1 else ""
            raw_items.append({"word": w, "summary": m})
    else:
        raise ValueError(f"不支持的文件格式: {ext}（支持 .json / .csv / .xlsx / .txt）")

    normalized: list[dict[str, Any]] = []
    seen: set[str] = set()
    for item in raw_items:
        if not isinstance(item, dict):
            continue
        norm = normalize_entry(item)
        if norm and norm["word_lower"] not in seen:
            seen.add(norm["word_lower"])
            normalized.append(norm)

    normalized = auto_assign_units(normalized)
    return meta, normalized


def upsert_wordbook(
    conn: sqlite3.Connection,
    meta: dict[str, Any],
    entries: list[dict[str, Any]],
    source_file: str = "",
    is_builtin: bool = False,
    replace_existing: bool = False,
) -> dict[str, Any]:
    book_id = meta["id"]
    now = utc_now_iso()

    existing = conn.execute("SELECT id, total_words FROM wordbooks WHERE id = ?", (book_id,)).fetchone()
    if existing and not replace_existing and existing["total_words"] == len(entries) and len(entries) > 0:
        # Already mounted with identical count; fast skip
        return {"book_id": book_id, "name": meta["name"], "inserted": 0, "total_words": existing["total_words"], "skipped": True}

    conn.execute(
        """
        INSERT INTO wordbooks (id, name, category, level, description, source_file, is_builtin, is_enabled, total_words, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
            name = excluded.name,
            category = excluded.category,
            level = excluded.level,
            description = excluded.description,
            source_file = COALESCE(NULLIF(excluded.source_file, ''), wordbooks.source_file),
            total_words = excluded.total_words
        """,
        (
            book_id,
            meta["name"],
            meta.get("category", "自定义词书"),
            meta.get("level", "通用"),
            meta.get("description", ""),
            source_file,
            1 if is_builtin else 0,
            len(entries),
            now,
        ),
    )

    if replace_existing:
        conn.execute("DELETE FROM words WHERE book_id = ?", (book_id,))

    rows_to_insert = []
    for idx, e in enumerate(entries):
        rows_to_insert.append(
            (
                book_id,
                e["word"],
                e["word_lower"],
                e["syllables"],
                e["phonetic_us"],
                e["phonetic_uk"],
                e["summary"],
                json.dumps(e["meanings"], ensure_ascii=False),
                json.dumps(e["sentences"], ensure_ascii=False),
                json.dumps(e["phrases"], ensure_ascii=False),
                json.dumps(e["synonyms"], ensure_ascii=False),
                json.dumps(e["tags"], ensure_ascii=False),
                e["unit"] or "Unit1",
                idx,
            )
        )

    conn.executemany(
        """
        INSERT INTO words (
            book_id, word, word_lower, syllables, phonetic_us, phonetic_uk,
            summary, meanings_json, sentences_json, phrases_json, synonyms_json,
            tags_json, unit_name, order_index
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(book_id, word_lower) DO UPDATE SET
            word = excluded.word,
            syllables = excluded.syllables,
            phonetic_us = excluded.phonetic_us,
            phonetic_uk = excluded.phonetic_uk,
            summary = excluded.summary,
            meanings_json = excluded.meanings_json,
            sentences_json = excluded.sentences_json,
            phrases_json = excluded.phrases_json,
            synonyms_json = excluded.synonyms_json,
            tags_json = excluded.tags_json,
            unit_name = excluded.unit_name,
            order_index = excluded.order_index
        """,
        rows_to_insert,
    )

    total = conn.execute("SELECT COUNT(*) FROM words WHERE book_id = ?", (book_id,)).fetchone()[0]
    conn.execute("UPDATE wordbooks SET total_words = ? WHERE id = ?", (total, book_id))
    return {"book_id": book_id, "name": meta["name"], "inserted": len(entries), "total_words": total, "skipped": False}


def scan_and_mount_wordbooks(conn: sqlite3.Connection, force_reload: bool = False) -> list[dict[str, Any]]:
    """Scan ./wordbooks/ folder and mount all valid .json / .csv / .xlsx / .txt wordbooks."""
    mounted: list[dict[str, Any]] = []
    if not WORDBOOKS_DIR.exists():
        return mounted

    for path in sorted(WORDBOOKS_DIR.iterdir()):
        if not path.is_file():
            continue
        if path.name.lower() == "manifest.json":
            continue
        if path.suffix.lower() not in (".json", ".csv", ".xlsx", ".txt"):
            continue
        try:
            content = path.read_bytes()
            meta, entries = parse_uploaded_file(path.name, content)
            if not entries:
                continue
            builtin_ids = {
                "zhongkao-core", "gaokao-4600", "cet4-core", "cet6-core", "kaoyan-core",
                "ielts-core", "toefl-core", "sat-core", "gre-core", "tem4-core",
                "tem8-core", "gmat-core", "bec-business",
            }
            is_builtin = meta["id"] in builtin_ids
            res = upsert_wordbook(
                conn,
                meta,
                entries,
                source_file=path.name,
                is_builtin=is_builtin,
                replace_existing=force_reload,
            )
            mounted.append(res)
        except Exception as exc:
            mounted.append({"file": path.name, "error": str(exc)})
    return mounted
