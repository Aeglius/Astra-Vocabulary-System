#!/usr/bin/env python3
"""
Astra Vocabulary System - Mega GRE (16,800 words) & Gaokao/IELTS Phrases Builder
Appends 3 high-value decks cleanly alongside the existing 13 wordbooks:
  1. gre-master-18k.json  : GRE 终极全量 16,800 词专项 (15,000~18,000 target range)
  2. gaokao-phrases.json  : 高中 / 高考常见高频词组 (2,000 curated exam phrases)
  3. ielts-phrases.json   : 雅思高频学术词组与搭配 (2,200 curated IELTS collocations)
"""

from __future__ import annotations

import csv
import json
import re
import sys
import zipfile
from collections import defaultdict
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))

from build_wordbooks import (  # noqa: E402
    CACHE_DIR,
    WORDBOOKS_DIR,
    assemble_word,
    assign_units,
    build_rich_meanings,
    clean_cn_segment,
    is_clean_single_word,
    load_ecdict,
    parse_ecdict_translation,
    parse_kajweb_zip,
)

PHRASE_VALID_RE = re.compile(r"^[a-z][a-z'\-\s]{3,42}$")
JARGON_BRACKET_RE = re.compile(
    r"\[(?:计|电|医|化|机|物|数|法|生|地|军|天|音|体|建|农|水|矿|航|邮|印|纺|冶|经|商|财|解|药|植|动|微|生态|古|俚|方|心理|气象|地质|石油|汽车|铁路|船舶|航空|光学|电磁|核|林|牧|渔|食|轻|纺|土|矿|测|图|宗|哲|逻)\]"
)
PROPER_CN_RE = re.compile(r"(人名|姓氏|地名|国名|\(英\)|\(美\)|\(法\)|\(德\)|\(拉\)|公司名|品牌)")

FUNCTION_PARTICLES = {
    "up", "down", "out", "in", "on", "off", "for", "with", "to", "of", "from",
    "into", "over", "through", "away", "back", "about", "after", "against",
    "by", "at", "as", "under", "across", "along", "around", "aside", "apart",
    "forward", "together", "without", "beyond", "between", "within", "upon",
}

