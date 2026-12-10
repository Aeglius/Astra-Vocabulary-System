"""Ebbinghaus Review Summary, Personal Wrongbook & Analytics Report Router."""

from __future__ import annotations

import json
import re
from collections import defaultdict
from datetime import datetime, timedelta
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query

from ..database import db_session, utc_now_iso
from ..deps import is_lexeme_shared, require_user, resolve_word_rows_for_lexemes, serialize_user, serialize_word_row
from ..ebbinghaus import FAMILIAR_CURVE, STAGE_LABELS, STANDARD_CURVE

router = APIRouter(tags=["review"])

ERROR_TAG_META: dict[str, tuple[str, str]] = {
    "vowel_swap": ("元音替换混淆", "重点辨析 a/e/i/o/u 轻读音节，建议听写时配合 0.75× 慢速精听并按音节切分记忆"),
    "double_letter": ("双写字母失误", "留意重读闭音节及拉丁前缀同化（如 ac-/ad-/col-/com-）引发的双写辅音"),
    "transposition": ("相邻字母倒置", "常见于 ie/ei 与高频字母对打字抢拍，建议默写后对照音节慢读一遍再回车"),
    "suffix_error": ("词尾/词缀变形错误", "重点巩固 -ance/-ence、-able/-ible、-tion/-sion 等高频学术词尾规则"),
    "omission": ("漏拼字母（尤其弱读/静音）", "弱读音节与不发音字母（kn-/wr-/gh）易漏写，建议优先按音节拆分记忆"),
    "insertion": ("多写冗余字母", "受汉语拼音习惯或形近词干扰导致多写，建议结合知识图谱对比形近词"),
    "substitution": ("辅音替换失误", "注意 c/s、c/k、ph/f、g/j 等同音异形辅音拼写对应关系"),
    "word_boundary": ("词组空格/连字符边界", "多词短语需留意词间空格与连字符位置，默写前先看清提示词数"),
}

POS_LABELS: dict[str, str] = {
    "n.": "名词 n.",
    "v.": "动词 v.",
    "adj.": "形容词 adj.",
    "adv.": "副词 adv.",
    "prep.": "介词/连词",
    "phrase": "短语/词组",
    "other": "其他词性",
}


def _normalize_pos_bucket(raw_pos: str, word_text: str = "") -> str:
    if " " in (word_text or "").strip():
        return "phrase"
    p = (raw_pos or "").strip().lower().rstrip(".")
    if p in ("n", "noun"):
        return "n."
    if p in ("v", "vt", "vi", "verb"):
        return "v."
    if p in ("adj", "a", "adjective"):
        return "adj."
    if p in ("adv", "ad", "adverb"):
        return "adv."
    if p in ("prep", "conj", "pron", "art", "int", "num"):
        return "prep."
    if p in ("phr", "phrase", "idiom"):
        return "phrase"
    return "other"


def _length_bucket(word_text: str, word_len: int = 0) -> tuple[str, str]:
    clean = (word_text or "").strip()
    if " " in clean:
        return ("phrase", "短语词组")
    n = word_len or len(clean)
    if n <= 4:
        return ("1-4", "1–4 字母")
    if n <= 6:
        return ("5-6", "5–6 字母")
    if n <= 8:
        return ("7-8", "7–8 字母")
    if n <= 10:
        return ("9-10", "9–10 字母")
    return ("11+", "11+ 长难词")


def _parse_iso_dt(raw: str | None) -> datetime | None:
    if not raw:
        return None
    try:
        return datetime.fromisoformat(raw.replace("Z", "+00:00")).replace(tzinfo=None)
    except Exception:
        return None


@router.get("/api/review/summary")
def review_summary(user: dict[str, Any] = Depends(require_user)) -> dict[str, Any]:
    shared = is_lexeme_shared(user)
    table = "user_lexeme_progress" if shared else "user_word_progress"
    with db_session() as conn:
        now = datetime.utcnow().replace(microsecond=0)
        now_iso = now.isoformat() + "Z"

        due_now = conn.execute(
            f"SELECT COUNT(*) FROM {table} WHERE user_id = ? AND status IN ('learning', 'review') AND next_review_at <= ?",
            (user["id"], now_iso),
        ).fetchone()[0]

        due_wrong = conn.execute(
            f"SELECT COUNT(*) FROM {table} WHERE user_id = ? AND in_wrongbook = 1 AND next_review_at <= ?",
            (user["id"], now_iso),
        ).fetchone()[0]

        due_familiar = max(0, due_now - due_wrong)

        wrongbook_total = conn.execute(
            f"SELECT COUNT(*) FROM {table} WHERE user_id = ? AND in_wrongbook = 1",
            (user["id"],),
        ).fetchone()[0]

        forecast = []
        for day_offset in range(0, 7):
            start_dt = (now + timedelta(days=day_offset)).replace(hour=0, minute=0, second=0)
            end_dt = start_dt + timedelta(days=1)
            if day_offset == 0:
                cnt = due_now
                label = "今天"
            else:
                cnt = conn.execute(
                    f"""
                    SELECT COUNT(*) FROM {table}
                    WHERE user_id = ? AND status IN ('learning', 'review')
                      AND next_review_at >= ? AND next_review_at < ?
                    """,
                    (user["id"], start_dt.isoformat() + "Z", end_dt.isoformat() + "Z"),
                ).fetchone()[0]
                label = f"+{day_offset}天"
            forecast.append({"day": start_dt.strftime("%m-%d"), "label": label, "count": cnt})

        stage_rows = conn.execute(
            f"SELECT stage, COUNT(*) AS cnt FROM {table} WHERE user_id = ? AND status != 'new' GROUP BY stage ORDER BY stage ASC",
            (user["id"],),
        ).fetchall()
        stage_map = {r["stage"]: r["cnt"] for r in stage_rows}
        stages = [{"stage": s, "label": STAGE_LABELS[s], "count": stage_map.get(s, 0)} for s in range(0, 7)]

    return {
        "due_now": due_now,
        "due_wrong": due_wrong,
        "due_familiar": due_familiar,
        "wrongbook_total": wrongbook_total,
        "forecast": forecast,
        "stages": stages,
    }


