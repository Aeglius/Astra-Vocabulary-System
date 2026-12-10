#!/usr/bin/env python3
"""
Astra Vocabulary System - Complete 13-Wordbook Open-Source ETL Pipeline
Generates all common Chinese & International English exam wordbooks:
  中学升学: 中考核心高频词, 高考常见核心 4600 词
  大学考级: CET-4 四级核心, CET-6 六级核心, 考研大纲 5500 词
  留学考试: 雅思全常见核心, 托福 TOEFL 核心, SAT 学术高频, GRE 学术高阶
  专业商务: 专四 TEM-4 核心, 专八 TEM-8 高阶, GMAT 商科核心, BEC 职场商务英语
"""

from __future__ import annotations

import csv
import json
import re
import zipfile
from collections import defaultdict
from pathlib import Path
from typing import Any

import pyphen
import requests

ROOT = Path(__file__).resolve().parent.parent
CACHE_DIR = ROOT / "scripts" / "_raw_cache"
WORDBOOKS_DIR = ROOT / "wordbooks"

CACHE_DIR.mkdir(parents=True, exist_ok=True)
WORDBOOKS_DIR.mkdir(parents=True, exist_ok=True)

SESSION = requests.Session()
SESSION.headers.update({"User-Agent": "AstraVocabularySystem-ETL/2.0"})

KAJWEB_BASE = "https://raw.githubusercontent.com/kajweb/dict/master/book/"
ECDICT_CSV_URL = "https://raw.githubusercontent.com/skywind3000/ECDICT/master/ecdict.csv"