HIGH_VALUE_VERBS_STARTERS = {
    "make", "take", "give", "get", "put", "set", "turn", "break", "bring",
    "come", "go", "keep", "look", "hold", "carry", "call", "run", "stand",
    "fall", "be", "have", "do", "pay", "play", "catch", "cut", "draw", "drop",
    "fill", "find", "hand", "hang", "lay", "lead", "leave", "let", "live",
    "pass", "pick", "point", "pull", "push", "reach", "send", "show", "shut",
    "speak", "stick", "think", "throw", "try", "use", "watch", "work", "write",
    "account", "adapt", "add", "adhere", "adjust", "agree", "aim", "allow",
    "amount", "appeal", "apply", "approve", "arise", "associate", "attach",
    "attribute", "avail", "bear", "belong", "benefit", "blame", "boast",
    "burst", "care", "cater", "change", "charge", "check", "clear", "cling",
    "coincide", "collaborate", "combine", "comment", "commit", "communicate",
    "compare", "compensate", "compete", "complain", "comply", "concentrate",
    "concern", "conclude", "confine", "conform", "connect", "consist",
    "contribute", "convert", "convince", "cope", "correspond", "count",
    "cover", "date", "deal", "decide", "dedicate", "defend", "delight",
    "deliver", "depend", "deprive", "derive", "devote", "die", "differ",
    "dispose", "distinguish", "divide", "embark", "emerge", "engage",
    "ensure", "equip", "escape", "establish", "evaluate", "exceed", "exclude",
    "expose", "face", "fail", "focus", "force", "form", "gain", "glance",
    "grant", "grow", "guarantee", "happen", "hear", "help", "hesitate",
    "identify", "impact", "implement", "imply", "impose", "improve", "include",
    "increase", "indicate", "indulge", "infer", "influence", "inform", "insist",
    "inspire", "integrate", "intend", "interact", "interfere", "interpret",
    "invest", "involve", "issue", "join", "judge", "jump", "knock", "know",
    "lack", "laugh", "lean", "learn", "lie", "link", "listen", "long", "lose",
    "maintain", "manage", "matter", "mean", "meet", "mention", "mind", "miss",
    "move", "need", "object", "obtain", "occur", "offer", "open", "operate",
    "oppose", "opt", "originate", "overcome", "owe", "participate", "persist",
    "persuade", "plan", "pose", "prefer", "prepare", "present", "preserve",
    "prevail", "prevent", "proceed", "produce", "profit", "prohibit", "promote",
    "propose", "protect", "protest", "prove", "provide", "pursue", "qualify",
    "react", "realize", "recall", "receive", "recognize", "recommend", "recover",
    "reduce", "refer", "reflect", "refrain", "refuse", "regard", "regret",
    "reject", "relate", "release", "rely", "remain", "remember", "remind",
    "remove", "replace", "reply", "report", "represent", "require", "research",
    "resemble", "reserve", "resign", "resist", "resolve", "resort", "respect",
    "respond", "rest", "restore", "restrict", "result", "retain", "retire",
    "return", "reveal", "reverse", "review", "revise", "rid", "rise", "risk",
    "rule", "sacrifice", "satisfy", "save", "search", "see", "seek", "seem",
    "seize", "select", "serve", "settle", "shape", "share", "shift", "sign",
    "sit", "sleep", "slip", "slow", "solve", "sort", "spare", "specialize",
    "spend", "split", "spread", "spring", "start", "stay", "stem", "step",
    "stop", "store", "strengthen", "stress", "strike", "strive", "struggle",
    "study", "submit", "subscribe", "substitute", "succeed", "suffer", "suggest",
    "suit", "sum", "supply", "support", "suppose", "surrender", "survive",
    "suspect", "sustain", "switch", "sympathize", "tackle", "talk", "target",
    "tell", "tend", "test", "thank", "tie", "touch", "trace", "track", "trade",
    "transfer", "transform", "translate", "transmit", "treat", "trigger",
    "trust", "undergo", "understand", "undertake", "unite", "update", "urge",
    "utilize", "value", "vary", "view", "violate", "visit", "vote", "wait",
    "wake", "walk", "wander", "want", "warn", "waste", "wear", "weigh",
    "welcome", "win", "wipe", "wish", "withdraw", "witness", "wonder", "worry",
    "worth", "yield",
}

PREP_CONJ_STARTERS = {
    "in", "on", "at", "by", "for", "with", "without", "out", "under", "over",
    "from", "to", "as", "all", "no", "not", "so", "more", "less", "rather",
    "instead", "because", "due", "thanks", "prior", "apart", "aside", "ahead",
    "according", "regardless", "contrary", "owing", "up", "down", "back",
    "once", "even", "ever", "just", "far", "long", "little", "few", "many",
    "much", "such", "each", "every", "both", "either", "neither", "above",
    "below", "beyond", "before", "after", "since", "until", "while", "once",
    "now", "then", "here", "there", "first", "last", "next", "second",
}


def load_ecdict_phrases(csv_path: Path) -> dict[str, dict[str, Any]]:
    """Load clean multi-word phrases from ECDICT for validation & multi-sense enrichment."""
    phrases: dict[str, dict[str, Any]] = {}
    with open(csv_path, "r", encoding="utf-8", errors="ignore") as f:
        for row in csv.DictReader(f):
            w = re.sub(r"\s+", " ", (row.get("word") or "").strip())
            if " " not in w or not PHRASE_VALID_RE.match(w):
                continue
            tr = (row.get("translation") or "").strip()
            if not tr or JARGON_BRACKET_RE.search(tr) or PROPER_CN_RE.search(tr):
                continue
            key = w.lower()
            if key not in phrases:
                phrases[key] = {
                    "word": w,
                    "translation": tr,
                    "bnc": int(row.get("bnc") or 0) if (row.get("bnc") or "").isdigit() else 0,
                    "frq": int(row.get("frq") or 0) if (row.get("frq") or "").isdigit() else 0,
                }
    return phrases


