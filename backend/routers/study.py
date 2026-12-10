"""Daily Plan, Study Sessions, Dual-Track SRS Answer Submission & Behavior Telemetry Router."""

from __future__ import annotations

import json
import random
import sqlite3
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel

from ..database import db_session, local_today_str, utc_now_iso
from ..deps import (
    STEP_DEFS,
    ensure_today_log,
    is_lexeme_shared,
    require_user,
    resolve_word_rows_for_lexemes,
    serialize_word_row,
    serialize_words_with_progress,
    touch_user_streak,
)
from ..ebbinghaus import STAGE_LABELS, compute_next_schedule

router = APIRouter(tags=["study"])


class AnswerReq(BaseModel):
    word_id: int
    outcome: str  # correct | wrong | timeout | peek | mastered
    mode: str = "recognize_learn"
    reason: str = ""
    # Optional v6 telemetry fields (backwards compatible)
    sub_mode: str = ""
    typed_input: str = ""
    error_tags: list[str] = []
    duration_ms: int = 0


class CompleteStepReq(BaseModel):
    book_id: str
    unit_name: str
    step_type: str
    score: int = 100
    duration_seconds: int = 0


class HeartbeatReq(BaseModel):
    seconds: int = 30


def _extract_primary_pos(meanings_json: str | None) -> str:
    try:
        arr = json.loads(meanings_json or "[]")
        if isinstance(arr, list) and arr and isinstance(arr[0], dict):
            return str(arr[0].get("pos") or "")[:16]
    except Exception:
        pass
    return ""