BOOK_SPECS: list[dict[str, Any]] = [
    {
        "id": "zhongkao-core",
        "filename": "zhongkao-core.json",
        "name": "中考英语核心高频词",
        "category": "中学升学",
        "level": "初中 · 中考核心",
        "description": "整合全国中考考纲词表与初中核心词汇，夯实基础高频词形、音标、多义与例句。",
        "zips": ["1521164647926_ChuZhong_2.zip", "1521164652700_ChuZhong_3.zip", "1521164669076_ChuZhongluan_2.zip"],
        "ec_tag": "zk",
        "max_words": 2600,
    },
    {
        "id": "gaokao-4600",
        "filename": "gaokao-4600.json",
        "name": "高考常见核心 4600 词",
        "category": "中学升学",
        "level": "高中 · 高考核心",
        "description": "融合全国高考考纲词表、人教版高中核心词及阅读完形高频词，精选 4,600 词，配多义精解与双语例句。",
        "zips": [
            "1521164673602_GaoZhongluan_2.zip",
            "1521164675301_GaoZhong_2.zip",
            "1521164679263_GaoZhong_3.zip",
            "1521164674793_PEPGaoZhong_1.zip",
            "1521164678610_PEPGaoZhong_2.zip",
            "1521164676690_PEPGaoZhong_3.zip",
            "1521164657462_PEPGaoZhong_4.zip",
            "1521164657147_PEPGaoZhong_5.zip",
            "1521164629184_PEPGaoZhong_6.zip",
            "1521164648940_PEPGaoZhong_7.zip",
            "1521164666266_PEPGaoZhong_8.zip",
            "1521164670293_PEPGaoZhong_9.zip",
            "1521164634796_PEPGaoZhong_10.zip",
            "1521164639915_PEPGaoZhong_11.zip",
        ],
        "ec_tag": "gk",
        "exact_words": 4600,
    },
    {
        "id": "cet4-core",
        "filename": "cet4-core.json",
        "name": "大学英语四级 CET-4 核心词",
        "category": "大学考级",
        "level": "大学 · CET-4 考纲",
        "description": "覆盖全国大学英语四级全量高频考纲词与阅读核心词，助力四级高分通关。",
        "zips": ["1521164635506_CET4_2.zip", "1521164643060_CET4_3.zip"],
        "ec_tag": "cet4",
        "max_words": 4600,
    },
    {
        "id": "cet6-core",
        "filename": "cet6-core.json",
        "name": "大学英语六级 CET-6 核心词",
        "category": "大学考级",
        "level": "大学 · CET-6 进阶",
        "description": "精选大学英语六级核心难点词、高频写作替换词与学术阅读核心词。",
        "zips": ["1521164633851_CET6_3.zip", "1524052554766_CET6_2.zip"],
        "ec_tag": "cet6",
        "max_words": 4200,
    },
    {
        "id": "kaoyan-core",
        "filename": "kaoyan-core.json",
        "name": "考研英语大纲核心 5500 词",
        "category": "大学考级",
        "level": "考研 · 英语一/二",
        "description": "全面覆盖考研英语大纲 5500 核心词，强化熟词僻义、跨词性多义辨析与真题语境例句。",
        "zips": ["1521164654696_KaoYan_2.zip", "1521164658897_KaoYan_3.zip"],
        "ec_tag": "ky",
        "max_words": 5500,
    },
    {
        "id": "ielts-core",
        "filename": "ielts-core.json",
        "name": "雅思全常见核心词汇",
        "category": "留学考试",
        "level": "留学 · 雅思 6.5–8.0+",
        "description": "覆盖雅思听说读写全场景高频词与学术核心词汇，配备音节拆分、美/英音标与多义精解。",
        "zips": ["1521164624473_IELTSluan_2.zip", "1521164657744_IELTS_2.zip", "1521164666922_IELTS_3.zip"],
        "ec_tag": "ielts",
        "max_words": 6600,
    },
    {
        "id": "toefl-core",
        "filename": "toefl-core.json",
        "name": "托福 TOEFL 核心词汇",
        "category": "留学考试",
        "level": "留学 · 托福 95–115+",
        "description": "覆盖托福阅读学科词汇、听力校园/讲座高频词及综合写作核心词。",
        "zips": ["1521164640451_TOEFL_2.zip", "1521164667985_TOEFL_3.zip"],
        "ec_tag": "toefl",
        "max_words": 6000,
    },
    {
        "id": "sat-core",
        "filename": "sat-core.json",
        "name": "SAT 学术高频核心词",
        "category": "留学考试",
        "level": "留学 · 美本 SAT",
        "description": "精选新 SAT 阅读文法与学术论证高频词汇，强化精确语境语义辨析。",
        "zips": ["1521164670910_SAT_2.zip", "1521164636496_SAT_3.zip"],
        "ec_tag": "",
        "max_words": 4200,
    },
    {
        "id": "gre-core",
        "filename": "gre-core.json",
        "name": "GRE 学术高阶词汇",
        "category": "留学考试",
        "level": "留学 · 研究生 GRE",
        "description": "覆盖 GRE 填空等价高频词与高阶学术核心词汇，深度攻克抽象多义词。",
        "zips": ["1521164637271_GRE_2.zip", "1521164677706_GRE_3.zip"],
        "ec_tag": "gre",
        "max_words": 6500,
    },
    {
        "id": "tem4-core",
        "filename": "tem4-core.json",
        "name": "英语专业四级 TEM-4 核心词",
        "category": "专业商务",
        "level": "英语专业 · 专四",
        "description": "面向英语专业本科生与高阶学习者，覆盖专四完形、听写、阅读核心词表。",
        "zips": ["1521164653685_Level4_2.zip", "1521164625401_Level4luan_2.zip"],
        "ec_tag": "",
        "max_words": 4200,
    },
    {
        "id": "tem8-core",
        "filename": "tem8-core.json",
        "name": "英语专业八级 TEM-8 高阶词",
        "category": "专业商务",
        "level": "英语专业 · 专八",
        "description": "专八高阶文学、翻译与外刊精读核心词汇，显著拓展高阶表达维度。",
        "zips": ["1521164663794_Level8_2.zip"],
        "ec_tag": "",
        "max_words": 5500,
    },
    {
        "id": "gmat-core",
        "filename": "gmat-core.json",
        "name": "GMAT 商科逻辑核心词",
        "category": "专业商务",
        "level": "商学院 · GMAT",
        "description": "商科管理、经济金融与批判性逻辑推理高频词汇精选。",
        "zips": ["1521164662073_GMAT_2.zip", "1521164672691_GMAT_3.zip"],
        "ec_tag": "",
        "max_words": 3800,
    },
    {
        "id": "bec-business",
        "filename": "bec-business.json",
        "name": "BEC 职场商务英语核心词",
        "category": "专业商务",
        "level": "职场 · 剑桥商务",
        "description": "覆盖外企办公、商务谈判、市场营销、财务汇报等真实职场高频词汇。",
        "zips": ["1521164626760_BEC_2.zip", "1521164649506_BEC_3.zip"],
        "ec_tag": "",
        "max_words": 3200,
    },
]