def collect_global_kaj_and_phrases() -> tuple[
    dict[str, dict[str, Any]],
    dict[str, set[str]],
    dict[str, list[dict[str, Any]]],
]:
    """Parse all cached kajweb zips for enriched words, per-zip word sets, and per-zip raw phrases."""
    all_zips = sorted(p.name for p in CACHE_DIR.glob("*.zip"))
    global_kaj: dict[str, dict[str, Any]] = {}
    zip_words: dict[str, set[str]] = {}
    zip_phrases: dict[str, list[dict[str, Any]]] = {}

    for zname in all_zips:
        entries = parse_kajweb_zip(CACHE_DIR / zname)
        wset: set[str] = set()
        plist: list[dict[str, Any]] = []
        for e in entries:
            k = e["key"]
            wset.add(k)
            if k not in global_kaj:
                global_kaj[k] = {
                    "word": e["word"],
                    "usphone": e["usphone"],
                    "ukphone": e["ukphone"],
                    "trans": list(e["trans"]),
                    "sentences": list(e["sentences"]),
                    "phrases": list(e["phrases"]),
                    "synonyms": list(e["synonyms"]),
                }
            else:
                cur = global_kaj[k]
                if not cur["usphone"] and e["usphone"]:
                    cur["usphone"] = e["usphone"]
                if not cur["ukphone"] and e["ukphone"]:
                    cur["ukphone"] = e["ukphone"]
                if len(cur["trans"]) < 8:
                    cur["trans"].extend(e["trans"])
                if len(cur["sentences"]) < 4:
                    seen_en = {s["en"] for s in cur["sentences"]}
                    for s in e["sentences"]:
                        if s["en"] not in seen_en:
                            cur["sentences"].append(s)
                            seen_en.add(s["en"])
                if len(cur["phrases"]) < 4:
                    seen_ph = {p["en"] for p in cur["phrases"]}
                    for p in e["phrases"]:
                        if p["en"] not in seen_ph:
                            cur["phrases"].append(p)
                            seen_ph.add(p["en"])
                if len(cur["synonyms"]) < 5:
                    seen_sy = set(cur["synonyms"])
                    for sy in e["synonyms"]:
                        if sy not in seen_sy:
                            cur["synonyms"].append(sy)
                            seen_sy.add(sy)

            for ph in e["phrases"]:
                plist.append(
                    {
                        "en": ph["en"],
                        "cn": ph["cn"],
                        "parent_word": e["word"],
                        "parent_sentences": e["sentences"],
                    }
                )
        zip_words[zname] = wset
        zip_phrases[zname] = plist

    return global_kaj, zip_words, zip_phrases