@router.get("/api/plan/today")
def get_today_plan(
    book_id: str | None = None,
    unit_name: str | None = None,
    user: dict[str, Any] = Depends(require_user),
) -> dict[str, Any]:
    with db_session() as conn:
        eff_book_id = book_id or user["active_book_id"]
        book = conn.execute("SELECT * FROM wordbooks WHERE id = ?", (eff_book_id,)).fetchone()
        if not book:
            book = conn.execute("SELECT * FROM wordbooks WHERE is_enabled = 1 ORDER BY is_builtin DESC LIMIT 1").fetchone()
        if not book:
            return {"book": None, "unit": None, "steps": [], "today": {}, "due_review_count": 0, "wrongbook_count": 0}

        eff_book_id = book["id"]
        unit_rows = conn.execute(
            """
            SELECT unit_name, COUNT(*) AS word_count, MIN(order_index) AS min_ord
            FROM words WHERE book_id = ? GROUP BY unit_name ORDER BY min_ord ASC
            """,
            (eff_book_id,),
        ).fetchall()

        step_rows = conn.execute(
            "SELECT unit_name, step_type, status, best_score, attempts, completed_at FROM unit_step_progress WHERE user_id = ? AND book_id = ?",
            (user["id"], eff_book_id),
        ).fetchall()
        step_lookup: dict[tuple[str, str], dict[str, Any]] = {
            (r["unit_name"], r["step_type"]): dict(r) for r in step_rows
        }

        chosen_unit = None
        if unit_name:
            for ur in unit_rows:
                if ur["unit_name"] == unit_name:
                    chosen_unit = ur
                    break
        if chosen_unit is None and unit_rows:
            for ur in unit_rows:
                passed = sum(
                    1
                    for sd in STEP_DEFS
                    if step_lookup.get((ur["unit_name"], sd["type"]), {}).get("status") == "passed"
                )
                if passed < len(STEP_DEFS):
                    chosen_unit = ur
                    break
            if chosen_unit is None:
                chosen_unit = unit_rows[0]

        steps = []
        completed_count = 0
        if chosen_unit:
            uname = chosen_unit["unit_name"]
            wcnt = chosen_unit["word_count"]
            for sd in STEP_DEFS:
                rec = step_lookup.get((uname, sd["type"]))
                st = rec["status"] if rec else "pending"
                if st == "passed":
                    completed_count += 1
                steps.append(
                    {
                        "step_type": sd["type"],
                        "title": sd["title"],
                        "subtitle": f"{sd['subtitle']} ({wcnt}个)" if not sd["is_test"] else sd["subtitle"],
                        "is_test": sd["is_test"],
                        "pass_score": sd["pass_score"],
                        "status": st,
                        "best_score": rec["best_score"] if rec else 0,
                        "attempts": rec["attempts"] if rec else 0,
                        "word_count": wcnt,
                    }
                )

        incomplete_units = 0
        for ur in unit_rows:
            p = sum(1 for sd in STEP_DEFS if step_lookup.get((ur["unit_name"], sd["type"]), {}).get("status") == "passed")
            if p < len(STEP_DEFS):
                incomplete_units += 1

        today_str = local_today_str()
        tlog = conn.execute(
            "SELECT * FROM study_logs WHERE user_id = ? AND study_date = ?",
            (user["id"], today_str),
        ).fetchone()

        now_iso = utc_now_iso()
        shared = is_lexeme_shared(user)
        if shared:
            due_review_count = conn.execute(
                """
                SELECT COUNT(*) FROM user_lexeme_progress
                WHERE user_id = ? AND status IN ('learning', 'review') AND next_review_at <= ?
                """,
                (user["id"], now_iso),
            ).fetchone()[0]
            wrongbook_count = conn.execute(
                "SELECT COUNT(*) FROM user_lexeme_progress WHERE user_id = ? AND in_wrongbook = 1",
                (user["id"],),
            ).fetchone()[0]
            total_learned = conn.execute(
                "SELECT COUNT(*) FROM user_lexeme_progress WHERE user_id = ? AND status != 'new'",
                (user["id"],),
            ).fetchone()[0]
        else:
            due_review_count = conn.execute(
                """
                SELECT COUNT(*) FROM user_word_progress
                WHERE user_id = ? AND status IN ('learning', 'review') AND next_review_at <= ?
                """,
                (user["id"], now_iso),
            ).fetchone()[0]

            wrongbook_count = conn.execute(
                "SELECT COUNT(*) FROM user_word_progress WHERE user_id = ? AND in_wrongbook = 1",
                (user["id"],),
            ).fetchone()[0]

            total_learned = conn.execute(
                "SELECT COUNT(*) FROM user_word_progress WHERE user_id = ? AND status != 'new'",
                (user["id"],),
            ).fetchone()[0]

    return {
        "date": today_str,
        "book": dict(book),
        "unit": {"unit_name": chosen_unit["unit_name"], "word_count": chosen_unit["word_count"]} if chosen_unit else None,
        "steps": steps,
        "completed_steps": completed_count,
        "total_steps": len(STEP_DEFS),
        "remaining_units": incomplete_units,
        "due_review_count": due_review_count,
        "wrongbook_count": wrongbook_count,
        "total_learned": total_learned,
        "today": dict(tlog)
        if tlog
        else {
            "new_words": 0,
            "reviewed_words": 0,
            "wrong_words": 0,
            "correct_answers": 0,
            "total_answers": 0,
            "study_seconds": 0,
            "coins_earned": 0,
        },
    }


def _attach_distractors(conn: sqlite3.Connection, words: list[dict[str, Any]], book_id: str | None) -> list[dict[str, Any]]:
    if not words:
        return words
    pool_rows = []
    if book_id:
        pool_rows = list(
            conn.execute(
                "SELECT id, word, summary FROM words WHERE book_id = ? ORDER BY RANDOM() LIMIT 240",
                (book_id,),
            ).fetchall()
        )
    if len(pool_rows) < 12:
        global_rows = conn.execute("SELECT id, word, summary FROM words ORDER BY RANDOM() LIMIT 120").fetchall()
        pool_rows.extend(global_rows)

    pool = [dict(r) for r in pool_rows]
    for w in words:
        cands = [p for p in pool if p["id"] != w["id"] and p["summary"] != w["summary"]]
        pos_prefix = w["summary"].split(".")[0] + "." if "." in w["summary"][:6] else ""
        same_pos = [p for p in cands if pos_prefix and p["summary"].startswith(pos_prefix)]
        chosen: list[dict[str, Any]] = []
        if len(same_pos) >= 3:
            chosen = random.sample(same_pos, 3)
        else:
            chosen = list(same_pos)
            rem = [p for p in cands if p not in chosen]
            if rem:
                chosen.extend(random.sample(rem, min(3 - len(chosen), len(rem))))
        options = [{"text": w["summary"], "is_correct": True, "word": w["word"]}] + [
            {"text": c["summary"], "is_correct": False, "word": c["word"]} for c in chosen
        ]
        random.shuffle(options)
        w["options"] = options
    return words