POS_PATTERN = re.compile(
    r"^(n|v|vt|vi|adj|adv|prep|conj|pron|int|num|art|aux|a|ad|pl|abbr)\.\s*",
    re.IGNORECASE,
)

POS_NORMALIZE = {
    "a.": "adj.",
    "ad.": "adv.",
    "adj.": "adj.",
    "adv.": "adv.",
    "n.": "n.",
    "v.": "v.",
    "vt.": "vt.",
    "vi.": "vi.",
    "prep.": "prep.",
    "conj.": "conj.",
    "pron.": "pron.",
    "int.": "int.",
    "num.": "num.",
    "art.": "art.",
    "aux.": "aux.",
    "pl.": "n.",
    "abbr.": "abbr.",
}

HYPHENATOR = pyphen.Pyphen(lang="en_US")
VALID_WORD_RE = re.compile(r"^[a-zA-Z][a-zA-Z\-']{1,28}$")


def download_file(url: str, dest: Path) -> Path:
    if dest.exists() and dest.stat().st_size > 1000:
        return dest
    print(f"  [download] {dest.name} ...")
    with SESSION.get(url, stream=True, timeout=120) as resp:
        resp.raise_for_status()
        tmp = dest.with_suffix(dest.suffix + ".part")
        with open(tmp, "wb") as f:
            for chunk in resp.iter_content(chunk_size=1024 * 256):
                if chunk:
                    f.write(chunk)
        tmp.replace(dest)
    return dest


def format_phonetic(raw: str | None) -> str:
    if not raw:
        return ""
    s = raw.strip().strip("/[]").strip()
    return f"/{s}/" if s else ""


def split_syllables(word: str) -> str:
    if " " in word or len(word) <= 3:
        return word
    if "-" in word:
        return "-".join(split_syllables(p) for p in word.split("-"))
    try:
        hy = HYPHENATOR.inserted(word, hyphen="•")
        return hy if "•" in hy else word
    except Exception:
        return word


def is_clean_single_word(w: str) -> bool:
    if not w or " " in w:
        return False
    if not VALID_WORD_RE.match(w):
        return False
    if w.endswith("'") or w.endswith("-"):
        return False
    if len(w) > 2 and w.isupper():
        return False
    return True