@router.get("/api/wrongbook")
def get_wrongbook(
    book_id: str = Query(default="ALL"),
    search: str = Query(default=""),
    sort: str = Query(default="recent"),
    user: dict[str, Any] = Depends(require_user),
) -> dict[str, Any]:
    shared = is_lexeme_shared(user)
    with db_session() as conn:
        if shared:
            order_sql = "lp.wrong_count DESC, lp.last_wrong_at DESC" if sort == "count" else "lp.last_wrong_at DESC, lp.wrong_count DESC"
            clauses = ["lp.user_id = ?", "lp.in_wrongbook = 1"]
            params: list[Any] = [user["id"]]
            if book_id and book_id != "ALL":
                clauses.append("EXISTS (SELECT 1 FROM words w WHERE w.book_id = ? AND w.word_lower = lp.word_lower)")
                params.append(book_id)
            if search.strip():
                q = f"%{search.strip()}%"
                clauses.append("EXISTS (SELECT 1 FROM words w WHERE w.word_lower = lp.word_lower AND (w.word LIKE ? OR w.summary LIKE ?))")
                params.extend([q, q])
            lp_rows = conn.execute(
                f"SELECT lp.* FROM user_lexeme_progress lp WHERE {' AND '.join(clauses)} ORDER BY {order_sql} LIMIT 500",
                params,
            ).fetchall()
            pref_book = book_id if (book_id and book_id != "ALL") else user["active_book_id"]
            resolved = resolve_word_rows_for_lexemes(
                conn, user["id"], [r["word_lower"] for r in lp_rows], preferred_book_id=pref_book
            )
            result = []
            for lp in lp_rows:
                wr = resolved.get(lp["word_lower"])
                if wr is None:
                    continue
                item = serialize_word_row(wr, lp, shared_from_other_book=False)
                item["book_name"] = wr["book_name"] or wr["book_id"]
                result.append(item)
            return {"total": len(result), "words": result}

        clauses = ["p.user_id = ?", "p.in_wrongbook = 1"]
        params = [user["id"]]
        if book_id and book_id != "ALL":
            clauses.append("p.book_id = ?")
            params.append(book_id)
        if search.strip():
            q = f"%{search.strip()}%"
            clauses.append("(w.word LIKE ? OR w.summary LIKE ?)")
            params.extend([q, q])
        order_sql = "p.wrong_count DESC, p.last_wrong_at DESC" if sort == "count" else "p.last_wrong_at DESC, p.wrong_count DESC"

        rows = conn.execute(
            f"""
            SELECT w.*, p.status AS p_status, p.stage AS p_stage, p.interval_days AS p_interval_days,
                   p.next_review_at AS p_next_review_at, p.last_reviewed_at AS p_last_reviewed_at,
                   p.correct_count AS p_correct_count, p.wrong_count AS p_wrong_count,
                   p.consecutive_correct AS p_consecutive_correct, p.in_wrongbook AS p_in_wrongbook,
                   p.last_wrong_at AS p_last_wrong_at, p.wrong_reason AS p_wrong_reason, p.note AS p_note,
                   wb.name AS book_name
            FROM user_word_progress p
            JOIN words w ON w.id = p.word_id
            LEFT JOIN wordbooks wb ON wb.id = w.book_id
            WHERE {' AND '.join(clauses)}
            ORDER BY {order_sql}
            LIMIT 500
            """,
            params,
        ).fetchall()

        result = []
        for r in rows:
            prog_proxy = {
                "status": r["p_status"],
                "stage": r["p_stage"],
                "interval_days": r["p_interval_days"],
                "next_review_at": r["p_next_review_at"],
                "last_reviewed_at": r["p_last_reviewed_at"],
                "correct_count": r["p_correct_count"],
                "wrong_count": r["p_wrong_count"],
                "consecutive_correct": r["p_consecutive_correct"],
                "in_wrongbook": r["p_in_wrongbook"],
                "last_wrong_at": r["p_last_wrong_at"],
                "wrong_reason": r["p_wrong_reason"],
                "note": r["p_note"],
            }
            item = serialize_word_row(r, prog_proxy)
            item["book_name"] = r["book_name"] or r["book_id"]
            result.append(item)

    return {"total": len(result), "words": result}