@router.get("/api/study/session")
def get_study_session(
    mode: str = Query(default="recognize_learn"),
    book_id: str | None = Query(default=None),
    unit_name: str | None = Query(default=None),
    limit: int = Query(default=30, ge=1, le=100),
    skip_mastered: bool = Query(default=False),
    user: dict[str, Any] = Depends(require_user),
) -> dict[str, Any]:
    shared = is_lexeme_shared(user)
    with db_session() as conn:
        now_iso = utc_now_iso()
        words_out: list[dict[str, Any]] = []
        eff_book = book_id or user["active_book_id"]

        if mode == "ebbinghaus_review":
            if shared:
                lp_rows = conn.execute(
                    """
                    SELECT * FROM user_lexeme_progress
                    WHERE user_id = ? AND status IN ('learning', 'review') AND next_review_at <= ?
                    ORDER BY in_wrongbook DESC, stage ASC, next_review_at ASC
                    LIMIT ?
                    """,
                    (user["id"], now_iso, limit),
                ).fetchall()
                if lp_rows:
                    resolved = resolve_word_rows_for_lexemes(
                        conn, user["id"], [p["word_lower"] for p in lp_rows], preferred_book_id=eff_book
                    )
                    for lp in lp_rows:
                        wr = resolved.get(lp["word_lower"])
                        if wr is not None:
                            words_out.append(serialize_word_row(wr, lp, shared_from_other_book=False))
            else:
                p_rows = conn.execute(
                    """
                    SELECT * FROM user_word_progress
                    WHERE user_id = ? AND status IN ('learning', 'review') AND next_review_at <= ?
                    ORDER BY in_wrongbook DESC, stage ASC, next_review_at ASC
                    LIMIT ?
                    """,
                    (user["id"], now_iso, limit),
                ).fetchall()
                if p_rows:
                    wids = [p["word_id"] for p in p_rows]
                    prog_map = {p["word_id"]: p for p in p_rows}
                    ph = ",".join("?" * len(wids))
                    w_rows = conn.execute(f"SELECT * FROM words WHERE id IN ({ph})", wids).fetchall()
                    w_by_id = {r["id"]: r for r in w_rows}
                    words_out = [serialize_word_row(w_by_id[wid], prog_map.get(wid)) for wid in wids if wid in w_by_id]
        elif mode == "wrongbook_drill":
            if shared:
                if book_id and book_id != "ALL":
                    lp_rows = conn.execute(
                        """
                        SELECT lp.* FROM user_lexeme_progress lp
                        WHERE lp.user_id = ? AND lp.in_wrongbook = 1
                          AND EXISTS (SELECT 1 FROM words w WHERE w.book_id = ? AND w.word_lower = lp.word_lower)
                        ORDER BY lp.wrong_count DESC, lp.last_wrong_at DESC
                        LIMIT ?
                        """,
                        (user["id"], book_id, limit),
                    ).fetchall()
                else:
                    lp_rows = conn.execute(
                        """
                        SELECT * FROM user_lexeme_progress
                        WHERE user_id = ? AND in_wrongbook = 1
                        ORDER BY wrong_count DESC, last_wrong_at DESC
                        LIMIT ?
                        """,
                        (user["id"], limit),
                    ).fetchall()
                if lp_rows:
                    pref_b = book_id if (book_id and book_id != "ALL") else eff_book
                    resolved = resolve_word_rows_for_lexemes(
                        conn, user["id"], [p["word_lower"] for p in lp_rows], preferred_book_id=pref_b
                    )
                    for lp in lp_rows:
                        wr = resolved.get(lp["word_lower"])
                        if wr is not None:
                            words_out.append(serialize_word_row(wr, lp, shared_from_other_book=False))
            else:
                params: list[Any] = [user["id"]]
                b_clause = ""
                if book_id and book_id != "ALL":
                    b_clause = "AND book_id = ?"
                    params.append(book_id)
                p_rows = conn.execute(
                    f"""
                    SELECT * FROM user_word_progress
                    WHERE user_id = ? AND in_wrongbook = 1 {b_clause}
                    ORDER BY wrong_count DESC, last_wrong_at DESC
                    LIMIT ?
                    """,
                    (*params, limit),
                ).fetchall()
                if p_rows:
                    wids = [p["word_id"] for p in p_rows]
                    prog_map = {p["word_id"]: p for p in p_rows}
                    ph = ",".join("?" * len(wids))
                    w_rows = conn.execute(f"SELECT * FROM words WHERE id IN ({ph})", wids).fetchall()
                    w_by_id = {r["id"]: r for r in w_rows}
                    words_out = [serialize_word_row(w_by_id[wid], prog_map.get(wid)) for wid in wids if wid in w_by_id]
        else:
            if not unit_name:
                first_u = conn.execute(
                    "SELECT unit_name FROM words WHERE book_id = ? ORDER BY order_index ASC LIMIT 1",
                    (eff_book,),
                ).fetchone()
                unit_name = first_u["unit_name"] if first_u else ""
            rows = list(
                conn.execute(
                    "SELECT * FROM words WHERE book_id = ? AND unit_name = ? ORDER BY order_index ASC",
                    (eff_book, unit_name),
                ).fetchall()
            )
            if mode.endswith("_test"):
                random.shuffle(rows)
            words_out = serialize_words_with_progress(conn, user["id"], rows, shared)
            if skip_mastered and not mode.endswith("_test"):
                filtered = [w for w in words_out if w["progress"]["status"] != "mastered"]
                if filtered:
                    words_out = filtered

        words_out = _attach_distractors(conn, words_out, eff_book if mode not in ("ebbinghaus_review", "wrongbook_drill") else None)

    return {
        "mode": mode,
        "book_id": eff_book,
        "unit_name": unit_name,
        "total": len(words_out),
        "words": words_out,
    }