def parse_kajweb_zip(zip_path: Path) -> list[dict[str, Any]]:
    entries: list[dict[str, Any]] = []
    with zipfile.ZipFile(zip_path, "r") as zf:
        for name in zf.namelist():
            if not name.endswith(".json"):
                continue
            text = zf.read(name).decode("utf-8", errors="ignore")
            for line in text.splitlines():
                line = line.strip()
                if not line:
                    continue
                try:
                    obj = json.loads(line)
                except json.JSONDecodeError:
                    continue
                head = re.sub(r"\s+", " ", (obj.get("headWord") or "").strip())
                if not is_clean_single_word(head):
                    continue
                content = obj.get("content", {}).get("word", {}).get("content", {})
                if not isinstance(content, dict):
                    continue

                usphone = format_phonetic(content.get("usphone") or content.get("phone"))
                ukphone = format_phonetic(content.get("ukphone") or content.get("phone"))

                trans_list = []
                for t in content.get("trans") or []:
                    if not isinstance(t, dict):
                        continue
                    pos_raw = (t.get("pos") or "").strip().lower()
                    if pos_raw and not pos_raw.endswith("."):
                        pos_raw += "."
                    pos = POS_NORMALIZE.get(pos_raw, pos_raw)
                    cn = (t.get("tranCn") or "").strip()
                    if cn:
                        trans_list.append((pos, cn))

                sentences = []
                for s in (content.get("sentence") or {}).get("sentences") or []:
                    en = re.sub(r"^(?:英文例句|例句)\s*[:：]\s*", "", (s.get("sContent") or "").strip()).strip()
                    cn = re.sub(r"^(?:中文翻译|翻译|例句翻译)\s*[:：]\s*", "", (s.get("sCn") or "").strip()).strip()
                    if en and cn and 12 <= len(en) <= 220:
                        sentences.append({"en": en, "cn": cn})

                phrases = []
                for p in (content.get("phrase") or {}).get("phrases") or []:
                    en = (p.get("pContent") or "").strip()
                    cn = (p.get("pCn") or "").strip()
                    if en and cn:
                        phrases.append({"en": en, "cn": cn})

                synonyms = []
                for sg in (content.get("syno") or {}).get("synos") or []:
                    for hw in sg.get("hwds") or []:
                        sw = (hw.get("w") or "").strip()
                        if sw and sw.lower() != head.lower() and len(sw) < 28:
                            synonyms.append(sw)

                entries.append(
                    {
                        "word": head,
                        "key": head.lower(),
                        "usphone": usphone,
                        "ukphone": ukphone,
                        "trans": trans_list,
                        "sentences": sentences,
                        "phrases": phrases,
                        "synonyms": synonyms,
                    }
                )
    return entries


def parse_ecdict_translation(trans_text: str) -> list[tuple[str, str]]:
    if not trans_text:
        return []
    lines = trans_text.replace("\\n", "\n").splitlines()
    results: list[tuple[str, str]] = []
    for line in lines:
        line = line.strip()
        if not line:
            continue
        m = POS_PATTERN.match(line)
        if m:
            pos = POS_NORMALIZE.get(m.group(1).lower() + ".", m.group(1).lower() + ".")
            rest = line[m.end() :].strip()
        else:
            pos = ""
            rest = line
        if rest:
            results.append((pos, rest))
    return results


def clean_cn_segment(text: str) -> str:
    text = text.strip()
    text = re.sub(r"^\[[^\]]+\]\s*", "", text)
    text = re.sub(r"\s+", " ", text)
    return text.strip("；;，, ")


def _cn_chars(s: str) -> set[str]:
    return set(re.findall(r"[\u4e00-\u9fff]", s))


def _is_near_duplicate(candidate: str, existing_list: list[str]) -> bool:
    c_norm = re.sub(r"[，,\s（）()\.。；;、]", "", candidate)
    c_chars = _cn_chars(c_norm)
    if not c_norm:
        return True
    for ex in existing_list:
        ex_norm = re.sub(r"[，,\s（）()\.。；;、]", "", ex)
        if c_norm == ex_norm or (len(c_norm) >= 2 and c_norm in ex_norm) or (len(ex_norm) >= 2 and ex_norm in c_norm):
            return True
        ex_chars = _cn_chars(ex_norm)
        if c_chars and ex_chars:
            overlap = len(c_chars & ex_chars) / min(len(c_chars), len(ex_chars))
            if overlap >= 0.72:
                return True
    return False


