"""Endfield Roguelike Protocol Run ("INTEGRATED LEXICON") Backend Router."""

from __future__ import annotations

import json
import random
import sqlite3
from typing import Any

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from ..database import db_session, utc_now_iso
from ..deps import ensure_today_log, is_lexeme_shared, require_user, serialize_words_with_progress, touch_user_streak

router = APIRouter(tags=["game"])

BOSS_TEMPLATES = [
    {
        "sector": 1,
        "code": "MIMIC-01",
        "name": "同音拟态体 · MIMIC",
        "title": "SECTOR 01 BOSS // 声波伪装单元",
        "hp": 120,
        "shield": 2,
        "phases": [
            {"name": "PHASE 01 · 视觉破盾", "mode": "recognize", "hp_ratio": 1.0},
            {"name": "PHASE 02 · 声波核验（强制听写）", "mode": "dictation", "hp_ratio": 0.52},
        ],
        "lore": "窃取考纲高频词声波的拟态构筑体：先以认词击穿外层护盾，再以精准听写完成终结。",
    },
    {
        "sector": 2,
        "code": "MONOLITH-02",
        "name": "长词巨石 · MONOLITH",
        "title": "SECTOR 02 BOSS // 高阶形态构筑体",
        "hp": 175,
        "shield": 3,
        "phases": [
            {"name": "PHASE 01 · 词形识别", "mode": "recognize", "hp_ratio": 1.0},
            {"name": "PHASE 02 · 盲拼破甲（强制默写）", "mode": "spelling", "hp_ratio": 0.56},
        ],
        "lore": "由多音节高阶学术词凝聚而成的重甲单元，常规打击极易跳弹，唯有完整拼写可贯穿核心。",
    },
    {
        "sector": 3,
        "code": "ENTROPY-03",
        "name": "遗忘奇点 · ENTROPY CORE",
        "title": "FINAL BOSS // 塔卫二记忆衰减源",
        "hp": 235,
        "shield": 3,
        "phases": [
            {"name": "PHASE 01 · 混沌辨析", "mode": "recognize", "hp_ratio": 1.0},
            {"name": "PHASE 02 · 声呐校准（听写）", "mode": "dictation", "hp_ratio": 0.66},
            {"name": "PHASE 03 · 零提示奇点（默写）", "mode": "spelling", "hp_ratio": 0.34},
        ],
        "lore": "汇聚了你最易遗忘与高危混淆词元的终极奇点：连续突破认词、听写与盲默三段防线即可彻底清剿。",
    },
]


class StartRunReq(BaseModel):
    zone: str = "active_book"  # active_book | wrongbook | confusable | all_books
    archetype: str = "decoder"  # decoder | overclock | acoustic
    book_id: str | None = None


class FinishRunReq(BaseModel):
    zone: str
    archetype: str
    victory: bool
    sectors_cleared: int = 0
    score: int = 0
    max_combo: int = 0
    words_defeated: int = 0
    words_missed: int = 0
    relics: list[str] = []
    duration_seconds: int = 0


