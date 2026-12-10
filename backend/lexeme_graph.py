"""
Astra Vocabulary System - Offline Lexical Knowledge Graph Builder (v6.2)
Populates `lexeme_meta` (etymology/root hints) and `lexeme_edges` across all unique lexemes:
  1. derivative  - Morphological word families from curated relWord seed + suffix stem matching
  2. synonym     - Curated synonyms_json + high-precision shared-sense academic clusters
  3. phrase      - Curated phrases_json + bidirectional linking with built-in exam phrase decks
  4. confusable  - High-risk look-alike radar via SymSpell 1-delete + Damerau-Levenshtein <= 2
"""

from __future__ import annotations

import gzip
import json
import re
import sqlite3
import sys
import zipfile
from collections import defaultdict
from pathlib import Path
from typing import Any

from .database import ROOT_DIR

_MEIPASS = Path(getattr(sys, "_MEIPASS", Path(__file__).resolve().parent))
SEED_PATH = (
    _MEIPASS / "backend" / "lexeme_seed.json.gz"
    if (_MEIPASS / "backend" / "lexeme_seed.json.gz").exists()
    else Path(__file__).resolve().parent / "lexeme_seed.json.gz"
)
RAW_CACHE_DIR = ROOT_DIR / "scripts" / "_raw_cache"

STOPWORDS = {
    "a", "an", "the", "to", "of", "in", "on", "at", "by", "for", "with", "from", "up", "out",
    "off", "down", "into", "onto", "over", "under", "about", "after", "before", "between",
    "through", "during", "without", "within", "along", "across", "behind", "beyond", "plus",
    "and", "or", "but", "nor", "so", "yet", "as", "than", "that", "this", "these", "those",
    "be", "is", "are", "was", "were", "been", "being", "have", "has", "had", "do", "does",
    "did", "done", "make", "take", "get", "give", "go", "come", "put", "set", "keep", "let",
    "one", "ones", "one's", "oneself", "sb", "sth", "somebody", "something", "someone",
    "not", "no", "all", "any", "some", "more", "most", "much", "many", "very", "own", "self",
    "it", "its", "he", "his", "him", "she", "her", "they", "them", "their", "we", "us", "our",
    "you", "your", "i", "me", "my", "who", "what", "which", "when", "where", "how", "why",
}

DERIV_SUFFIXES = (
    "ation", "ition", "tion", "sion", "ment", "ness", "ity", "ty", "ance", "ence",
    "ancy", "ency", "ive", "ative", "itive", "al", "ial", "ical", "ic", "ous", "ious",
    "eous", "ful", "less", "able", "ible", "ly", "ally", "er", "or", "ist", "ism",
    "ize", "ise", "ify", "fy", "ate", "ish", "ary", "ory", "hood", "ship", "ward",
)

GENERIC_CN_TOKENS = {
    "东西", "事情", "方面", "问题", "情况", "方法", "方式", "时候", "时间", "地方",
    "人们", "别人", "自己", "什么", "一切", "部分", "全体", "进行", "成为", "具有",
    "产生", "造成", "引起", "表示", "表明", "显示", "出现", "发生", "开始", "结束",
    "重要", "主要", "基本", "一般", "普通", "特殊", "特别", "不同", "相同", "相关",
    "有关", "非常", "十分", "完全", "彻底", "直接", "间接", "自然", "社会", "生活",
    "工作", "学习", "使用", "利用", "采用", "提供", "获得", "得到", "达到", "实现",
    "保持", "维持", "继续", "增加", "减少", "提高", "降低", "改变", "变化", "发展",
}

ALPHA_WORD_RE = re.compile(r"^[a-z]{3,24}$")
CN_SEG_RE = re.compile(r"[\u4e00-\u9fff]{2,5}")