def build_rich_meanings(
    kaj_trans: list[tuple[str, str]],
    ec_trans: list[tuple[str, str]],
) -> tuple[list[dict[str, str]], str]:
    by_pos: dict[str, list[str]] = defaultdict(list)

    def add_raw(pos: str, raw_def: str) -> None:
        pos_norm = POS_NORMALIZE.get(pos.lower(), pos.lower()) if pos else ""
        canonical_pos = "v." if pos_norm in ("vt.", "vi.", "v.") else pos_norm
        for mp in re.split(r"[;；]+", raw_def):
            mp = clean_cn_segment(mp)
            if not mp:
                continue
            if mp.startswith("人名") or "(英)" in mp or "(法)" in mp or "(德)" in mp or "(美)" in mp or "姓氏" in mp:
                continue
            if len(mp) > 36:
                mp = mp.split("，")[0].split(",")[0].strip()
            if mp and not _is_near_duplicate(mp, by_pos[canonical_pos]):
                by_pos[canonical_pos].append(mp)

    for p, d in kaj_trans:
        add_raw(p, d)
    for p, d in ec_trans:
        add_raw(p, d)

    pos_order = [p for p in by_pos.keys() if p] + ([""] if "" in by_pos else [])
    senses: list[dict[str, str]] = []
    max_depth = max((len(v) for v in by_pos.values()), default=0)
    for depth in range(max_depth):
        for p in pos_order:
            clauses = by_pos[p]
            if depth < len(clauses):
                senses.append({"pos": p or "释义", "def": clauses[depth]})
                if len(senses) >= 6:
                    break
        if len(senses) >= 6:
            break

    if len(senses) < 3:
        expanded: list[dict[str, str]] = []
        seen_defs: list[str] = []
        for item in senses:
            subparts = [clean_cn_segment(x) for x in re.split(r"[，,、]+", item["def"]) if clean_cn_segment(x)]
            if len(subparts) >= 2 and len(expanded) + len(subparts) <= 6:
                for sp in subparts:
                    if not _is_near_duplicate(sp, seen_defs):
                        seen_defs.append(sp)
                        expanded.append({"pos": item["pos"], "def": sp})
            else:
                if not _is_near_duplicate(item["def"], seen_defs):
                    seen_defs.append(item["def"])
                    expanded.append(item)
        if len(expanded) > len(senses):
            senses = expanded

    senses = senses[:6]
    summary_by_pos: dict[str, list[str]] = defaultdict(list)
    for s in senses:
        if len(summary_by_pos[s["pos"]]) < 2:
            summary_by_pos[s["pos"]].append(s["def"])
    summary_parts = []
    for p, defs in list(summary_by_pos.items())[:3]:
        prefix = f"{p}" if p != "释义" else ""
        summary_parts.append(f"{prefix}{'；'.join(defs)}")
    summary = " ".join(summary_parts).strip()
    if len(summary) > 90:
        summary = summary[:87].rstrip("；;，, ") + "…"
    return senses, summary


def assign_units(words: list[dict[str, Any]], target_unit_size: int = 20) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    words_sorted = sorted(words, key=lambda x: x["word"].lower())
    by_letter: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for w in words_sorted:
        first = w["word"][0].upper()
        if not ("A" <= first <= "Z"):
            first = "Z"
        by_letter[first].append(w)

    letters = sorted(by_letter.keys())
    units_meta: list[dict[str, Any]] = []
    final_words: list[dict[str, Any]] = []

    i = 0
    while i < len(letters):
        ch = letters[i]
        group = list(by_letter[ch])
        label = ch
        while len(group) < 12 and i + 1 < len(letters) and len(group) + len(by_letter[letters[i + 1]]) <= 28:
            i += 1
            group.extend(by_letter[letters[i]])
            label = f"{ch}-{letters[i]}"
        i += 1

        if len(group) <= 26:
            uname = f"Unit{label}"
            for w in group:
                w["unit"] = uname
                final_words.append(w)
            units_meta.append({"name": uname, "count": len(group)})
        else:
            num_chunks = max(2, round(len(group) / target_unit_size))
            base_sz = len(group) // num_chunks
            rem = len(group) % num_chunks
            idx = 0
            for c in range(num_chunks):
                sz = base_sz + (1 if c < rem else 0)
                chunk = group[idx : idx + sz]
                idx += sz
                uname = f"Unit{label}({c + 1})"
                for w in chunk:
                    w["unit"] = uname
                    final_words.append(w)
                units_meta.append({"name": uname, "count": len(chunk)})
    return final_words, units_meta