def _pick_zone_rows(
    conn: sqlite3.Connection,
    user: dict[str, Any],
    zone: str,
    book_id: str | None,
    need: int = 44,
) -> tuple[list[sqlite3.Row], str]:
    eff_book = book_id or user["active_book_id"] or "gaokao-4600"
    shared = is_lexeme_shared(user)
    prog_table = "user_lexeme_progress" if shared else "user_word_progress"

    picked: list[sqlite3.Row] = []
    seen_lowers: set[str] = set()

    def add_rows(rows: list[sqlite3.Row], cap: int | None = None) -> None:
        added = 0
        for r in rows:
            wl = r["word_lower"]
            # Prefer clean typable single words or short phrases <= 24 chars for crisp Roguelike pace
            if wl in seen_lowers or len(r["word"]) > 24:
                continue
            seen_lowers.add(wl)
            picked.append(r)
            added += 1
            if cap is not None and added >= cap:
                break
            if len(picked) >= need:
                break

    if zone == "wrongbook":
        wb_rows = conn.execute(
            f"""
            SELECT w.* FROM words w
            JOIN {prog_table} p ON p.user_id = ? AND p.word_lower = w.word_lower
            WHERE p.in_wrongbook = 1
            ORDER BY CASE WHEN w.book_id = ? THEN 0 ELSE 1 END, p.wrong_count DESC, RANDOM()
            LIMIT 60
            """,
            (user["id"], eff_book),
        ).fetchall()
        add_rows(list(wb_rows))

    elif zone == "confusable":
        conf_rows = conn.execute(
            """
            SELECT w.* FROM words w
            WHERE w.book_id = ?
              AND EXISTS (SELECT 1 FROM lexeme_edges e WHERE e.src_lower = w.word_lower AND e.rel_type = 'confusable')
            ORDER BY RANDOM()
            LIMIT 60
            """,
            (eff_book,),
        ).fetchall()
        add_rows(list(conf_rows))
        if len(picked) < need:
            global_conf = conn.execute(
                """
                SELECT w.* FROM words w
                WHERE EXISTS (SELECT 1 FROM lexeme_edges e WHERE e.src_lower = w.word_lower AND e.rel_type = 'confusable')
                ORDER BY RANDOM()
                LIMIT 80
                """
            ).fetchall()
            add_rows(list(global_conf))

    elif zone == "all_books":
        # Mix active book, wrongbook, and cross-exam words
        mix_rows = conn.execute(
            """
            SELECT w.* FROM words w
            JOIN wordbooks wb ON wb.id = w.book_id
            WHERE wb.is_enabled = 1 AND LENGTH(w.word) BETWEEN 4 AND 16 AND INSTR(w.word, ' ') = 0
            ORDER BY RANDOM()
            LIMIT 100
            """
        ).fetchall()
        add_rows(list(mix_rows))

    # Default (active_book) or backfill when zone has fewer words than `need`
    if len(picked) < need:
        # First mix due/learning words from active book, then fresh words from active book
        active_due = conn.execute(
            f"""
            SELECT w.* FROM words w
            LEFT JOIN {prog_table} p ON p.user_id = ? AND p.word_lower = w.word_lower
            WHERE w.book_id = ?
            ORDER BY
                CASE WHEN COALESCE(p.in_wrongbook, 0) = 1 THEN 0
                     WHEN COALESCE(p.status, 'new') IN ('learning', 'review') THEN 1
                     WHEN COALESCE(p.status, 'new') = 'new' THEN 2
                     ELSE 3 END ASC,
                RANDOM()
            LIMIT 120
            """,
            (user["id"], eff_book),
        ).fetchall()
        add_rows(list(active_due))

    if len(picked) < need:
        fallback = conn.execute(
            "SELECT * FROM words WHERE LENGTH(word) BETWEEN 4 AND 16 ORDER BY RANDOM() LIMIT 80"
        ).fetchall()
        add_rows(list(fallback))

    book_row = conn.execute("SELECT name FROM wordbooks WHERE id = ?", (eff_book,)).fetchone()
    book_name = book_row["name"] if book_row else eff_book
    return picked[:need], book_name