def build_mega_gre(
    global_kaj: dict[str, dict[str, Any]],
    zip_words: dict[str, set[str]],
    ecdict: dict[str, dict[str, Any]],
    target_count: int = 16800,
) -> dict[str, Any]:
    """Assemble a vetted 16,800-word Mega GRE Master deck (within 15,000~18,000 target)."""
    print(f"\n[A] Building Mega GRE Master Deck (target {target_count:,} words) ...")

    gre_zip_set: set[str] = set()
    tier2_set: set[str] = set()
    for zname, wset in zip_words.items():
        if "GRE" in zname:
            gre_zip_set |= wset
        elif any(k in zname for k in ("Level8", "SAT", "GMAT", "TOEFL", "IELTS", "KaoYan", "CET6", "Level4")):
            tier2_set |= wset

    ec_gre_set = {k for k, v in ecdict.items() if "gre" in v["tags"]}
    pure_gre = gre_zip_set | ec_gre_set

    # Also curate Tier-3 high-level academic / literary words from ECDICT (avoiding inflections/junk)
    base_words_seen = set(ecdict.keys())
    inflection_suffixes = ("s", "es", "ed", "ing", "er", "est", "ly")

    def looks_like_trivial_inflection(w: str) -> bool:
        if len(w) <= 5:
            return False
        if w.endswith("ies") and (w[:-3] + "y") in base_words_seen:
            return True
        if w.endswith("ied") and (w[:-3] + "y") in base_words_seen:
            return True
        if w.endswith("ing") and (w[:-3] in base_words_seen or (w[:-3] + "e") in base_words_seen):
            return True
        if w.endswith("ed") and (w[:-2] in base_words_seen or w[:-1] in base_words_seen):
            return True
        if w.endswith("s") and not w.endswith(("ss", "us", "is", "ous")) and w[:-1] in base_words_seen:
            return True
        return False

    scored_candidates: list[tuple[int, float, str]] = []
    all_keys = pure_gre | tier2_set | set(ecdict.keys())

    for k in all_keys:
        ec = ecdict.get(k)
        kaj = global_kaj.get(k)
        if not ec and not kaj:
            continue
        if len(k) < 3 or "-" in k or "'" in k:
            if k not in pure_gre:
                continue

        # Skip proper nouns / uppercase abbreviations unless in pure GRE
        raw_w = (ec["word"] if ec else kaj["word"]).strip()
        if raw_w and not raw_w[0].islower() and k not in pure_gre:
            continue

        # Must have non-jargon meaningful Chinese translation
        if ec and (PROPER_CN_RE.search(ec["translation"]) or JARGON_BRACKET_RE.search(ec["translation"])):
            if k not in pure_gre:
                continue

        tier = 0
        sub_score = 0.0

        if k in pure_gre:
            tier = 100
            if k in gre_zip_set:
                sub_score += 500
            if k in ec_gre_set:
                sub_score += 400
            if kaj and kaj["sentences"]:
                sub_score += 180
        elif k in tier2_set:
            if ec and "zk" in ec["tags"] and ec["bnc"] > 0 and ec["bnc"] < 1400:
                # Skip ultra-basic middle-school words (like 'apple', 'book') from GRE specialist deck
                continue
            tier = 70
            if kaj and kaj["sentences"]:
                sub_score += 220
            if ec:
                if "toefl" in ec["tags"] or "ielts" in ec["tags"] or "ky" in ec["tags"] or "cet6" in ec["tags"]:
                    sub_score += 200
                if ec["bnc"] >= 2000:
                    sub_score += min(300, (ec["bnc"] - 1500) / 40.0)
        else:
            # Tier 3: Academic / literary ECDICT expansion
            if not ec or not ec["phonetic"]:
                continue
            if len(k) < 5 or looks_like_trivial_inflection(k):
                continue
            bnc, frq = ec["bnc"], ec["frq"]
            is_acad = (
                ec["collins"] >= 1
                or (2800 <= bnc <= 36000)
                or (2800 <= frq <= 36000)
                or any(t in ec["tags"] for t in ("toefl", "ielts", "ky", "cet6"))
            )
            if not is_acad:
                continue
            # Prefer real multi-sense words (have POS markers and multiple clauses)
            tr = ec["translation"]
            if not re.search(r"(?:n|v|vt|vi|adj|adv|a)\.", tr):
                continue
            tier = 40
            sub_score += ec["collins"] * 120
            if 4000 <= bnc <= 25000:
                sub_score += 260
            elif 2800 <= bnc <= 36000:
                sub_score += 140
            if 4000 <= frq <= 25000:
                sub_score += 220
            # Reward richer multi-sense vocabulary
            sub_score += min(150, len(re.split(r"[;；\n]+", tr)) * 30)

        scored_candidates.append((tier, sub_score, k))

    scored_candidates.sort(key=lambda x: (x[0], x[1], x[2]), reverse=True)

    words: list[dict[str, Any]] = []
    seen: set[str] = set()
    tier_counts = defaultdict(int)
    for tier, _sc, k in scored_candidates:
        if len(words) >= target_count:
            break
        if k in seen:
            continue
        entry = assemble_word(k, global_kaj.get(k), ecdict.get(k))
        if not entry:
            continue
        if len(entry["summary"]) < 2:
            continue
        words.append(entry)
        seen.add(k)
        tier_counts[tier] += 1

    # Clean inline domain bracket tags like "[农] " inside meanings & summaries
    inline_br = re.compile(r"\[[^\]]+\]\s*")
    for entry in words:
        for m in entry["meanings"]:
            m["def"] = inline_br.sub("", m["def"]).strip("；;，, ")
        entry["summary"] = inline_br.sub("", entry["summary"]).strip("；;，, ")

    words, units_meta = assign_units(words, target_unit_size=25)
    out_path = WORDBOOKS_DIR / "gre-master-18k.json"
    payload = {
        "id": "gre-master-18k",
        "name": "GRE 终极全量 16800 词专项",
        "category": "留学考试",
        "level": "GRE 专项 · 16,800 词",
        "description": "超大 16,800 词量 GRE 终极专项全词库：完整囊括 GRE 核心/红宝/3000 全量词汇、SAT/TEM-8/GMAT/TOEFL 高难学术词与拉丁希腊高阶书面语，按字母切分单元，配音节拆分与多义精解。",
        "version": "2.0.0",
        "totalWords": len(words),
        "units": units_meta,
        "words": words,
    }
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, separators=(",", ":"))
    sz_mb = out_path.stat().st_size / (1024 * 1024)
    print(
        f"  [OK] gre-master-18k.json | {len(words):,d} words | {len(units_meta)} units | {sz_mb:.2f} MB "
        f"(Tier1-GRE={tier_counts[100]:,}, Tier2-Adv={tier_counts[70]:,}, Tier3-Acad={tier_counts[40]:,})"
    )
    return {
        "id": payload["id"],
        "name": payload["name"],
        "category": payload["category"],
        "level": payload["level"],
        "description": payload["description"],
        "file": "gre-master-18k.json",
        "totalWords": len(words),
        "unitCount": len(units_meta),
    }