@router.post("/api/wrongbook/{word_id}/toggle")
def toggle_wrongbook(word_id: int, user: dict[str, Any] = Depends(require_user)) -> dict[str, Any]:
    with db_session() as conn:
        word = conn.execute("SELECT * FROM words WHERE id = ?", (word_id,)).fetchone()
        if not word:
            raise HTTPException(status_code=404, detail="单词不存在")
        cur = conn.execute(
            "SELECT * FROM user_word_progress WHERE user_id = ? AND word_id = ?",
            (user["id"], word_id),
        ).fetchone()
        lex_cur = conn.execute(
            "SELECT * FROM user_lexeme_progress WHERE user_id = ? AND word_lower = ?",
            (user["id"], word["word_lower"]),
        ).fetchone()
        shared = is_lexeme_shared(user)
        now_iso = utc_now_iso()
        cur_flag = (lex_cur["in_wrongbook"] if lex_cur else 0) if shared else (cur["in_wrongbook"] if cur else 0)
        new_flag = 0 if cur_flag else 1
        if cur:
            conn.execute(
                """
                UPDATE user_word_progress
                SET in_wrongbook = ?,
                    last_wrong_at = CASE WHEN ? = 1 THEN ? ELSE last_wrong_at END,
                    wrong_reason = CASE WHEN ? = 1 THEN 'manual' ELSE wrong_reason END,
                    next_review_at = CASE WHEN ? = 1 THEN ? ELSE next_review_at END,
                    status = CASE WHEN ? = 1 AND status = 'new' THEN 'learning' ELSE status END
                WHERE id = ?
                """,
                (new_flag, new_flag, now_iso, new_flag, new_flag, now_iso, new_flag, cur["id"]),
            )
        elif new_flag == 1:
            conn.execute(
                """
                INSERT INTO user_word_progress (
                    user_id, word_id, book_id, word_lower, status, stage, interval_days,
                    next_review_at, last_reviewed_at, wrong_count, in_wrongbook, last_wrong_at, wrong_reason
                ) VALUES (?, ?, ?, ?, 'learning', 0, 0.02, ?, ?, 1, 1, ?, 'manual')
                """,
                (user["id"], word["id"], word["book_id"], word["word_lower"], now_iso, now_iso, now_iso),
            )
        # Keep Global Lexeme wrongbook flag in sync
        conn.execute(
            """
            INSERT INTO user_lexeme_progress (
                user_id, word_lower, status, stage, interval_days, next_review_at,
                last_reviewed_at, wrong_count, in_wrongbook, last_wrong_at, wrong_reason
            ) VALUES (?, ?, 'learning', 0, 0.02, ?, ?, 1, ?, ?, 'manual')
            ON CONFLICT(user_id, word_lower) DO UPDATE SET
                in_wrongbook = excluded.in_wrongbook,
                last_wrong_at = CASE WHEN excluded.in_wrongbook = 1 THEN excluded.last_wrong_at ELSE user_lexeme_progress.last_wrong_at END,
                wrong_reason = CASE WHEN excluded.in_wrongbook = 1 THEN 'manual' ELSE user_lexeme_progress.wrong_reason END,
                next_review_at = CASE WHEN excluded.in_wrongbook = 1 THEN excluded.next_review_at ELSE user_lexeme_progress.next_review_at END
            """,
            (user["id"], word["word_lower"], now_iso, now_iso, new_flag, now_iso),
        )
    return {"word_id": word_id, "in_wrongbook": bool(new_flag)}