def load_ecdict(csv_path: Path) -> dict[str, dict[str, Any]]:
    print("Loading ECDICT database ...")
    ecdict: dict[str, dict[str, Any]] = {}
    with open(csv_path, "r", encoding="utf-8", errors="ignore") as f:
        for row in csv.DictReader(f):
            word = (row.get("word") or "").strip()
            if not is_clean_single_word(word):
                continue
            key = word.lower()
            if key in ecdict and not word.islower():
                continue
            tags = set((row.get("tag") or "").lower().split())
            bnc = int(row.get("bnc") or 0) if (row.get("bnc") or "").isdigit() else 0
            frq = int(row.get("frq") or 0) if (row.get("frq") or "").isdigit() else 0
            ecdict[key] = {
                "word": word,
                "phonetic": format_phonetic(row.get("phonetic")),
                "translation": row.get("translation") or "",
                "tags": tags,
                "bnc": bnc,
                "frq": frq,
                "collins": int(row.get("collins") or 0) if (row.get("collins") or "").isdigit() else 0,
                "oxford": int(row.get("oxford") or 0) if (row.get("oxford") or "").isdigit() else 0,
            }
    print(f"  Loaded {len(ecdict):,} clean single-word entries.")
    return ecdict


def freq_score(ec: dict[str, Any] | None) -> float:
    if not ec:
        return 0.0
    score = 3000.0 if ec["oxford"] else 0.0
    score += ec["collins"] * 800
    if ec["bnc"] > 0:
        score += max(0, 20000 - ec["bnc"]) / 5.0
    if ec["frq"] > 0:
        score += max(0, 20000 - ec["frq"]) / 5.0
    return score


def assemble_word(key: str, kaj: dict[str, Any] | None, ec: dict[str, Any] | None) -> dict[str, Any] | None:
    word = (kaj["word"] if kaj else ec["word"] if ec else key).strip()
    if ec and ec["word"].islower():
        word = ec["word"]
    kaj_trans = kaj["trans"] if kaj else []
    ec_trans = parse_ecdict_translation(ec["translation"]) if ec else []
    meanings, summary = build_rich_meanings(kaj_trans, ec_trans)
    if not meanings or not summary:
        return None
    usphone = (kaj["usphone"] if kaj and kaj["usphone"] else (ec["phonetic"] if ec else "")) or ""
    ukphone = (kaj["ukphone"] if kaj and kaj["ukphone"] else usphone) or ""
    sentences = []
    if kaj and kaj["sentences"]:
        sentences = sorted(kaj["sentences"], key=lambda s: abs(len(s["en"]) - 72))[:2]
    phrases = kaj["phrases"][:4] if kaj else []
    synonyms = kaj["synonyms"][:5] if kaj else []
    tags = sorted(list(ec["tags"])) if ec else []
    return {
        "word": word,
        "syllables": split_syllables(word),
        "phonetic_us": usphone,
        "phonetic_uk": ukphone,
        "summary": summary,
        "meanings": meanings,
        "sentences": sentences,
        "phrases": phrases,
        "synonyms": synonyms,
        "tags": tags,
        "unit": "",
    }


