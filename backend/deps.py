"""
Astra Vocabulary System - Shared Auth, Serialization & Study-Log Dependencies
Used across all FastAPI domain routers to avoid circular imports and duplicated helpers.
"""

from __future__ import annotations

import json
import sqlite3
from datetime import datetime, timedelta
from typing import Any

from fastapi import Header, HTTPException, Query

from .database import db_session, get_user_by_token, local_today_str
from .ebbinghaus import STAGE_LABELS

STEP_DEFS = [
    {"type": "recognize_learn", "title": "智能认词", "subtitle": "新课学习", "is_test": False, "pass_score": 0},
    {"type": "recognize_test", "title": "智能认词", "subtitle": "单元闯关 (90分)", "is_test": True, "pass_score": 90},
    {"type": "dictation_learn", "title": "智能听写", "subtitle": "新课学习", "is_test": False, "pass_score": 0},
    {"type": "dictation_test", "title": "智能听写", "subtitle": "单元闯关 (90分)", "is_test": True, "pass_score": 90},
    {"type": "spelling_learn", "title": "智能默写", "subtitle": "新课学习", "is_test": False, "pass_score": 0},
    {"type": "spelling_test", "title": "智能默写", "subtitle": "单元闯关 (90分)", "is_test": True, "pass_score": 90},
]


def extract_token(
    authorization: str | None = Header(default=None),
    x_astra_token: str | None = Header(default=None),
) -> str | None:
    if x_astra_token:
        return x_astra_token.strip()
    if authorization and authorization.lower().startswith("bearer "):
        return authorization[7:].strip()
    return None


def require_user(
    authorization: str | None = Header(default=None),
    x_astra_token: str | None = Header(default=None),
    token: str | None = Query(default=None),
) -> dict[str, Any]:
    resolved = extract_token(authorization, x_astra_token) or (token.strip() if token else None)
    with db_session() as conn:
        user = get_user_by_token(conn, resolved)
    if not user:
        raise HTTPException(status_code=401, detail="请先登录您的 Astra 账号")
    return user


def serialize_user(u: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": u["id"],
        "username": u["username"],
        "display_name": u["display_name"],
        "student_code": u.get("student_code") or f"ASTRA-{u['id']:03d}",
        "bio": u.get("bio") or "备考英语冲刺 · 每日精进",
        "avatar": u.get("avatar") or "preset:peach",
        "role": u["role"],
        "coins": u["coins"],
        "streak_days": u["streak_days"],
        "last_study_date": u["last_study_date"],
        "daily_goal": u["daily_goal"],
        "active_book_id": u["active_book_id"],
        "accent": u["accent"],
        "theme_style": u["theme_style"],
        "theme_mode": u["theme_mode"],
        "gradient_preset": u.get("gradient_preset") or "peach-lavender",
        "custom_bg": u.get("custom_bg") or "",
        "bg_blur": int(u.get("bg_blur") if u.get("bg_blur") is not None else 18),
        "exam_name": u.get("exam_name") or "目标考试倒计时",
        "exam_date": u.get("exam_date") or "2027-06-07",
        "anim_speed": float(u.get("anim_speed") if u.get("anim_speed") is not None else 1.0),
        "anim_intensity": u.get("anim_intensity") or "subtle",
        "anim_specular": bool(u.get("anim_specular") if u.get("anim_specular") is not None else 1),
        "anim_ambient": bool(u.get("anim_ambient") if u.get("anim_ambient") is not None else 1),
        "font_family": u.get("font_family") or "plus-jakarta-sans",
        "share_lexeme_memory": bool(u.get("share_lexeme_memory") if u.get("share_lexeme_memory") is not None else 1),
        "created_at": u["created_at"],
    }


def serialize_word_row(
    row: sqlite3.Row,
    progress: sqlite3.Row | dict[str, Any] | None = None,
    shared_from_other_book: bool = False,
) -> dict[str, Any]:
    def safe_json(val: Any, default: Any) -> Any:
        try:
            return json.loads(val) if val else default
        except Exception:
            return default

    item: dict[str, Any] = {
        "id": row["id"],
        "book_id": row["book_id"],
        "word": row["word"],
        "syllables": row["syllables"] or row["word"],
        "phonetic_us": row["phonetic_us"] or "",
        "phonetic_uk": row["phonetic_uk"] or "",
        "summary": row["summary"],
        "meanings": safe_json(row["meanings_json"], []),
        "sentences": safe_json(row["sentences_json"], []),
        "phrases": safe_json(row["phrases_json"], []),
        "synonyms": safe_json(row["synonyms_json"], []),
        "tags": safe_json(row["tags_json"], []),
        "unit_name": row["unit_name"],
        "order_index": row["order_index"],
    }
    if progress is not None:
        item["progress"] = {
            "status": progress["status"],
            "stage": progress["stage"],
            "stage_label": STAGE_LABELS.get(progress["stage"], "学习中"),
            "interval_days": progress["interval_days"],
            "next_review_at": progress["next_review_at"],
            "last_reviewed_at": progress["last_reviewed_at"],
            "correct_count": progress["correct_count"],
            "wrong_count": progress["wrong_count"],
            "consecutive_correct": progress["consecutive_correct"],
            "in_wrongbook": bool(progress["in_wrongbook"]),
            "last_wrong_at": progress["last_wrong_at"],
            "wrong_reason": progress["wrong_reason"],
            "note": progress["note"],
            "shared_from_other_book": bool(shared_from_other_book),
        }
    else:
        item["progress"] = {
            "status": "new",
            "stage": 0,
            "stage_label": "未学习",
            "interval_days": 0,
            "next_review_at": None,
            "last_reviewed_at": None,
            "correct_count": 0,
            "wrong_count": 0,
            "consecutive_correct": 0,
            "in_wrongbook": False,
            "last_wrong_at": None,
            "wrong_reason": "",
            "note": "",
            "shared_from_other_book": False,
        }
    return item