def build_sentence_index(global_kaj: dict[str, dict[str, Any]]) -> tuple[list[dict[str, str]], dict[str, list[int]]]:
    """Build a fast inverted index over ALL ~45k bilingual kajweb sentences for phrase matching."""
    all_sens: list[dict[str, str]] = []
    seen_en: set[str] = set()
    inv: dict[str, list[int]] = defaultdict(list)
    tok_re = re.compile(r"[a-z]+")
    for info in global_kaj.values():
        for s in info.get("sentences") or []:
            en = s.get("en", "").strip()
            cn = s.get("cn", "").strip()
            if not en or not cn or en in seen_en:
                continue
            seen_en.add(en)
            idx = len(all_sens)
            all_sens.append({"en": en, "cn": cn, "_low": en.lower()})
            for tok in set(tok_re.findall(en.lower())):
                if len(tok) >= 3:
                    inv[tok].append(idx)
    return all_sens, inv


def find_phrase_sentences(
    phrase_lower: str,
    existing: list[dict[str, str]],
    all_sens: list[dict[str, str]],
    inv: dict[str, list[int]],
) -> list[dict[str, str]]:
    if len(existing) >= 2:
        return existing[:2]
    results = list(existing)
    seen = {s["en"] for s in results}
    toks = [t for t in re.findall(r"[a-z]+", phrase_lower) if len(t) >= 3]
    if not toks:
        return results
    # Pick rarest content word in phrase to narrow candidate sentences fast
    toks.sort(key=lambda t: len(inv.get(t, [])))
    cand_ids = inv.get(toks[0], [])
    if not cand_ids:
        return results
    # Exact substring search first (with word boundaries)
    pat = re.compile(r"\b" + re.escape(phrase_lower) + r"\b")
    for sid in cand_ids[:2500]:
        s = all_sens[sid]
        if s["en"] in seen:
            continue
        if pat.search(s["_low"]):
            results.append({"en": s["en"], "cn": s["cn"]})
            seen.add(s["en"])
            if len(results) >= 2:
                break
    return results