def export_seed_from_raw_cache(conn: sqlite3.Connection) -> bool:
    """Mine relWord & remMethod from local Kajweb raw zips into compact backend/lexeme_seed.json.gz."""
    if not RAW_CACHE_DIR.exists():
        return False
    zips = sorted(RAW_CACHE_DIR.glob("*.zip"))
    if not zips:
        return False

    vocab = {r[0] for r in conn.execute("SELECT DISTINCT word_lower FROM words")}
    rem_map: dict[str, str] = {}
    rel_map: dict[str, dict[str, list[str]]] = {}

    for zp in zips:
        try:
            with zipfile.ZipFile(zp) as zf:
                for name in zf.namelist():
                    if not name.endswith(".json"):
                        continue
                    with zf.open(name) as f:
                        for line in f:
                            line = line.strip()
                            if not line:
                                continue
                            try:
                                obj = json.loads(line.decode("utf-8"))
                            except Exception:
                                continue
                            hw = (obj.get("headWord") or "").strip().lower()
                            if not hw or hw not in vocab:
                                continue
                            c = obj.get("content", {}).get("word", {}).get("content", {})
                            if "remMethod" in c and hw not in rem_map:
                                val = (c["remMethod"].get("val") or "").strip()
                                if val and len(val) <= 220:
                                    rem_map[hw] = val
                            if "relWord" in c:
                                rels = c["relWord"].get("rels") or []
                                bucket = rel_map.setdefault(hw, {})
                                for grp in rels:
                                    pos = (grp.get("pos") or "").strip()[:10]
                                    for w in grp.get("words") or []:
                                        dw = (w.get("hwd") or "").strip().lower()
                                        tr = (w.get("tran") or "").strip()[:80]
                                        if dw and dw != hw and dw not in bucket and len(bucket) < 10:
                                            bucket[dw] = [pos, tr]
        except Exception:
            continue

    compact_rel: dict[str, list[list[str]]] = {
        k: [[dw, meta[0], meta[1]] for dw, meta in v.items()]
        for k, v in rel_map.items()
        if v
    }
    payload = {"rem": rem_map, "rel": compact_rel}
    SEED_PATH.parent.mkdir(parents=True, exist_ok=True)
    with gzip.open(SEED_PATH, "wt", encoding="utf-8", compresslevel=9) as gz:
        json.dump(payload, gz, ensure_ascii=False, separators=(",", ":"))
    return True


def _load_seed() -> dict[str, Any]:
    if not SEED_PATH.exists():
        return {"rem": {}, "rel": {}}
    try:
        with gzip.open(SEED_PATH, "rt", encoding="utf-8") as gz:
            return json.load(gz)
    except Exception:
        return {"rem": {}, "rel": {}}


def _damerau_levenshtein_max2(a: str, b: str) -> int:
    """Fast exact Damerau-Levenshtein distance capped at 3 (returns 1, 2, or 3 if >2)."""
    la, lb = len(a), len(b)
    if abs(la - lb) > 2:
        return 3
    if a == b:
        return 0
    # Strip common prefix/suffix to shrink matrix
    start = 0
    min_l = min(la, lb)
    while start < min_l and a[start] == b[start]:
        start += 1
    end_a, end_b = la, lb
    while end_a > start and end_b > start and a[end_a - 1] == b[end_b - 1]:
        end_a -= 1
        end_b -= 1
    sa, sb = a[start:end_a], b[start:end_b]
    m, n = len(sa), len(sb)
    if abs(m - n) > 2:
        return 3
    if m == 0:
        return n
    if n == 0:
        return m
    if m == 1 and n == 1:
        return 1
    if m == 2 and n == 2 and sa[0] == sb[1] and sa[1] == sb[0]:
        return 1

    # Standard DP for small trimmed substrings
    prev2 = list(range(n + 1))
    prev1 = [0] * (n + 1)
    # Build full small table (m, n usually <= 8)
    dp = [[0] * (n + 1) for _ in range(m + 1)]
    for i in range(m + 1):
        dp[i][0] = i
    for j in range(n + 1):
        dp[0][j] = j
    for i in range(1, m + 1):
        row_min = 3
        for j in range(1, n + 1):
            cost = 0 if sa[i - 1] == sb[j - 1] else 1
            v = min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost)
            if i > 1 and j > 1 and sa[i - 1] == sb[j - 2] and sa[i - 2] == sb[j - 1]:
                v = min(v, dp[i - 2][j - 2] + 1)
            dp[i][j] = v
            if v < row_min:
                row_min = v
        if row_min > 2:
            return 3
    return dp[m][n]


def _is_trivial_inflection(a: str, b: str) -> bool:
    """Filter out trivial plural/past/gerund inflections from confusable traps."""
    short, long_ = (a, b) if len(a) <= len(b) else (b, a)
    if long_.startswith(short):
        tail = long_[len(short):]
        if tail in ("s", "es", "d", "ed", "ing", "er", "est", "ly"):
            return True
    if short.endswith("y") and long_ in (short[:-1] + "ies", short[:-1] + "ied"):
        return True
    if short.endswith("e") and long_ in (short[:-1] + "ing", short + "d", short + "s"):
        return True
    return False