def _enrich_game_words(
    conn: sqlite3.Connection,
    user: dict[str, Any],
    rows: list[sqlite3.Row],
    eff_book: str,
) -> list[dict[str, Any]]:
    if not rows:
        return []
    shared = is_lexeme_shared(user)
    words = serialize_words_with_progress(conn, user["id"], rows, shared)
    lowers = [r["word_lower"] for r in rows]
    ph = ",".join("?" * len(lowers))

    # 1. Etymology hints from lexeme_meta
    ety_rows = conn.execute(
        f"SELECT word_lower, etymology FROM lexeme_meta WHERE word_lower IN ({ph})",
        lowers,
    ).fetchall()
    ety_map = {r["word_lower"]: r["etymology"] for r in ety_rows}

    # 2. Knowledge Graph edges for elite confusable distractors + resonator hints
    edge_rows = conn.execute(
        f"""
        SELECT src_lower, dst_lower, rel_type, weight, meta_json
        FROM lexeme_edges
        WHERE src_lower IN ({ph})
        ORDER BY weight DESC
        """,
        lowers,
    ).fetchall()
    edges_by_src: dict[str, list[sqlite3.Row]] = {}
    neighbor_lowers: set[str] = set()
    for er in edge_rows:
        lst = edges_by_src.setdefault(er["src_lower"], [])
        if len(lst) < 16:
            lst.append(er)
            neighbor_lowers.add(er["dst_lower"])

    # Resolve neighbor summaries from DB
    neighbor_sum: dict[str, tuple[str, str]] = {}
    if neighbor_lowers:
        nlist = list(neighbor_lowers)
        for i in range(0, len(nlist), 400):
            chunk = nlist[i : i + 400]
            ph_n = ",".join("?" * len(chunk))
            nrows = conn.execute(
                f"SELECT word_lower, word, summary FROM words WHERE word_lower IN ({ph_n}) GROUP BY word_lower",
                chunk,
            ).fetchall()
            for nr in nrows:
                neighbor_sum[nr["word_lower"]] = (nr["word"], nr["summary"])

    # Standard distractor pool from active book + global
    pool_rows = list(
        conn.execute(
            "SELECT id, word, word_lower, summary FROM words WHERE book_id = ? ORDER BY RANDOM() LIMIT 240",
            (eff_book,),
        ).fetchall()
    )
    if len(pool_rows) < 20:
        pool_rows.extend(conn.execute("SELECT id, word, word_lower, summary FROM words ORDER BY RANDOM() LIMIT 120").fetchall())
    pool = [dict(r) for r in pool_rows]

    for w in words:
        wl = w["word"].lower()
        w["etymology"] = ety_map.get(wl, "")

        # Graph hints for `星图共振器` relic
        g_hints: list[dict[str, str]] = []
        conf_distractors: list[dict[str, Any]] = []
        seen_d: set[str] = {w["summary"]}

        for er in edges_by_src.get(wl, []):
            rt = er["rel_type"]
            dst = er["dst_lower"]
            if rt in ("synonym", "phrase", "derivative") and len(g_hints) < 3:
                ns = neighbor_sum.get(dst)
                meta = {}
                try:
                    meta = json.loads(er["meta_json"] or "{}")
                except Exception:
                    pass
                lbl = "近义" if rt == "synonym" else ("搭配" if rt == "phrase" else "同根")
                g_hints.append(
                    {
                        "type": lbl,
                        "word": meta.get("en") or (ns[0] if ns else dst),
                        "hint": meta.get("cn") or meta.get("tran") or (ns[1] if ns else ""),
                    }
                )
            if rt in ("confusable", "derivative") and dst in neighbor_sum and len(conf_distractors) < 3:
                nw, nsum = neighbor_sum[dst]
                if nsum and nsum not in seen_d:
                    seen_d.add(nsum)
                    conf_distractors.append({"text": nsum, "is_correct": False, "word": nw, "is_confusable": rt == "confusable"})

        w["graph_hints"] = g_hints

        # Build normal 4-choice options
        cands = [p for p in pool if p["word_lower"] != wl and p["summary"] != w["summary"]]
        pos_prefix = w["summary"].split(".")[0] + "." if "." in w["summary"][:6] else ""
        same_pos = [p for p in cands if pos_prefix and p["summary"].startswith(pos_prefix)]
        chosen_norm: list[dict[str, Any]] = random.sample(same_pos, 3) if len(same_pos) >= 3 else (
            list(same_pos) + random.sample([p for p in cands if p not in same_pos], min(3 - len(same_pos), len([p for p in cands if p not in same_pos])))
        )
        norm_opts = [{"text": w["summary"], "is_correct": True, "word": w["word"], "is_confusable": False}] + [
            {"text": c["summary"], "is_correct": False, "word": c["word"], "is_confusable": False} for c in chosen_norm[:3]
        ]
        random.shuffle(norm_opts)
        w["options"] = norm_opts

        # Build ELITE 4-choice options (prefer Knowledge Graph confusables + derivatives!)
        elite_wrong = list(conf_distractors)
        for c in chosen_norm:
            if len(elite_wrong) >= 3:
                break
            if c["summary"] not in seen_d:
                seen_d.add(c["summary"])
                elite_wrong.append({"text": c["summary"], "is_correct": False, "word": c["word"], "is_confusable": False})
        elite_opts = [{"text": w["summary"], "is_correct": True, "word": w["word"], "is_confusable": False}] + elite_wrong[:3]
        random.shuffle(elite_opts)
        w["elite_options"] = elite_opts
        w["has_confusable_trap"] = any(o.get("is_confusable") for o in elite_opts)

    return words