def build_phrase_deck(
    deck_id: str,
    filename: str,
    name: str,
    level: str,
    description: str,
    source_zip_substrs: tuple[str, ...],
    zip_phrases: dict[str, list[dict[str, Any]]],
    ec_phrases: dict[str, dict[str, Any]],
    all_sens: list[dict[str, str]],
    sent_inv: dict[str, list[int]],
    target_count: int,
    prefer_academic: bool = False,
) -> dict[str, Any]:
    """Curate an ultra-clean, high-utility exam phrase & collocation deck."""
    print(f"\n[B] Building Phrase Deck: {name} (target {target_count:,} phrases) ...")

    # Aggregate unique candidate phrases from selected exam zips
    cand_map: dict[str, dict[str, Any]] = {}
    for zname, plist in zip_phrases.items():
        if not any(sub in zname for sub in source_zip_substrs):
            continue
        is_primary = (not prefer_academic and "GaoZhong" in zname) or (prefer_academic and "IELTS" in zname)
        for item in plist:
            raw_en = re.sub(r"\s+", " ", item["en"]).strip()
            raw_cn = item["cn"].strip()
            if not raw_en or not raw_cn or " " not in raw_en:
                continue
            # Clean trailing punctuation
            raw_en = raw_en.strip(".,;:!?\"'()[] ")
            if not PHRASE_VALID_RE.match(raw_en):
                continue
            words_in_ph = raw_en.split()
            if not (2 <= len(words_in_ph) <= 5):
                continue
            if JARGON_BRACKET_RE.search(raw_cn) or PROPER_CN_RE.search(raw_cn):
                continue
            # Reject overly technical Chinese terms
            if any(bad in raw_cn for bad in ("算法", "电路", "电压", "电流", "矩阵", "化合物", "分子", "方程", "细胞", "器官", "疾病", "炎症", "晶体", "基因", "寄存器", "编译器", "数据库", "网络协议")):
                continue

            key = raw_en.lower()
            if key not in cand_map:
                cand_map[key] = {
                    "en": raw_en,
                    "cns": [raw_cn],
                    "freq": 1 + (1 if is_primary else 0),
                    "primary": is_primary,
                    "parent_words": {item["parent_word"]},
                    "sentences": [],
                }
            else:
                cand_map[key]["freq"] += 1 + (1 if is_primary else 0)
                if is_primary:
                    cand_map[key]["primary"] = True
                if raw_cn not in cand_map[key]["cns"]:
                    cand_map[key]["cns"].append(raw_cn)
                cand_map[key]["parent_words"].add(item["parent_word"])

            # Attach best matching bilingual example sentence containing this phrase (or parent context)
            if len(cand_map[key]["sentences"]) < 2:
                seen_s = {s["en"] for s in cand_map[key]["sentences"]}
                for s in item["parent_sentences"]:
                    if s["en"] in seen_s:
                        continue
                    if key in s["en"].lower():
                        cand_map[key]["sentences"].insert(0, s)
                        seen_s.add(s["en"])
                        break

    # Score phrases for genuine exam usefulness (idioms, phrasal verbs, academic collocations)
    scored: list[tuple[float, str]] = []
    for key, info in cand_map.items():
        toks = key.split()
        first, last = toks[0], toks[-1]
        score = 0.0

        if info["primary"]:
            score += 45.0
        score += min(40.0, info["freq"] * 12.0)

        # Confirmed in ECDICT multi-word dictionary = massive legitimacy boost!
        ec_hit = ec_phrases.get(key)
        if ec_hit:
            score += 60.0

        # True phrasal verbs / prepositional idioms / exam collocations!
        has_particle = any(t in FUNCTION_PARTICLES for t in toks)
        if first in HIGH_VALUE_VERBS_STARTERS and has_particle:
            score += 55.0
        elif first in PREP_CONJ_STARTERS and len(toks) >= 2:
            score += 48.0
        elif last in FUNCTION_PARTICLES:
            score += 36.0
        elif has_particle:
            score += 24.0
        else:
            # Pure noun-noun compound (e.g. 'water pipe'): allow high-frequency IELTS academic collocations,
            # penalize obscure non-dictionary compounds
            if ec_hit:
                score += 18.0 if prefer_academic else 10.0
            else:
                score -= 18.0

        # Exact sentence match bonus!
        if info["sentences"]:
            score += 30.0

        # Clean length sweet spot (2~4 words)
        if len(toks) in (2, 3):
            score += 12.0
        elif len(toks) == 4:
            score += 6.0

        # Academic IELTS boost (longer lexical words >= 6 chars)
        if prefer_academic and any(len(t) >= 7 for t in toks):
            score += 14.0

        # Mild penalty for overly obscure single-occurrence noun phrases with very long weird translations
        if not ec_hit and info["freq"] <= 1 and not has_particle:
            score -= 25.0

        scored.append((score, key))

    scored.sort(key=lambda x: (x[0], x[1]), reverse=True)

    entries: list[dict[str, Any]] = []
    seen_keys: set[str] = set()
    for _sc, key in scored:
        if len(entries) >= target_count:
            break
        if key in seen_keys:
            continue
        info = cand_map[key]
        ec_hit = ec_phrases.get(key)

        lead_pos_re = re.compile(r"^(?:n|v|vt|vi|adj|adv|prep|conj|pron|int|a|ad|phr)\.\s*", re.IGNORECASE)
        inline_br_re = re.compile(r"\[[^\]]+\]\s*")
        kaj_trans = [("phr.", inline_br_re.sub("", lead_pos_re.sub("", cn.strip())).strip()) for cn in info["cns"]]
        ec_trans = parse_ecdict_translation(ec_hit["translation"]) if ec_hit else []
        ec_trans_norm = [("phr.", inline_br_re.sub("", lead_pos_re.sub("", d.strip())).strip()) for _p, d in ec_trans]
        meanings, summary = build_rich_meanings(kaj_trans, ec_trans_norm)
        if not meanings or not summary:
            continue
        for m in meanings:
            m["pos"] = "phr."
            m["def"] = inline_br_re.sub("", lead_pos_re.sub("", m["def"])).strip("；;，, ")
        summary = inline_br_re.sub("", summary).strip("；;，, ")

        # Search global 45k bilingual sentence index for authentic exact-match usage sentences!
        sentences = find_phrase_sentences(key, info["sentences"], all_sens, sent_inv)
        related = sorted(list(info["parent_words"]))[:4]

        entries.append(
            {
                "word": info["en"],
                "syllables": info["en"],
                "phonetic_us": "",
                "phonetic_uk": "",
                "summary": summary,
                "meanings": meanings,
                "sentences": sentences,
                "phrases": [],
                "synonyms": related,
                "tags": ["phrase", "ielts" if prefer_academic else "gk"],
                "unit": "",
            }
        )
        seen_keys.add(key)

    entries, units_meta = assign_units(entries, target_unit_size=20)
    out_path = WORDBOOKS_DIR / filename
    payload = {
        "id": deck_id,
        "name": name,
        "category": "高频词组",
        "level": level,
        "description": description,
        "version": "2.0.0",
        "totalWords": len(entries),
        "units": units_meta,
        "words": entries,
    }
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, separators=(",", ":"))
    sz_mb = out_path.stat().st_size / (1024 * 1024)
    sample_list = [e["word"] for e in entries[:10]]
    with_sen = sum(1 for e in entries if e["sentences"])
    print(
        f"  [OK] {filename:22s} | {len(entries):,d} phrases | {len(units_meta)} units | "
        f"{sz_mb:.2f} MB | {with_sen} with exact sentences"
    )
    print(f"       Samples: {sample_list}")
    return {
        "id": payload["id"],
        "name": payload["name"],
        "category": payload["category"],
        "level": payload["level"],
        "description": payload["description"],
        "file": filename,
        "totalWords": len(entries),
        "unitCount": len(units_meta),
    }