def _extract_primary_pos(meanings_json: str, summary: str) -> str:
    try:
        arr = json.loads(meanings_json or "[]")
        if isinstance(arr, list) and arr and isinstance(arr[0], dict):
            raw = str(arr[0].get("pos") or "").strip().lower()
            if raw:
                return _normalize_pos(raw)
    except Exception:
        pass
    m = re.match(r"^\s*([a-z]+\.)", (summary or "").lower())
    return _normalize_pos(m.group(1)) if m else ""


def _normalize_pos(pos: str) -> str:
    p = pos.strip().lower().rstrip(".")
    if p in ("vt", "vi", "v"):
        return "v"
    if p in ("n", "noun"):
        return "n"
    if p in ("adj", "a"):
        return "adj"
    if p in ("adv", "ad"):
        return "adv"
    return p[:6]


def _extract_cn_senses(summary: str, meanings_json: str) -> list[str]:
    chunks = [summary or ""]
    try:
        arr = json.loads(meanings_json or "[]")
        if isinstance(arr, list):
            for item in arr[:3]:
                if isinstance(item, dict) and item.get("def"):
                    chunks.append(str(item["def"]))
    except Exception:
        pass
    joined = "；".join(chunks)
    # Remove parenthetical notes like （尤指...）
    joined = re.sub(r"[（(][^）)]*[）)]", " ", joined)
    tokens: list[str] = []
    seen: set[str] = set()
    for part in re.split(r"[；;，,、/\s]+", joined):
        part = re.sub(r"^[a-zA-Z.\[\]]+", "", part).strip()
        if 2 <= len(part) <= 4 and CN_SEG_RE.fullmatch(part) and part not in GENERIC_CN_TOKENS and part not in seen:
            seen.add(part)
            tokens.append(part)
    return tokens[:6]