def _build_sector_map(sector_idx: int, words_pool: list[dict[str, Any]], cursor: int) -> tuple[dict[str, Any], int]:
    """Generate a crisp 4-column branching Endfield tactical map for one sector."""
    boss_tmpl = BOSS_TEMPLATES[sector_idx - 1]
    n_pool = len(words_pool)

    def take_words(count: int, prefer_long: bool = False, prefer_confusable: bool = False) -> list[dict[str, Any]]:
        nonlocal cursor
        if n_pool == 0:
            return []
        selected: list[dict[str, Any]] = []
        # Optional smart ordering pass on remaining slice
        rem = words_pool[cursor:] + words_pool[:cursor]
        if prefer_long:
            rem = sorted(rem, key=lambda x: (-len(x["word"]), x["id"]))
        elif prefer_confusable:
            rem = sorted(rem, key=lambda x: (0 if x.get("has_confusable_trap") else 1, -x["progress"]["wrong_count"]))
        for w in rem:
            if len(selected) >= count:
                break
            if all(s["id"] != w["id"] for s in selected):
                selected.append(w)
        cursor = (cursor + count) % max(1, n_pool)
        return selected

    prefix = f"s{sector_idx}"
    # Column 0 (2 choices) -> Column 1 (3 choices: Elite / Event / Combat) -> Column 2 (2 choices: Supply / Elite) -> Column 3 (Boss)
    mode_c1 = "recognize" if sector_idx == 1 else ("dictation" if sector_idx == 2 else "recognize")
    mode_c2 = "dictation" if sector_idx == 1 else "spelling"

    nodes = [
        # Column 0
        {
            "id": f"{prefix}-0a",
            "col": 0,
            "row": 0,
            "type": "combat",
            "code": f"S0{sector_idx}-A1",
            "title": "前哨信号校准",
            "subtitle": "认词突击 · 3 词",
            "battle_mode": mode_c1,
            "enemy_name": f"信标拦截机 // MK-{sector_idx}A",
            "enemy_hp": 55 + sector_idx * 18,
            "enemy_shield": 0,
            "reward_credits": 24 + sector_idx * 6,
            "next_ids": [f"{prefix}-1a", f"{prefix}-1b"],
            "words": take_words(4),
        },
        {
            "id": f"{prefix}-0b",
            "col": 0,
            "row": 1,
            "type": "combat",
            "code": f"S0{sector_idx}-B1",
            "title": "声波信道截获",
            "subtitle": "听写/拼写 · 3 词",
            "battle_mode": mode_c2,
            "enemy_name": f"回声侦察体 // MK-{sector_idx}B",
            "enemy_hp": 60 + sector_idx * 18,
            "enemy_shield": 1,
            "reward_credits": 30 + sector_idx * 6,
            "next_ids": [f"{prefix}-1b", f"{prefix}-1c"],
            "words": take_words(4),
        },
        # Column 1
        {
            "id": f"{prefix}-1a",
            "col": 1,
            "row": 0,
            "type": "elite",
            "code": f"S0{sector_idx}-ELT",
            "title": "险路恶敌 · 形近干扰",
            "subtitle": "图谱高危陷阱 · 必掉精密协议",
            "battle_mode": "recognize",
            "enemy_name": f"形近拟态精英 // ELITE-{sector_idx}",
            "enemy_hp": 88 + sector_idx * 26,
            "enemy_shield": 2,
            "reward_credits": 48 + sector_idx * 10,
            "next_ids": [f"{prefix}-2a", f"{prefix}-2b"],
            "words": take_words(5, prefer_confusable=True),
        },
        {
            "id": f"{prefix}-1b",
            "col": 1,
            "row": 1,
            "type": "event",
            "code": f"S0{sector_idx}-SIG",
            "title": "不期而遇 · 失联终端",
            "subtitle": "高风险盲拼 / 协议博弈",
            "battle_mode": "spelling",
            "enemy_name": "未知数据节点",
            "enemy_hp": 0,
            "enemy_shield": 0,
            "reward_credits": 0,
            "next_ids": [f"{prefix}-2a", f"{prefix}-2b"],
            "words": take_words(2, prefer_long=True),
        },
        {
            "id": f"{prefix}-1c",
            "col": 1,
            "row": 2,
            "type": "combat",
            "code": f"S0{sector_idx}-C2",
            "title": "高频频段清扫",
            "subtitle": "混合校验 · 3 词",
            "battle_mode": "mixed",
            "enemy_name": f"脉冲巡逻单元 // UNIT-{sector_idx}C",
            "enemy_hp": 68 + sector_idx * 20,
            "enemy_shield": 1,
            "reward_credits": 32 + sector_idx * 8,
            "next_ids": [f"{prefix}-2b"],
            "words": take_words(4),
        },
        # Column 2
        {
            "id": f"{prefix}-2a",
            "col": 2,
            "row": 0,
            "type": "supply",
            "code": f"S0{sector_idx}-SUP",
            "title": "帝江号战术补给",
            "subtitle": "源石锭采购协议 / 修复护盾",
            "battle_mode": "none",
            "enemy_name": "DIJIANG SUPPLY DEPOT",
            "enemy_hp": 0,
            "enemy_shield": 0,
            "reward_credits": 0,
            "next_ids": [f"{prefix}-boss"],
            "words": [],
        },
        {
            "id": f"{prefix}-2b",
            "col": 2,
            "row": 1,
            "type": "elite",
            "code": f"S0{sector_idx}-HVY",
            "title": "重甲词元拦截",
            "subtitle": "听写/默写攻坚 · 丰厚奖励",
            "battle_mode": "dictation" if sector_idx != 2 else "spelling",
            "enemy_name": f"重型音素壁垒 // AEGIS-{sector_idx}",
            "enemy_hp": 92 + sector_idx * 26,
            "enemy_shield": 2,
            "reward_credits": 52 + sector_idx * 10,
            "next_ids": [f"{prefix}-boss"],
            "words": take_words(5, prefer_long=(sector_idx >= 2)),
        },
        # Column 3 (Sector Boss)
        {
            "id": f"{prefix}-boss",
            "col": 3,
            "row": 0,
            "type": "boss",
            "code": boss_tmpl["code"],
            "title": boss_tmpl["name"],
            "subtitle": boss_tmpl["title"],
            "battle_mode": "boss",
            "enemy_name": boss_tmpl["name"],
            "enemy_hp": boss_tmpl["hp"],
            "enemy_shield": boss_tmpl["shield"],
            "reward_credits": 70 + sector_idx * 20,
            "boss": boss_tmpl,
            "next_ids": [],
            "words": take_words(8, prefer_long=(sector_idx == 2), prefer_confusable=(sector_idx == 3)),
        },
    ]

    sector_names = {
        1: ("SECTOR 01 · 谷地外围信号带", "VALLEY PERIMETER // THREAT LV.1"),
        2: ("SECTOR 02 · 工业核心编译区", "AIC CORE COMPILER // THREAT LV.2"),
        3: ("SECTOR 03 · 塔卫二遗忘奇点", "TALOS-II ENTROPY ZONE // THREAT LV.3"),
    }
    name_cn, code_en = sector_names[sector_idx]
    return {
        "sector": sector_idx,
        "name": name_cn,
        "code": code_en,
        "nodes": nodes,
    }, cursor