@router.post("/api/study/answer")
def submit_answer(req: AnswerReq, user: dict[str, Any] = Depends(require_user)) -> dict[str, Any]:
    if req.outcome not in ("correct", "wrong", "timeout", "peek", "mastered"):
        raise HTTPException(status_code=400, detail="无效的答题结果类型")

    with db_session() as conn:
        word_row = conn.execute("SELECT * FROM words WHERE id = ?", (req.word_id,)).fetchone()
        if not word_row:
            raise HTTPException(status_code=404, detail="单词不存在")

        cur_row = conn.execute(
            "SELECT * FROM user_word_progress WHERE user_id = ? AND word_id = ?",
            (user["id"], req.word_id),
        ).fetchone()
        lex_row = conn.execute(
            "SELECT * FROM user_lexeme_progress WHERE user_id = ? AND word_lower = ?",
            (user["id"], word_row["word_lower"]),
        ).fetchone()

        shared = is_lexeme_shared(user)
        # When cross-book sharing is active, compute schedule from the Global Lexeme state
        base_dict = (
            (dict(lex_row) if lex_row else (dict(cur_row) if cur_row else None))
            if shared
            else (dict(cur_row) if cur_row else None)
        )
        res = compute_next_schedule(base_dict, req.word_id, req.outcome, reason=req.reason or req.mode)
        lex_res = res if shared else compute_next_schedule(dict(lex_row) if lex_row else None, req.word_id, req.outcome, reason=req.reason or req.mode)

        conn.execute(
            """
            INSERT INTO user_word_progress (
                user_id, word_id, book_id, word_lower, status, stage, ease_factor,
                interval_days, next_review_at, last_reviewed_at, correct_count, wrong_count,
                consecutive_correct, in_wrongbook, last_wrong_at, wrong_reason
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(user_id, word_id) DO UPDATE SET
                status = excluded.status,
                stage = excluded.stage,
                ease_factor = excluded.ease_factor,
                interval_days = excluded.interval_days,
                next_review_at = excluded.next_review_at,
                last_reviewed_at = excluded.last_reviewed_at,
                correct_count = excluded.correct_count,
                wrong_count = excluded.wrong_count,
                consecutive_correct = excluded.consecutive_correct,
                in_wrongbook = excluded.in_wrongbook,
                last_wrong_at = excluded.last_wrong_at,
                wrong_reason = excluded.wrong_reason
            """,
            (
                user["id"],
                word_row["id"],
                word_row["book_id"],
                word_row["word_lower"],
                res["status"],
                res["stage"],
                res["ease_factor"],
                res["interval_days"],
                res["next_review_at"],
                res["last_reviewed_at"],
                res["correct_count"],
                res["wrong_count"],
                res["consecutive_correct"],
                res["in_wrongbook"],
                res["last_wrong_at"],
                res["wrong_reason"],
            ),
        )

        # v6 Foundation 1: Keep Global Cross-Book Lexeme memory state synced in real time
        conn.execute(
            """
            INSERT INTO user_lexeme_progress (
                user_id, word_lower, status, stage, ease_factor, interval_days,
                next_review_at, last_reviewed_at, correct_count, wrong_count,
                consecutive_correct, in_wrongbook, last_wrong_at, wrong_reason
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(user_id, word_lower) DO UPDATE SET
                status = excluded.status,
                stage = excluded.stage,
                ease_factor = excluded.ease_factor,
                interval_days = excluded.interval_days,
                next_review_at = excluded.next_review_at,
                last_reviewed_at = excluded.last_reviewed_at,
                correct_count = excluded.correct_count,
                wrong_count = excluded.wrong_count,
                consecutive_correct = excluded.consecutive_correct,
                in_wrongbook = excluded.in_wrongbook,
                last_wrong_at = excluded.last_wrong_at,
                wrong_reason = excluded.wrong_reason
            """,
            (
                user["id"],
                word_row["word_lower"],
                lex_res["status"],
                lex_res["stage"],
                lex_res["ease_factor"],
                lex_res["interval_days"],
                lex_res["next_review_at"],
                lex_res["last_reviewed_at"],
                lex_res["correct_count"],
                lex_res["wrong_count"],
                lex_res["consecutive_correct"],
                lex_res["in_wrongbook"],
                lex_res["last_wrong_at"],
                lex_res["wrong_reason"],
            ),
        )

        # v6 Foundation 2: Record granular per-attempt telemetry into answer_events
        eff_sub_mode = req.sub_mode or (
            "dictation" if "dictation" in req.mode else ("spelling" if "spelling" in req.mode else "recognize")
        )
        conn.execute(
            """
            INSERT INTO answer_events (
                user_id, word_id, book_id, word_lower, mode, sub_mode, outcome,
                typed_input, error_tags_json, word_len, pos, duration_ms, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                user["id"],
                word_row["id"],
                word_row["book_id"],
                word_row["word_lower"],
                req.mode[:32],
                eff_sub_mode[:24],
                req.outcome,
                (req.typed_input or "")[:120],
                json.dumps([str(t)[:32] for t in (req.error_tags or [])[:8]], ensure_ascii=False),
                len(word_row["word"].replace(" ", "")),
                _extract_primary_pos(word_row["meanings_json"]),
                max(0, min(600_000, int(req.duration_ms or 0))),
                utc_now_iso(),
            ),
        )

        touch_user_streak(conn, user["id"])
        today = ensure_today_log(conn, user["id"])

        is_ok = req.outcome in ("correct", "mastered")
        coin_delta = 2 if is_ok else 0
        new_delta = 1 if res["is_new_word"] else 0
        rev_delta = 0 if res["is_new_word"] else 1
        wrong_delta = 0 if is_ok else 1

        conn.execute(
            """
            UPDATE study_logs
            SET new_words = new_words + ?,
                reviewed_words = reviewed_words + ?,
                wrong_words = wrong_words + ?,
                correct_answers = correct_answers + ?,
                total_answers = total_answers + 1,
                coins_earned = coins_earned + ?
            WHERE user_id = ? AND study_date = ?
            """,
            (new_delta, rev_delta, wrong_delta, 1 if is_ok else 0, coin_delta, user["id"], today),
        )
        if coin_delta:
            conn.execute("UPDATE users SET coins = coins + ? WHERE id = ?", (coin_delta, user["id"]))

        updated_user_coins = conn.execute("SELECT coins FROM users WHERE id = ?", (user["id"],)).fetchone()["coins"]

    return {
        "status": "ok",
        "coins": updated_user_coins,
        "coin_delta": coin_delta,
        "schedule": {
            "status": res["status"],
            "stage": res["stage"],
            "stage_label": STAGE_LABELS.get(res["stage"], "学习中"),
            "interval_days": res["interval_days"],
            "next_review_at": res["next_review_at"],
            "in_wrongbook": bool(res["in_wrongbook"]),
            "schedule_hint": res["schedule_hint"],
            "should_requeue_in_session": res["should_requeue_in_session"],
        },
    }


@router.post("/api/study/complete-step")
def complete_step(req: CompleteStepReq, user: dict[str, Any] = Depends(require_user)) -> dict[str, Any]:
    step_meta = next((s for s in STEP_DEFS if s["type"] == req.step_type), None)
    if not step_meta:
        raise HTTPException(status_code=400, detail="无效的学习步骤")
    passed = req.score >= step_meta["pass_score"]
    status = "passed" if passed else "in_progress"
    now = utc_now_iso()

    with db_session() as conn:
        existing = conn.execute(
            "SELECT * FROM unit_step_progress WHERE user_id = ? AND book_id = ? AND unit_name = ? AND step_type = ?",
            (user["id"], req.book_id, req.unit_name, req.step_type),
        ).fetchone()
        best = max(req.score, existing["best_score"] if existing else 0)
        final_status = "passed" if (passed or (existing and existing["status"] == "passed")) else status
        conn.execute(
            """
            INSERT INTO unit_step_progress (user_id, book_id, unit_name, step_type, status, best_score, attempts, completed_at)
            VALUES (?, ?, ?, ?, ?, ?, 1, ?)
            ON CONFLICT(user_id, book_id, unit_name, step_type) DO UPDATE SET
                status = ?,
                best_score = ?,
                attempts = unit_step_progress.attempts + 1,
                completed_at = COALESCE(excluded.completed_at, unit_step_progress.completed_at)
            """,
            (
                user["id"],
                req.book_id,
                req.unit_name,
                req.step_type,
                final_status,
                best,
                now if passed else None,
                final_status,
                best,
            ),
        )
        bonus = 15 if passed else 5
        conn.execute("UPDATE users SET coins = coins + ? WHERE id = ?", (bonus, user["id"]))
        today = ensure_today_log(conn, user["id"])
        conn.execute(
            "UPDATE study_logs SET study_seconds = study_seconds + ?, coins_earned = coins_earned + ? WHERE user_id = ? AND study_date = ?",
            (max(0, req.duration_seconds), bonus, user["id"], today),
        )
        coins = conn.execute("SELECT coins FROM users WHERE id = ?", (user["id"],)).fetchone()["coins"]

    return {"passed": passed, "best_score": best, "bonus_coins": bonus, "coins": coins}


@router.post("/api/study/heartbeat")
def study_heartbeat(req: HeartbeatReq, user: dict[str, Any] = Depends(require_user)) -> dict[str, str]:
    sec = max(1, min(300, req.seconds))
    with db_session() as conn:
        today = ensure_today_log(conn, user["id"])
        conn.execute(
            "UPDATE study_logs SET study_seconds = study_seconds + ? WHERE user_id = ? AND study_date = ?",
            (sec, user["id"], today),
        )
    return {"status": "ok"}