@router.get("/api/stats/report")
def overall_report(user: dict[str, Any] = Depends(require_user)) -> dict[str, Any]:
    shared = is_lexeme_shared(user)
    table = "user_lexeme_progress" if shared else "user_word_progress"
    with db_session() as conn:
        logs = conn.execute(
            "SELECT * FROM study_logs WHERE user_id = ? ORDER BY study_date DESC LIMIT 30",
            (user["id"],),
        ).fetchall()
        logs_list = [dict(r) for r in reversed(logs)]

        totals = conn.execute(
            """
            SELECT
                COALESCE(SUM(new_words), 0) AS total_new,
                COALESCE(SUM(reviewed_words), 0) AS total_reviewed,
                COALESCE(SUM(correct_answers), 0) AS total_correct,
                COALESCE(SUM(total_answers), 0) AS total_answers,
                COALESCE(SUM(study_seconds), 0) AS total_seconds
            FROM study_logs WHERE user_id = ?
            """,
            (user["id"],),
        ).fetchone()

        status_rows = conn.execute(
            f"SELECT status, COUNT(*) AS cnt FROM {table} WHERE user_id = ? GROUP BY status",
            (user["id"],),
        ).fetchall()
        status_counts = {r["status"]: r["cnt"] for r in status_rows}

        wrong_cnt = conn.execute(
            f"SELECT COUNT(*) FROM {table} WHERE user_id = ? AND in_wrongbook = 1",
            (user["id"],),
        ).fetchone()[0]

        unique_lexemes_learned = conn.execute(
            "SELECT COUNT(*) FROM user_lexeme_progress WHERE user_id = ? AND status != 'new'",
            (user["id"],),
        ).fetchone()[0]
        cross_book_mapped_entries = conn.execute(
            """
            SELECT COUNT(*) FROM words w
            JOIN user_lexeme_progress lp ON lp.user_id = ? AND lp.word_lower = w.word_lower
            WHERE lp.status != 'new'
            """,
            (user["id"],),
        ).fetchone()[0]

        passed_steps = conn.execute(
            "SELECT COUNT(*) FROM unit_step_progress WHERE user_id = ? AND status = 'passed'",
            (user["id"],),
        ).fetchone()[0]

        if shared:
            books = conn.execute(
                """
                SELECT wb.id, wb.name, wb.category, wb.total_words,
                       (SELECT COUNT(*) FROM words w JOIN user_lexeme_progress lp ON lp.user_id = ? AND lp.word_lower = w.word_lower WHERE w.book_id = wb.id AND lp.status != 'new') AS learned,
                       (SELECT COUNT(*) FROM words w JOIN user_lexeme_progress lp ON lp.user_id = ? AND lp.word_lower = w.word_lower WHERE w.book_id = wb.id AND lp.status = 'mastered') AS mastered,
                       (SELECT COUNT(*) FROM words w JOIN user_lexeme_progress lp ON lp.user_id = ? AND lp.word_lower = w.word_lower WHERE w.book_id = wb.id AND lp.in_wrongbook = 1) AS wrong
                FROM wordbooks wb
                WHERE wb.is_enabled = 1
                ORDER BY wb.is_builtin DESC, wb.created_at ASC
                """,
                (user["id"], user["id"], user["id"]),
            ).fetchall()
        else:
            books = conn.execute(
                """
                SELECT wb.id, wb.name, wb.category, wb.total_words,
                       (SELECT COUNT(*) FROM user_word_progress p WHERE p.user_id = ? AND p.book_id = wb.id AND p.status != 'new') AS learned,
                       (SELECT COUNT(*) FROM user_word_progress p WHERE p.user_id = ? AND p.book_id = wb.id AND p.status = 'mastered') AS mastered,
                       (SELECT COUNT(*) FROM user_word_progress p WHERE p.user_id = ? AND p.book_id = wb.id AND p.in_wrongbook = 1) AS wrong
                FROM wordbooks wb
                WHERE wb.is_enabled = 1
                ORDER BY wb.is_builtin DESC, wb.created_at ASC
                """,
                (user["id"], user["id"], user["id"]),
            ).fetchall()

        stage_rows = conn.execute(
            f"SELECT stage, COUNT(*) AS cnt FROM {table} WHERE user_id = ? AND status != 'new' GROUP BY stage",
            (user["id"],),
        ).fetchall()
        stage_map = {r["stage"]: r["cnt"] for r in stage_rows}
        stages = [{"stage": s, "label": STAGE_LABELS[s], "count": stage_map.get(s, 0)} for s in range(0, 7)]

    total_ans = totals["total_answers"] or 0
    accuracy = round((totals["total_correct"] * 100.0) / total_ans, 1) if total_ans > 0 else 100.0

    return {
        "user": serialize_user(user),
        "overview": {
            "total_learned": status_counts.get("learning", 0) + status_counts.get("review", 0) + status_counts.get("mastered", 0),
            "mastered": status_counts.get("mastered", 0),
            "in_review": status_counts.get("review", 0),
            "in_learning": status_counts.get("learning", 0),
            "wrongbook": wrong_cnt,
            "accuracy": accuracy,
            "total_answers": total_ans,
            "total_study_minutes": round((totals["total_seconds"] or 0) / 60.0, 1),
            "passed_steps": passed_steps,
            "share_lexeme_memory": shared,
            "unique_lexemes_learned": unique_lexemes_learned,
            "cross_book_mapped_entries": cross_book_mapped_entries,
        },
        "daily_logs": logs_list,
        "books": [dict(b) for b in books],
        "stages": stages,
    }