@router.post("/api/game/run/start")
def start_game_run(req: StartRunReq, user: dict[str, Any] = Depends(require_user)) -> dict[str, Any]:
    if req.zone not in ("active_book", "wrongbook", "confusable", "all_books"):
        raise HTTPException(status_code=400, detail="无效的出击词域")
    if req.archetype not in ("decoder", "overclock", "acoustic"):
        raise HTTPException(status_code=400, detail="无效的干员流派")

    eff_book = req.book_id or user["active_book_id"] or "gaokao-4600"
    with db_session() as conn:
        rows, book_name = _pick_zone_rows(conn, user, req.zone, eff_book, need=46)
        if not rows:
            raise HTTPException(status_code=400, detail="当前词库暂无可用词条，请先切换词书")
        enriched = _enrich_game_words(conn, user, rows, eff_book)

    random.shuffle(enriched)
    sectors = []
    cursor = 0
    for s_idx in (1, 2, 3):
        sec, cursor = _build_sector_map(s_idx, enriched, cursor)
        sectors.append(sec)

    return {
        "run_id": f"RUN-{random.randint(100000, 999999)}",
        "zone": req.zone,
        "archetype": req.archetype,
        "book_id": eff_book,
        "book_name": book_name,
        "total_word_pool": len(enriched),
        "sectors": sectors,
    }