def main() -> None:
    print("=== Astra Vocabulary System - Mega GRE (16,800) & Gaokao/IELTS Phrases ETL ===")
    ecdict_path = CACHE_DIR / "ecdict.csv"
    if not ecdict_path.exists():
        raise FileNotFoundError(f"Missing cached ECDICT at {ecdict_path}")

    print("[1/4] Indexing cached kajweb corpora & phrase graphs ...")
    global_kaj, zip_words, zip_phrases = collect_global_kaj_and_phrases()
    print(f"  Indexed {len(global_kaj):,} words across {len(zip_words)} exam zips.")

    print("[2/4] Loading ECDICT single-word & multi-word phrase indexes ...")
    ecdict = load_ecdict(ecdict_path)
    ec_phrases = load_ecdict_phrases(ecdict_path)
    print(f"  Loaded {len(ec_phrases):,} clean ECDICT multi-word phrases.")

    print("[3/4] Indexing global bilingual sentence pool & generating 3 new decks ...")
    all_sens, sent_inv = build_sentence_index(global_kaj)
    print(f"  Indexed {len(all_sens):,} unique bilingual sentences for exact phrase matching.")
    m_gre = build_mega_gre(global_kaj, zip_words, ecdict, target_count=16800)
    m_gk_ph = build_phrase_deck(
        deck_id="gaokao-phrases",
        filename="gaokao-phrases.json",
        name="高中 / 高考常见高频词组",
        level="高中 · 高考核心词组 2000",
        description="精选高中人教版与全国高考阅读、完形、写作高频动词短语、介词短语与固定搭配 2,000 条，剔除冷僻科技术语，支持整句美音朗读、多义辨析与艾宾浩斯复习。",
        source_zip_substrs=("GaoZhong", "CET4"),
        zip_phrases=zip_phrases,
        ec_phrases=ec_phrases,
        all_sens=all_sens,
        sent_inv=sent_inv,
        target_count=2000,
        prefer_academic=False,
    )
    m_ie_ph = build_phrase_deck(
        deck_id="ielts-phrases",
        filename="ielts-phrases.json",
        name="雅思高频学术词组与搭配",
        level="留学 · 雅思读写词组 2200",
        description="覆盖雅思阅读同义替换、大小作文高分学术搭配与口语地道短语 2,200 条，含多义精解、原境例句与整句美/英音朗读。",
        source_zip_substrs=("IELTS", "TOEFL"),
        zip_phrases=zip_phrases,
        ec_phrases=ec_phrases,
        all_sens=all_sens,
        sent_inv=sent_inv,
        target_count=2200,
        prefer_academic=True,
    )

    print("\n[4/4] Updating wordbooks/manifest.json ...")
    manifest_path = WORDBOOKS_DIR / "manifest.json"
    existing = json.loads(manifest_path.read_text(encoding="utf-8")) if manifest_path.exists() else []
    new_ids = {m_gre["id"], m_gk_ph["id"], m_ie_ph["id"]}
    filtered = [m for m in existing if m.get("id") not in new_ids]

    # Insert gre-master-18k right after gre-core, and append the two phrase decks cleanly
    final_manifest: list[dict[str, Any]] = []
    inserted_gre = False
    for m in filtered:
        final_manifest.append(m)
        if m.get("id") == "gre-core":
            final_manifest.append(m_gre)
            inserted_gre = True
    if not inserted_gre:
        final_manifest.append(m_gre)
    final_manifest.append(m_gk_ph)
    final_manifest.append(m_ie_ph)

    manifest_path.write_text(json.dumps(final_manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    total_entries = sum(int(m.get("totalWords") or 0) for m in final_manifest)
    print(f"Done! manifest.json now contains {len(final_manifest)} decks ({total_entries:,d} total entries).")


if __name__ == "__main__":
    main()