def touch_user_streak(conn: sqlite3.Connection, user_id: int) -> None:
    today = local_today_str()
    yesterday = (datetime.now() - timedelta(days=1)).strftime("%Y-%m-%d")
    u = conn.execute("SELECT last_study_date, streak_days FROM users WHERE id = ?", (user_id,)).fetchone()
    if not u:
        return
    last_date = u["last_study_date"]
    if last_date == today:
        return
    new_streak = (u["streak_days"] + 1) if last_date == yesterday else 1
    conn.execute(
        "UPDATE users SET last_study_date = ?, streak_days = ? WHERE id = ?",
        (today, new_streak, user_id),
    )


def ensure_today_log(conn: sqlite3.Connection, user_id: int) -> str:
    today = local_today_str()
    conn.execute(
        """
        INSERT OR IGNORE INTO study_logs (user_id, study_date)
        VALUES (?, ?)
        """,
        (user_id, today),
    )
    return today


def is_lexeme_shared(user: dict[str, Any]) -> bool:
    val = user.get("share_lexeme_memory")
    return True if val is None else bool(val)


def serialize_words_with_progress(
    conn: sqlite3.Connection,
    user_id: int,
    word_rows: list[sqlite3.Row],
    shared: bool,
) -> list[dict[str, Any]]:
    """Serialize word rows merging Global Lexeme memory state when cross-book sharing is enabled."""
    if not word_rows:
        return []

    word_ids = [r["id"] for r in word_rows]
    ph_ids = ",".join("?" * len(word_ids))
    book_rows = conn.execute(
        f"SELECT * FROM user_word_progress WHERE user_id = ? AND word_id IN ({ph_ids})",
        (user_id, *word_ids),
    ).fetchall()
    book_map: dict[int, sqlite3.Row] = {p["word_id"]: p for p in book_rows}

    lex_map: dict[str, sqlite3.Row] = {}
    if shared:
        lowers = list({r["word_lower"] for r in word_rows})
        if lowers:
            ph_l = ",".join("?" * len(lowers))
            lrows = conn.execute(
                f"SELECT * FROM user_lexeme_progress WHERE user_id = ? AND word_lower IN ({ph_l})",
                (user_id, *lowers),
            ).fetchall()
            lex_map = {lp["word_lower"]: lp for lp in lrows}

    out: list[dict[str, Any]] = []
    for r in word_rows:
        bp = book_map.get(r["id"])
        if shared and r["word_lower"] in lex_map:
            lp = dict(lex_map[r["word_lower"]])
            # Preserve per-book note if present, otherwise inherit global lexeme note
            if bp is not None and (bp["note"] or "").strip():
                lp["note"] = bp["note"]
            shared_from_other = lp["status"] != "new" and (bp is None or bp["status"] == "new")
            out.append(serialize_word_row(r, lp, shared_from_other_book=shared_from_other))
        else:
            out.append(serialize_word_row(r, bp, shared_from_other_book=False))
    return out


def resolve_word_rows_for_lexemes(
    conn: sqlite3.Connection,
    user_id: int,
    word_lowers: list[str],
    preferred_book_id: str | None = None,
) -> dict[str, sqlite3.Row]:
    """
    Resolve deduplicated word_lower entries to concrete `words` rows:
    1. Prefer user's active exam wordbook (so IELTS/GRE meanings appear immediately on book switch).
    2. Otherwise prefer a book where the user previously encountered the word.
    3. Fallback to any enabled wordbook.
    """
    unique_lowers = list(dict.fromkeys(word_lowers))
    if not unique_lowers:
        return {}

    ph = ",".join("?" * len(unique_lowers))
    # Fetch candidate rows ordered by preference
    candidates = conn.execute(
        f"""
        SELECT w.*,
               CASE WHEN w.book_id = ? THEN 0 ELSE 1 END AS pref_active,
               CASE WHEN EXISTS (
                   SELECT 1 FROM user_word_progress p
                   WHERE p.user_id = ? AND p.word_id = w.id
               ) THEN 0 ELSE 1 END AS pref_studied,
               wb.name AS book_name
        FROM words w
        LEFT JOIN wordbooks wb ON wb.id = w.book_id
        WHERE w.word_lower IN ({ph}) AND COALESCE(wb.is_enabled, 1) = 1
        ORDER BY pref_active ASC, pref_studied ASC, w.id ASC
        """,
        (preferred_book_id or "", user_id, *unique_lowers),
    ).fetchall()

    resolved: dict[str, sqlite3.Row] = {}
    for row in candidates:
        wl = row["word_lower"]
        if wl not in resolved:
            resolved[wl] = row
    return resolved