@router.get("/api/stats/diagnostics")
def learning_diagnostics(user: dict[str, Any] = Depends(require_user)) -> dict[str, Any]:
    """
    Deep Learning Behavior Diagnostics (v6.2):
      - Recognize vs Spelling gap & Listen vs Write gap
      - Error rates by Part of Speech & Word Length
      - Top LCS spelling error patterns with concrete examples
      - Daily study time vs memory retention efficiency
      - 7 / 30 / 90 day Ebbinghaus workload forecast (direct scheduled + stage-cascade echo)
      - Actionable natural-language diagnostic insights
    """
    shared = is_lexeme_shared(user)
    prog_table = "user_lexeme_progress" if shared else "user_word_progress"

    with db_session() as conn:
        events = conn.execute(
            """
            SELECT word_id, book_id, word_lower, mode, sub_mode, outcome,
                   typed_input, error_tags_json, word_len, pos, duration_ms, created_at
            FROM answer_events
            WHERE user_id = ?
            ORDER BY id DESC
            LIMIT 4000
            """,
            (user["id"],),
        ).fetchall()

        prog_rows = conn.execute(
            f"""
            SELECT word_lower, status, stage, interval_days, next_review_at,
                   correct_count, wrong_count, in_wrongbook, wrong_reason
            FROM {prog_table}
            WHERE user_id = ? AND status != 'new'
            """,
            (user["id"],),
        ).fetchall()

        logs = conn.execute(
            "SELECT * FROM study_logs WHERE user_id = ? ORDER BY study_date DESC LIMIT 30",
            (user["id"],),
        ).fetchall()

        # Resolve display summaries & POS for referenced lexemes
        all_lowers = list(
            dict.fromkeys(
                [r["word_lower"] for r in events] + [r["word_lower"] for r in prog_rows]
            )
        )
        word_info_map: dict[str, dict[str, Any]] = {}
        if all_lowers:
            for i in range(0, len(all_lowers), 400):
                chunk = all_lowers[i : i + 400]
                ph = ",".join("?" * len(chunk))
                wrows = conn.execute(
                    f"""
                    SELECT w.id, w.word, w.word_lower, w.summary, w.meanings_json,
                           CASE WHEN w.book_id = ? THEN 0 ELSE 1 END AS pref_active
                    FROM words w
                    WHERE w.word_lower IN ({ph})
                    ORDER BY pref_active ASC, w.id ASC
                    """,
                    (user["active_book_id"], *chunk),
                ).fetchall()
                for wr in wrows:
                    wl = wr["word_lower"]
                    if wl in word_info_map:
                        continue
                    pos_raw = ""
                    try:
                        m = json.loads(wr["meanings_json"] or "[]")
                        if isinstance(m, list) and m and isinstance(m[0], dict):
                            pos_raw = str(m[0].get("pos") or "")
                    except Exception:
                        pass
                    if not pos_raw:
                        mm = re.match(r"^\s*([a-z]+\.)", (wr["summary"] or "").lower())
                        if mm:
                            pos_raw = mm.group(1)
                    word_info_map[wl] = {
                        "word_id": wr["id"],
                        "word": wr["word"],
                        "summary": wr["summary"],
                        "pos": pos_raw,
                    }

    # 1. Mode breakdown + Recognize-vs-Spell Gap + Listen-vs-Write Gap
    mode_stats: dict[str, dict[str, Any]] = {
        "recognize": {"mode": "recognize", "label": "智能认词", "total": 0, "correct": 0, "wrong": 0, "duration_sum": 0, "duration_cnt": 0},
        "dictation": {"mode": "dictation", "label": "智能听写", "total": 0, "correct": 0, "wrong": 0, "duration_sum": 0, "duration_cnt": 0},
        "spelling": {"mode": "spelling", "label": "智能默写", "total": 0, "correct": 0, "wrong": 0, "duration_sum": 0, "duration_cnt": 0},
    }
    per_word_mode: dict[str, dict[str, dict[str, int]]] = defaultdict(
        lambda: {
            "recognize": {"ok": 0, "fail": 0},
            "dictation": {"ok": 0, "fail": 0},
            "spelling": {"ok": 0, "fail": 0},
        }
    )

    tag_counts: dict[str, int] = defaultdict(int)
    tag_examples: dict[str, list[dict[str, str]]] = defaultdict(list)

    pos_agg: dict[str, dict[str, int]] = defaultdict(lambda: {"total": 0, "wrong": 0})
    len_agg: dict[str, dict[str, int]] = defaultdict(lambda: {"total": 0, "wrong": 0})

    for ev in events:
        sub = ev["sub_mode"] or (
            "dictation" if "dictation" in ev["mode"] else ("spelling" if "spelling" in ev["mode"] else "recognize")
        )
        if sub not in mode_stats:
            sub = "recognize"
        is_ok = ev["outcome"] in ("correct", "mastered")
        ms = mode_stats[sub]
        ms["total"] += 1
        if is_ok:
            ms["correct"] += 1
            per_word_mode[ev["word_lower"]][sub]["ok"] += 1
        else:
            ms["wrong"] += 1
            per_word_mode[ev["word_lower"]][sub]["fail"] += 1
        dur = int(ev["duration_ms"] or 0)
        if 100 <= dur <= 120_000:
            ms["duration_sum"] += dur
            ms["duration_cnt"] += 1

        # POS & length buckets from real answer_events
        wmeta = word_info_map.get(ev["word_lower"], {})
        pb = _normalize_pos_bucket(ev["pos"] or wmeta.get("pos", ""), wmeta.get("word", ev["word_lower"]))
        pos_agg[pb]["total"] += 1
        if not is_ok:
            pos_agg[pb]["wrong"] += 1

        lb_key, _ = _length_bucket(wmeta.get("word", ev["word_lower"]), int(ev["word_len"] or 0))
        len_agg[lb_key]["total"] += 1
        if not is_ok:
            len_agg[lb_key]["wrong"] += 1

        # LCS spelling error tags
        if not is_ok and ev["error_tags_json"]:
            try:
                tags = json.loads(ev["error_tags_json"])
            except Exception:
                tags = []
            for t in tags:
                if t in ERROR_TAG_META:
                    tag_counts[t] += 1
                    if ev["typed_input"] and len(tag_examples[t]) < 4:
                        ex = {"word": wmeta.get("word", ev["word_lower"]), "typed": ev["typed_input"]}
                        if ex not in tag_examples[t]:
                            tag_examples[t].append(ex)

    # Supplement POS & word-length error breakdown from historical progress when answer_events is still young (< 15)
    breakdown_source = "events"
    if len(events) < 15 and prog_rows:
        breakdown_source = "progress_hybrid" if events else "progress"
        for pr in prog_rows:
            wl = pr["word_lower"]
            tot = int(pr["correct_count"] or 0) + int(pr["wrong_count"] or 0)
            wr = int(pr["wrong_count"] or 0)
            if tot <= 0:
                continue
            wmeta = word_info_map.get(wl, {})
            pb = _normalize_pos_bucket(wmeta.get("pos", ""), wmeta.get("word", wl))
            pos_agg[pb]["total"] += tot
            pos_agg[pb]["wrong"] += wr
            lb_key, _ = _length_bucket(wmeta.get("word", wl), 0)
            len_agg[lb_key]["total"] += tot
            len_agg[lb_key]["wrong"] += wr

    # Also infer historical spelling/dictation gap words from wrong_reason when events are sparse
    recognize_ok_words: set[str] = set()
    recognize_spell_gap: list[dict[str, Any]] = []
    listen_write_gap: list[dict[str, Any]] = []
    seen_rs: set[str] = set()
    seen_lw: set[str] = set()

    for wl, mrec in per_word_mode.items():
        wmeta = word_info_map.get(wl, {})
        rec_ok = mrec["recognize"]["ok"] > 0
        dict_ok = mrec["dictation"]["ok"] > 0
        dict_fail = mrec["dictation"]["fail"] > 0
        spell_fail = mrec["spelling"]["fail"] > 0
        if rec_ok:
            recognize_ok_words.add(wl)
        if rec_ok and (spell_fail or dict_fail):
            seen_rs.add(wl)
            recognize_spell_gap.append(
                {
                    "word_id": wmeta.get("word_id"),
                    "word": wmeta.get("word", wl),
                    "word_lower": wl,
                    "summary": wmeta.get("summary", ""),
                    "recognize_ok": mrec["recognize"]["ok"],
                    "spell_fail": mrec["spelling"]["fail"] + mrec["dictation"]["fail"],
                }
            )
        if (dict_ok or rec_ok) and spell_fail:
            seen_lw.add(wl)
            listen_write_gap.append(
                {
                    "word_id": wmeta.get("word_id"),
                    "word": wmeta.get("word", wl),
                    "word_lower": wl,
                    "summary": wmeta.get("summary", ""),
                    "dictation_ok": mrec["dictation"]["ok"],
                    "spelling_fail": mrec["spelling"]["fail"],
                    "reason": "听/认通过但默写失误",
                }
            )
        elif dict_fail and rec_ok and wl not in seen_lw:
            seen_lw.add(wl)
            listen_write_gap.append(
                {
                    "word_id": wmeta.get("word_id"),
                    "word": wmeta.get("word", wl),
                    "word_lower": wl,
                    "summary": wmeta.get("summary", ""),
                    "dictation_ok": 0,
                    "spelling_fail": mrec["dictation"]["fail"],
                    "reason": "能看懂词形但听写拼不出",
                }
            )

    # Supplement from historical wrong_reason if user has progress from before v6.0
    for pr in prog_rows:
        wl = pr["word_lower"]
        wr_reason = (pr["wrong_reason"] or "").lower()
        wmeta = word_info_map.get(wl, {})
        if pr["correct_count"] > 0 and pr["wrong_count"] > 0:
            if ("spelling" in wr_reason or "dictation" in wr_reason) and wl not in seen_rs:
                seen_rs.add(wl)
                recognize_spell_gap.append(
                    {
                        "word_id": wmeta.get("word_id"),
                        "word": wmeta.get("word", wl),
                        "word_lower": wl,
                        "summary": wmeta.get("summary", ""),
                        "recognize_ok": pr["correct_count"],
                        "spell_fail": pr["wrong_count"],
                    }
                )
            if "spelling" in wr_reason and wl not in seen_lw:
                seen_lw.add(wl)
                listen_write_gap.append(
                    {
                        "word_id": wmeta.get("word_id"),
                        "word": wmeta.get("word", wl),
                        "word_lower": wl,
                        "summary": wmeta.get("summary", ""),
                        "dictation_ok": pr["correct_count"],
                        "spelling_fail": pr["wrong_count"],
                        "reason": "历史默写薄弱词",
                    }
                )

    mode_list = []
    for key in ("recognize", "dictation", "spelling"):
        ms = mode_stats[key]
        acc = round((ms["correct"] * 100.0) / ms["total"], 1) if ms["total"] > 0 else None
        avg_sec = round((ms["duration_sum"] / ms["duration_cnt"]) / 1000.0, 1) if ms["duration_cnt"] > 0 else None
        mode_list.append(
            {
                "mode": key,
                "label": ms["label"],
                "total": ms["total"],
                "correct": ms["correct"],
                "wrong": ms["wrong"],
                "accuracy": acc,
                "avg_seconds": avg_sec,
            }
        )

    rec_acc = mode_list[0]["accuracy"]
    dict_acc = mode_list[1]["accuracy"]
    spell_acc = mode_list[2]["accuracy"]
    write_tot = mode_stats["dictation"]["total"] + mode_stats["spelling"]["total"]
    write_ok = mode_stats["dictation"]["correct"] + mode_stats["spelling"]["correct"]
    write_acc = round((write_ok * 100.0) / write_tot, 1) if write_tot > 0 else None
    denom_gap = max(len(recognize_ok_words), len(recognize_spell_gap))
    recognize_spell_gap_ratio = (
        round((len(recognize_spell_gap) * 100.0) / denom_gap, 1) if denom_gap > 0 else 0.0
    )

    # 2. POS & Length Error Rates
    pos_order = ["n.", "v.", "adj.", "adv.", "prep.", "phrase", "other"]
    pos_error_rates = []
    for k in pos_order:
        agg = pos_agg.get(k)
        if not agg or agg["total"] == 0:
            continue
        pos_error_rates.append(
            {
                "pos": k,
                "label": POS_LABELS[k],
                "total": agg["total"],
                "wrong": agg["wrong"],
                "error_rate": round((agg["wrong"] * 100.0) / agg["total"], 1),
            }
        )

    len_order = [
        ("1-4", "1–4 字母"),
        ("5-6", "5–6 字母"),
        ("7-8", "7–8 字母"),
        ("9-10", "9–10 字母"),
        ("11+", "11+ 长难词"),
        ("phrase", "短语词组"),
    ]
    length_error_rates = []
    for key, label in len_order:
        agg = len_agg.get(key)
        if not agg or agg["total"] == 0:
            continue
        length_error_rates.append(
            {
                "bucket": key,
                "label": label,
                "total": agg["total"],
                "wrong": agg["wrong"],
                "error_rate": round((agg["wrong"] * 100.0) / agg["total"], 1),
            }
        )

    # 3. Spelling Error Patterns (LCS)
    total_tag_hits = sum(tag_counts.values())
    spelling_patterns = []
    for tag, cnt in sorted(tag_counts.items(), key=lambda kv: -kv[1]):
        label, tip = ERROR_TAG_META[tag]
        spelling_patterns.append(
            {
                "tag": tag,
                "label": label,
                "tip": tip,
                "count": cnt,
                "share_pct": round((cnt * 100.0) / total_tag_hits, 1) if total_tag_hits > 0 else 0.0,
                "examples": tag_examples.get(tag, []),
            }
        )

    # 4. Daily Study Time vs Actual Memory Gain Efficiency
    daily_efficiency = []
    eff_ratios: list[float] = []
    best_day: dict[str, Any] | None = None
    for row in reversed(logs[:14]):
        sec = int(row["study_seconds"] or 0)
        tot_ans = int(row["total_answers"] or 0)
        ok_ans = int(row["correct_answers"] or 0)
        words_proc = int(row["new_words"] or 0) + int(row["reviewed_words"] or 0)
        # Estimate minutes gracefully when study_seconds hasn't been logged via step completion yet
        eff_minutes = round(sec / 60.0, 1) if sec >= 30 else round(max(1.0, tot_ans * 0.18), 1)
        acc = round((ok_ans * 100.0) / tot_ans, 1) if tot_ans > 0 else 100.0
        retention_gain = round(words_proc * (acc / 100.0), 1)
        rate_10m = round((retention_gain / max(eff_minutes, 1.0)) * 10.0, 1)
        item = {
            "study_date": row["study_date"],
            "minutes": eff_minutes,
            "is_estimated_time": sec < 30,
            "words_processed": words_proc,
            "accuracy": acc,
            "retention_gain": retention_gain,
            "words_per_10min": rate_10m,
        }
        daily_efficiency.append(item)
        if words_proc > 0:
            eff_ratios.append(rate_10m)
            if best_day is None or item["retention_gain"] > best_day["retention_gain"]:
                best_day = item

    avg_eff_10m = round(sum(eff_ratios) / len(eff_ratios), 1) if eff_ratios else 0.0

    # 5. 7 / 30 / 90 Day Ebbinghaus Workload Forecast (direct scheduled + projected cascade echoes)
    now = datetime.utcnow().replace(microsecond=0)
    today_start = now.replace(hour=0, minute=0, second=0)

    direct_day = [0] * 90
    echo_day = [0] * 90
    wrong_day = [0] * 90

    for pr in prog_rows:
        if pr["status"] not in ("learning", "review"):
            continue
        due_dt = _parse_iso_dt(pr["next_review_at"])
        if due_dt is None:
            continue
        offset = max(0, (due_dt - today_start).days)
        stage = int(pr["stage"] or 0)
        is_wrong = bool(pr["in_wrongbook"]) or int(pr["wrong_count"] or 0) > 0
        curve = STANDARD_CURVE if is_wrong else FAMILIAR_CURVE

        if offset < 90:
            direct_day[offset] += 1
            if pr["in_wrongbook"]:
                wrong_day[offset] += 1

        # Simulate subsequent on-time Ebbinghaus review echoes up to day 89
        cur_day = offset
        cur_stage = stage
        while cur_stage < 6:
            cur_stage += 1
            step_days = max(1, int(round(curve[cur_stage])))
            cur_day += step_days
            if cur_day >= 90:
                break
            echo_day[cur_day] += 1

    d7 = []
    for i in range(7):
        dt = today_start + timedelta(days=i)
        d7.append(
            {
                "day": dt.strftime("%m-%d"),
                "label": "今天" if i == 0 else f"+{i}天",
                "direct": direct_day[i],
                "projected": echo_day[i],
                "total": direct_day[i] + echo_day[i],
                "wrong": wrong_day[i],
            }
        )

    d30 = []
    cum = 0
    for i in range(30):
        dt = today_start + timedelta(days=i)
        tot = direct_day[i] + echo_day[i]
        cum += tot
        d30.append(
            {
                "day": dt.strftime("%m-%d"),
                "label": "今天" if i == 0 else dt.strftime("%m/%d"),
                "direct": direct_day[i],
                "projected": echo_day[i],
                "total": tot,
                "cumulative": cum,
            }
        )

    d90 = []
    for w in range(13):
        start_idx = w * 7
        end_idx = min(90, start_idx + 7)
        if start_idx >= 90:
            break
        s_dt = today_start + timedelta(days=start_idx)
        e_dt = today_start + timedelta(days=end_idx - 1)
        dir_sum = sum(direct_day[start_idx:end_idx])
        echo_sum = sum(echo_day[start_idx:end_idx])
        d90.append(
            {
                "week_label": f"W{w + 1}",
                "range_label": f"{s_dt.strftime('%m/%d')}–{e_dt.strftime('%m/%d')}",
                "direct": dir_sum,
                "projected": echo_sum,
                "total": dir_sum + echo_sum,
            }
        )

    peak_7 = max(d7, key=lambda x: x["total"]) if d7 else {"day": "-", "total": 0}
    peak_30 = max(d30, key=lambda x: x["total"]) if d30 else {"day": "-", "total": 0}
    total_7d = sum(x["total"] for x in d7)
    total_30d = sum(x["total"] for x in d30)
    total_90d = sum(x["total"] for x in d90)
    avg_daily_7d = total_7d / 7.0
    daily_goal = int(user.get("daily_goal") or 20)
    recommended_daily_new = max(5, min(daily_goal, int(round(daily_goal - max(0.0, avg_daily_7d - daily_goal * 0.6) * 0.4))))

    # 6. Deterministic Actionable Insights
    insights: list[dict[str, str]] = []
    if rec_acc is not None and write_acc is not None and (rec_acc - write_acc) >= 12:
        insights.append(
            {
                "level": "warn",
                "title": "「认得出但拼不准」产出断层偏明显",
                "detail": f"认词正确率 {rec_acc}%，而听写/默写综合正确率为 {write_acc}%（落差 {round(rec_acc - write_acc, 1)}%）。建议优先演练下方高危产出断层词，并配合 0.75× 慢速听写。",
                "metric": f"-{round(rec_acc - write_acc, 1)}%",
            }
        )
    if spelling_patterns:
        top_p = spelling_patterns[0]
        insights.append(
            {
                "level": "warn",
                "title": f"最高频错拼模式：{top_p['label']}",
                "detail": f"占已采集拼写失误的 {top_p['share_pct']}%（{top_p['count']} 次）。{top_p['tip']}。",
                "metric": f"{top_p['share_pct']}%",
            }
        )
    worst_len = max([x for x in length_error_rates if x["total"] >= 3], key=lambda x: x["error_rate"], default=None)
    if worst_len and worst_len["error_rate"] >= 20:
        insights.append(
            {
                "level": "tip",
                "title": f"词长薄弱带集中在「{worst_len['label']}」",
                "detail": f"该区间共作答 {worst_len['total']} 次，错误率 {worst_len['error_rate']}%。建议打开词汇知识图谱，优先通过词根词缀拆分长词。",
                "metric": f"{worst_len['error_rate']}%",
            }
        )
    worst_pos = max([x for x in pos_error_rates if x["total"] >= 3], key=lambda x: x["error_rate"], default=None)
    if worst_pos and worst_pos["error_rate"] >= 20:
        insights.append(
            {
                "level": "tip",
                "title": f"词性易错点偏重「{worst_pos['label']}」",
                "detail": f"{worst_pos['label']} 错误率为 {worst_pos['error_rate']}%（{worst_pos['wrong']}/{worst_pos['total']}），建议结合双语例句和固定搭配在语境中巩固。",
                "metric": f"{worst_pos['error_rate']}%",
            }
        )
    if total_7d > 0:
        insights.append(
            {
                "level": "good" if peak_7["total"] <= daily_goal * 1.5 else "tip",
                "title": f"未来 7 日复习峰值在 {peak_7['day']}（约 {peak_7['total']} 词）",
                "detail": f"未来 7 天累计复习量 {total_7d} 词，30 天预计 {total_30d} 词。建议每日新词配额控制在 {recommended_daily_new} 词以保持平稳记忆曲线。",
                "metric": f"{total_7d} 词/7d",
            }
        )
    if not insights:
        insights.append(
            {
                "level": "good",
                "title": "遥测采集已就绪 · 正在积累专属诊断画像",
                "detail": "继续完成 1 轮智能认词、听写与默写后，系统将自动识别你的认拼落差、高频错拼模式（如元音混淆/双写遗漏）与词性薄弱点。",
                "metric": "READY",
            }
        )

    return {
        "data_source": {
            "event_count": len(events),
            "progress_count": len(prog_rows),
            "breakdown_source": breakdown_source,
            "has_rich_telemetry": len(events) >= 10,
        },
        "mode_breakdown": mode_list,
        "recognize_vs_spell_gap": {
            "recognize_accuracy": rec_acc,
            "write_accuracy": write_acc,
            "gap_pct": round(rec_acc - write_acc, 1) if (rec_acc is not None and write_acc is not None) else None,
            "gap_ratio_pct": recognize_spell_gap_ratio,
            "gap_word_count": len(recognize_spell_gap),
            "words": sorted(recognize_spell_gap, key=lambda x: -x["spell_fail"])[:16],
        },
        "listen_vs_write_gap": {
            "dictation_accuracy": dict_acc,
            "spelling_accuracy": spell_acc,
            "gap_word_count": len(listen_write_gap),
            "words": sorted(listen_write_gap, key=lambda x: -x["spelling_fail"])[:16],
        },
        "pos_error_rates": pos_error_rates,
        "length_error_rates": length_error_rates,
        "spelling_error_patterns": spelling_patterns,
        "daily_efficiency": {
            "days": daily_efficiency,
            "avg_words_per_10min": avg_eff_10m,
            "best_day": best_day,
        },
        "workload_forecast": {
            "d7": d7,
            "d30": d30,
            "d90": d90,
            "summary": {
                "total_7d": total_7d,
                "total_30d": total_30d,
                "total_90d": total_90d,
                "peak_7d_day": peak_7["day"],
                "peak_7d_count": peak_7["total"],
                "peak_30d_day": peak_30["day"],
                "peak_30d_count": peak_30["total"],
                "recommended_daily_new": recommended_daily_new,
            },
        },
        "insights": insights,
    }