def build_lexeme_graph(conn: sqlite3.Connection, force: bool = False) -> dict[str, int]:
    """Build or verify the complete offline Lexical Knowledge Graph in SQLite."""
    existing_edges = conn.execute("SELECT COUNT(*) FROM lexeme_edges").fetchone()[0]
    existing_meta = conn.execute("SELECT COUNT(*) FROM lexeme_meta").fetchone()[0]
    if not force and existing_edges >= 40000 and existing_meta >= 5000:
        return {"edges": existing_edges, "meta": existing_meta, "rebuilt": 0}

    if not SEED_PATH.exists() and RAW_CACHE_DIR.exists():
        export_seed_from_raw_cache(conn)
    seed = _load_seed()

    # Load deduplicated lexeme metadata across all 16 wordbooks
    word_book_freq: dict[str, int] = defaultdict(int)
    word_info: dict[str, dict[str, Any]] = {}
    phrase_deck_entries: list[tuple[str, str, str]] = []  # (phrase_lower, display_word, summary)

    rows = conn.execute(
        """
        SELECT w.word, w.word_lower, w.book_id, w.summary, w.meanings_json, w.phrases_json, w.synonyms_json
        FROM words w
        ORDER BY w.id ASC
        """
    ).fetchall()

    for r in rows:
        wl = r["word_lower"].strip()
        if not wl:
            continue
        word_book_freq[wl] += 1
        if " " in wl:
            if wl not in word_info:
                phrase_deck_entries.append((wl, r["word"], r["summary"] or ""))
        if wl not in word_info:
            word_info[wl] = {
                "word": r["word"],
                "summary": r["summary"] or "",
                "pos": _extract_primary_pos(r["meanings_json"], r["summary"]),
                "meanings_json": r["meanings_json"] or "[]",
                "phrases": [],
                "synonyms": [],
            }
        info = word_info[wl]
        if not info["phrases"] and r["phrases_json"] and r["phrases_json"] != "[]":
            try:
                p_arr = json.loads(r["phrases_json"])
                if isinstance(p_arr, list):
                    info["phrases"] = p_arr[:6]
            except Exception:
                pass
        if len(info["synonyms"]) < 8 and r["synonyms_json"] and r["synonyms_json"] != "[]":
            try:
                s_arr = json.loads(r["synonyms_json"])
                if isinstance(s_arr, list):
                    for s in s_arr:
                        sw = str(s).strip().lower()
                        if sw and sw != wl and sw not in info["synonyms"] and len(info["synonyms"]) < 8:
                            info["synonyms"].append(sw)
            except Exception:
                pass

    vocab = set(word_info.keys())

    # Edge collector: (src, dst, rel_type) -> (weight, meta_dict)
    edges: dict[tuple[str, str, str], tuple[float, dict[str, Any]]] = {}

    def add_edge(src: str, dst: str, rel_type: str, weight: float, meta: dict[str, Any] | None = None) -> None:
        if not src or not dst or src == dst:
            return
        k = (src, dst, rel_type)
        prev = edges.get(k)
        if prev is None or weight > prev[0]:
            edges[k] = (weight, meta or {})

    # 1. Derivative edges (from curated relWord seed + rule-based stem families)
    deriv_pairs: set[tuple[str, str]] = set()
    rel_seed: dict[str, list[list[str]]] = seed.get("rel") or {}
    for src, items in rel_seed.items():
        if src not in vocab:
            continue
        for entry in items[:10]:
            if len(entry) < 3:
                continue
            dst, pos, tran = entry[0].strip().lower(), entry[1], entry[2]
            if not dst or dst == src:
                continue
            w_score = 1.0 if dst in vocab else 0.72
            add_edge(src, dst, "derivative", w_score, {"pos": pos, "tran": tran})
            deriv_pairs.add((src, dst))
            if dst in vocab:
                src_info = word_info[src]
                add_edge(dst, src, "derivative", 0.92, {"pos": src_info["pos"], "tran": src_info["summary"][:80]})
                deriv_pairs.add((dst, src))

    # Rule-based suffix families for words not yet covered by relWord
    alpha_words = [w for w in vocab if ALPHA_WORD_RE.match(w)]
    stem_groups: dict[str, list[str]] = defaultdict(list)
    for w in alpha_words:
        if len(w) >= 5:
            stem_groups[w].append(w)
            for suf in DERIV_SUFFIXES:
                if w.endswith(suf) and len(w) - len(suf) >= 4:
                    stem = w[: -len(suf)]
                    stem_groups[stem].append(w)
                    if stem + "e" in vocab:
                        stem_groups[stem + "e"].append(w)
                    break

    for stem, members in stem_groups.items():
        if len(members) < 2 or len(members) > 10:
            continue
        uniq_m = sorted(set(members), key=lambda x: (-word_book_freq[x], len(x)))[:7]
        for a in uniq_m:
            for b in uniq_m:
                if a != b and (a, b) not in deriv_pairs:
                    add_edge(a, b, "derivative", 0.75, {"pos": word_info[b]["pos"], "tran": word_info[b]["summary"][:70]})
                    deriv_pairs.add((a, b))

    # 2. Synonym edges (words.synonyms_json + high-precision Chinese semantic clusters)
    for src, info in word_info.items():
        for sw in info["synonyms"][:6]:
            # Skip phrase variants of the exact same headword (those belong in `phrase`, not `synonym`)
            if " " in sw and (sw.startswith(src + " ") or sw.endswith(" " + src)):
                continue
            in_v = sw in vocab
            add_edge(src, sw, "synonym", 0.96 if in_v else 0.70, {})
            if in_v and not (" " in src and (src.startswith(sw + " ") or src.endswith(" " + sw))):
                add_edge(sw, src, "synonym", 0.86, {})

    # High-precision shared-sense semantic synonyms (e.g., reflect <-> ponder <-> contemplate <-> meditate)
    sense_index: dict[tuple[str, str], list[str]] = defaultdict(list)
    for wl in alpha_words:
        info = word_info[wl]
        pos = info["pos"]
        if pos not in ("v", "n", "adj", "adv"):
            continue
        for tok in _extract_cn_senses(info["summary"], info["meanings_json"]):
            sense_index[(pos, tok)].append(wl)

    sem_count: dict[str, int] = defaultdict(int)
    for (pos, tok), group in sense_index.items():
        if not (2 <= len(group) <= 22):
            continue
        ranked = sorted(set(group), key=lambda x: -word_book_freq[x])[:10]
        for a in ranked:
            if sem_count[a] >= 6:
                continue
            for b in ranked:
                if a == b or (a, b) in deriv_pairs or (a, b, "synonym") in edges:
                    continue
                if sem_count[a] >= 6:
                    break
                add_edge(a, b, "synonym", 0.91, {"sense": tok})
                sem_count[a] += 1

    # 3. Phrase / Collocation edges (words.phrases_json + built-in phrase decks cross-link)
    phrase_counts: dict[str, int] = defaultdict(int)
    for src, info in word_info.items():
        for p in info["phrases"][:5]:
            if not isinstance(p, dict):
                continue
            en = (p.get("en") or "").strip()
            cn = (p.get("cn") or "").strip()[:80]
            en_l = en.lower()
            if not en_l or en_l == src or len(en_l) > 64:
                continue
            add_edge(src, en_l, "phrase", 0.95, {"en": en, "cn": cn})
            phrase_counts[src] += 1

    # Cross-link built-in phrase decks <-> single-word lexemes
    for pl, p_disp, p_sum in phrase_deck_entries:
        tokens = [t for t in re.findall(r"[a-z]+", pl) if len(t) >= 3 and t not in STOPWORDS and t in vocab]
        for tok in tokens[:4]:
            if phrase_counts[tok] < 7:
                add_edge(tok, pl, "phrase", 0.90, {"en": p_disp, "cn": p_sum[:80], "from_deck": True})
                phrase_counts[tok] += 1
            # Reverse link: from phrase card -> its key constituent words!
            add_edge(pl, tok, "derivative", 0.88, {"pos": word_info[tok]["pos"], "tran": word_info[tok]["summary"][:70]})

    # 4. Confusable / Look-alike Radar (SymSpell 1-delete + prefix/suffix buckets, DL <= 2)
    single_vocab = [w for w in alpha_words if len(w) >= 4]
    del1_index: dict[str, list[str]] = defaultdict(list)
    sig2_index: dict[str, list[str]] = defaultdict(list)

    for w in single_vocab:
        # 1-delete signatures capture 100% of edit-distance-1 substitutions, insertions, deletions & transpositions
        for i in range(len(w)):
            d1 = w[:i] + w[i + 1 :]
            del1_index[d1].append(w)
        # Compact suffix/skeleton signatures for distance-2 exam traps (e.g. elicit/illicit, affect/effect)
        if len(w) >= 5:
            sig2_index[f"s:{w[2:]}"].append(w)
            sig2_index[f"p:{w[:-2]}"].append(w)
            sig2_index[f"b:{w[:2]}:{w[-2:]}"].append(w)

    conf_candidates: dict[str, set[str]] = defaultdict(set)
    # Exact 1-delete matches (shorter word == 1-delete of longer word)
    for w in single_vocab:
        if w in del1_index:
            for longer in del1_index[w][:16]:
                if longer != w:
                    conf_candidates[w].add(longer)
                    conf_candidates[longer].add(w)

    for bucket in del1_index.values():
        if 2 <= len(bucket) <= 18:
            for i in range(len(bucket)):
                a = bucket[i]
                for j in range(i + 1, len(bucket)):
                    b = bucket[j]
                    conf_candidates[a].add(b)
                    conf_candidates[b].add(a)

    for bucket in sig2_index.values():
        if 2 <= len(bucket) <= 14:
            for i in range(len(bucket)):
                a = bucket[i]
                for j in range(i + 1, len(bucket)):
                    b = bucket[j]
                    if abs(len(a) - len(b)) <= 2:
                        conf_candidates[a].add(b)
                        conf_candidates[b].add(a)

    for w, cands in conf_candidates.items():
        scored: list[tuple[float, int, str]] = []
        for c in cands:
            if c == w or (w, c) in deriv_pairs or _is_trivial_inflection(w, c):
                continue
            d = _damerau_levenshtein_max2(w, c)
            if d > 2 or d == 0:
                continue
            # Higher score for dist=1, same starting letter, same length, and higher exam frequency
            score = (1.0 if d == 1 else 0.65)
            if w[0] == c[0]:
                score += 0.14
            if len(w) == len(c):
                score += 0.08
            score += min(0.12, word_book_freq[c] * 0.015)
            scored.append((round(score, 4), d, c))
        scored.sort(key=lambda x: -x[0])
        for score, dist, c in scored[:6]:
            add_edge(w, c, "confusable", score, {"dist": dist})

    # Write into SQLite in a single clean batch
    conn.execute("DELETE FROM lexeme_edges")
    conn.executemany(
        """
        INSERT OR REPLACE INTO lexeme_edges (src_lower, dst_lower, rel_type, weight, meta_json)
        VALUES (?, ?, ?, ?, ?)
        """,
        [
            (src, dst, rel_type, weight, json.dumps(meta, ensure_ascii=False, separators=(",", ":")))
            for (src, dst, rel_type), (weight, meta) in edges.items()
        ],
    )

    rem_seed: dict[str, str] = seed.get("rem") or {}
    if rem_seed:
        conn.execute("DELETE FROM lexeme_meta")
        conn.executemany(
            "INSERT OR REPLACE INTO lexeme_meta (word_lower, etymology, root_hint) VALUES (?, ?, ?)",
            [(wl, ety, "") for wl, ety in rem_seed.items() if wl in vocab],
        )

    return {
        "edges": len(edges),
        "meta": len([wl for wl in rem_seed if wl in vocab]),
        "rebuilt": 1,
    }