def main() -> None:
    print("=== Astra Vocabulary System - 13-Wordbook Complete ETL ===")
    ecdict_path = download_file(ECDICT_CSV_URL, CACHE_DIR / "ecdict.csv")

    # 1. Download & parse all unique zips once, building a global enriched pool for sentences/phrases
    all_zips = sorted({z for spec in BOOK_SPECS for z in spec["zips"]})
    zip_keys: dict[str, set[str]] = {}
    global_kaj: dict[str, dict[str, Any]] = {}

    print(f"\n[1/3] Fetching & indexing {len(all_zips)} open-source exam corpora ...")
    for zname in all_zips:
        zpath = download_file(KAJWEB_BASE + zname, CACHE_DIR / zname)
        entries = parse_kajweb_zip(zpath)
        zset: set[str] = set()
        for e in entries:
            k = e["key"]
            zset.add(k)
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
        zip_keys[zname] = zset
    print(f"  Global enriched kajweb pool: {len(global_kaj):,} unique words.")

    print("\n[2/3] Loading ECDICT ...")
    ecdict = load_ecdict(ecdict_path)

    print("\n[3/3] Building all 13 wordbooks ...")
    manifest = []
    for spec in BOOK_SPECS:
        kaj_set: set[str] = set()
        for z in spec["zips"]:
            kaj_set |= zip_keys.get(z, set())
        ec_tag = spec.get("ec_tag", "")
        ec_set = {k for k, v in ecdict.items() if ec_tag and ec_tag in v["tags"]}
        candidates = kaj_set | ec_set

        def rank_key(k: str) -> tuple[int, float]:
            in_k = 1 if k in kaj_set else 0
            in_e = 1 if k in ec_set else 0
            has_s = 1 if (k in global_kaj and global_kaj[k]["sentences"]) else 0
            return (in_k * 4 + in_e * 3 + has_s * 2, freq_score(ecdict.get(k)))

        ranked = sorted(candidates, key=rank_key, reverse=True)
        exact = spec.get("exact_words")
        limit = exact or spec.get("max_words", 6000)

        # If exact_words requested (e.g. Gaokao 4600), prepare top-up pool
        extra: list[str] = []
        if exact and len(ranked) < exact:
            extra = sorted(
                ({k for k, v in ecdict.items() if ("cet4" in v["tags"] or "zk" in v["tags"])} - candidates),
                key=lambda k: (1 if (k in global_kaj and global_kaj[k]["sentences"]) else 0, freq_score(ecdict.get(k))),
                reverse=True,
            )

        words: list[dict[str, Any]] = []
        seen: set[str] = set()
        for k in ranked + extra:
            if len(words) >= limit:
                break
            if k in seen:
                continue
            entry = assemble_word(k, global_kaj.get(k), ecdict.get(k))
            if entry:
                words.append(entry)
                seen.add(k)

        words, units_meta = assign_units(words, target_unit_size=20)
        out_path = WORDBOOKS_DIR / spec["filename"]
        payload = {
            "id": spec["id"],
            "name": spec["name"],
            "category": spec["category"],
            "level": spec["level"],
            "description": spec["description"],
            "version": "2.0.0",
            "totalWords": len(words),
            "units": units_meta,
            "words": words,
        }
        with open(out_path, "w", encoding="utf-8") as f:
            json.dump(payload, f, ensure_ascii=False, separators=(",", ":"))
        sz_mb = out_path.stat().st_size / (1024 * 1024)
        print(f"  [OK] {spec['filename']:22s} | {len(words):5,d} words | {len(units_meta):3d} units | {sz_mb:.2f} MB")

        manifest.append(
            {
                "id": spec["id"],
                "name": spec["name"],
                "category": spec["category"],
                "level": spec["level"],
                "description": spec["description"],
                "file": spec["filename"],
                "totalWords": len(words),
                "unitCount": len(units_meta),
            }
        )

    with open(WORDBOOKS_DIR / "manifest.json", "w", encoding="utf-8") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=2)
    print(f"\nAll {len(manifest)} wordbooks built & indexed in manifest.json!")


if __name__ == "__main__":
    main()