@router.post("/api/game/run/finish")
def finish_game_run(req: FinishRunReq, user: dict[str, Any] = Depends(require_user)) -> dict[str, Any]:
    # Convert score + victory bonus into real Astra Coins cleanly (capped sensibly)
    base_coins = max(5, min(180, int(req.score // 45)))
    victory_bonus = 40 if req.victory else 0
    wrongbook_bonus = int(base_coins * 0.4) if req.zone == "wrongbook" else 0
    coins_earned = min(260, base_coins + victory_bonus + wrongbook_bonus)

    with db_session() as conn:
        conn.execute(
            """
            INSERT INTO game_runs (
                user_id, zone, archetype, victory, sectors_cleared, score, max_combo,
                words_defeated, words_missed, coins_earned, relics_json, duration_seconds, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                user["id"],
                req.zone[:32],
                req.archetype[:32],
                1 if req.victory else 0,
                max(0, min(3, req.sectors_cleared)),
                max(0, req.score),
                max(0, req.max_combo),
                max(0, req.words_defeated),
                max(0, req.words_missed),
                coins_earned,
                json.dumps([str(r)[:48] for r in req.relics[:32]], ensure_ascii=False),
                max(0, min(36000, req.duration_seconds)),
                utc_now_iso(),
            ),
        )
        conn.execute("UPDATE users SET coins = coins + ? WHERE id = ?", (coins_earned, user["id"]))
        touch_user_streak(conn, user["id"])
        today = ensure_today_log(conn, user["id"])
        conn.execute(
            """
            UPDATE study_logs
            SET study_seconds = study_seconds + ?, coins_earned = coins_earned + ?
            WHERE user_id = ? AND study_date = ?
            """,
            (max(0, min(7200, req.duration_seconds)), coins_earned, user["id"], today),
        )
        new_coins = conn.execute("SELECT coins FROM users WHERE id = ?", (user["id"],)).fetchone()["coins"]

    return {
        "status": "ok",
        "coins_earned": coins_earned,
        "coins": new_coins,
    }


@router.get("/api/game/stats")
def get_game_stats(user: dict[str, Any] = Depends(require_user)) -> dict[str, Any]:
    with db_session() as conn:
        agg = conn.execute(
            """
            SELECT COUNT(*) AS total_runs,
                   COALESCE(SUM(victory), 0) AS victories,
                   COALESCE(MAX(score), 0) AS best_score,
                   COALESCE(MAX(max_combo), 0) AS best_combo,
                   COALESCE(SUM(words_defeated), 0) AS total_words_defeated
            FROM game_runs
            WHERE user_id = ?
            """,
            (user["id"],),
        ).fetchone()

        rows = conn.execute(
            """
            SELECT id, zone, archetype, victory, sectors_cleared, score, max_combo,
                   words_defeated, words_missed, coins_earned, relics_json, duration_seconds, created_at
            FROM game_runs
            WHERE user_id = ?
            ORDER BY id DESC
            LIMIT 12
            """,
            (user["id"],),
        ).fetchall()

        all_relic_rows = conn.execute(
            "SELECT relics_json FROM game_runs WHERE user_id = ?",
            (user["id"],),
        ).fetchall()

    unlocked: set[str] = set()
    for rr in all_relic_rows:
        try:
            for item in json.loads(rr["relics_json"] or "[]"):
                unlocked.add(str(item))
        except Exception:
            pass

    recent = []
    for r in rows:
        try:
            relics = json.loads(r["relics_json"] or "[]")
        except Exception:
            relics = []
        recent.append(
            {
                "id": r["id"],
                "zone": r["zone"],
                "archetype": r["archetype"],
                "victory": bool(r["victory"]),
                "sectors_cleared": r["sectors_cleared"],
                "score": r["score"],
                "max_combo": r["max_combo"],
                "words_defeated": r["words_defeated"],
                "words_missed": r["words_missed"],
                "coins_earned": r["coins_earned"],
                "relics": relics,
                "duration_seconds": r["duration_seconds"],
                "created_at": r["created_at"],
            }
        )

    return {
        "total_runs": agg["total_runs"],
        "victories": agg["victories"],
        "best_score": agg["best_score"],
        "best_combo": agg["best_combo"],
        "total_words_defeated": agg["total_words_defeated"],
        "unlocked_relics": sorted(unlocked),
        "recent_runs": recent,
    }
