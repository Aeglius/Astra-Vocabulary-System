"""Wordbooks, Units, Dictionary Listing & Word Notes Router."""

from __future__ import annotations

import sqlite3
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel

from ..database import db_session
from ..deps import STEP_DEFS, is_lexeme_shared, require_user, serialize_words_with_progress

router = APIRouter(tags=["wordbooks"])


class NoteReq(BaseModel):
    note: str = ""


@router.get("/api/wordbooks")
def get_wordbooks(include_disabled: bool = False, user: dict[str, Any] = Depends(require_user)) -> dict[str, Any]:
    shared = is_lexeme_shared(user)
    with db_session() as conn:
        where = "" if include_disabled else "WHERE wb.is_enabled = 1"
        if shared:
            rows = conn.execute(
                f"""
                SELECT wb.*,
                       (SELECT COUNT(*) FROM words w JOIN user_lexeme_progress lp ON lp.user_id = ? AND lp.word_lower = w.word_lower WHERE w.book_id = wb.id AND lp.status != 'new') AS learned_count,
                       (SELECT COUNT(*) FROM words w JOIN user_lexeme_progress lp ON lp.user_id = ? AND lp.word_lower = w.word_lower WHERE w.book_id = wb.id AND lp.status = 'mastered') AS mastered_count,
                       (SELECT COUNT(*) FROM words w JOIN user_lexeme_progress lp ON lp.user_id = ? AND lp.word_lower = w.word_lower WHERE w.book_id = wb.id AND lp.in_wrongbook = 1) AS wrong_count
                FROM wordbooks wb
                {where}
                ORDER BY wb.is_builtin DESC, wb.created_at ASC
                """,
                (user["id"], user["id"], user["id"]),
            ).fetchall()
        else:
            rows = conn.execute(
                f"""
                SELECT wb.*,
                       (SELECT COUNT(*) FROM user_word_progress p WHERE p.user_id = ? AND p.book_id = wb.id AND p.status != 'new') AS learned_count,
                       (SELECT COUNT(*) FROM user_word_progress p WHERE p.user_id = ? AND p.book_id = wb.id AND p.status = 'mastered') AS mastered_count,
                       (SELECT COUNT(*) FROM user_word_progress p WHERE p.user_id = ? AND p.book_id = wb.id AND p.in_wrongbook = 1) AS wrong_count
                FROM wordbooks wb
                {where}
                ORDER BY wb.is_builtin DESC, wb.created_at ASC
                """,
                (user["id"], user["id"], user["id"]),
            ).fetchall()
    return {"wordbooks": [dict(r) for r in rows]}


@router.get("/api/wordbooks/{book_id}/units")
def get_book_units(book_id: str, user: dict[str, Any] = Depends(require_user)) -> dict[str, Any]:
    with db_session() as conn:
        book = conn.execute("SELECT * FROM wordbooks WHERE id = ?", (book_id,)).fetchone()
        if not book:
            raise HTTPException(status_code=404, detail="词书不存在")
        unit_rows = conn.execute(
            """
            SELECT unit_name, COUNT(*) AS word_count, MIN(order_index) AS min_ord
            FROM words
            WHERE book_id = ?
            GROUP BY unit_name
            ORDER BY min_ord ASC
            """,
            (book_id,),
        ).fetchall()

        step_rows = conn.execute(
            """
            SELECT unit_name, step_type, status, best_score
            FROM unit_step_progress
            WHERE user_id = ? AND book_id = ?
            """,
            (user["id"], book_id),
        ).fetchall()

        step_map: dict[str, dict[str, dict[str, Any]]] = {}
        for sr in step_rows:
            step_map.setdefault(sr["unit_name"], {})[sr["step_type"]] = {
                "status": sr["status"],
                "best_score": sr["best_score"],
            }

        units = []
        for ur in unit_rows:
            uname = ur["unit_name"]
            st = step_map.get(uname, {})
            passed_steps = sum(1 for sd in STEP_DEFS if st.get(sd["type"], {}).get("status") == "passed")
            units.append(
                {
                    "unit_name": uname,
                    "word_count": ur["word_count"],
                    "passed_steps": passed_steps,
                    "total_steps": len(STEP_DEFS),
                    "steps": st,
                }
            )
    return {"book": dict(book), "units": units}


@router.get("/api/wordbooks/{book_id}/words")
def list_book_words(
    book_id: str,
    unit: str = Query(default=""),
    search: str = Query(default=""),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=40, ge=1, le=200),
    user: dict[str, Any] = Depends(require_user),
) -> dict[str, Any]:
    with db_session() as conn:
        clauses = ["w.book_id = ?"]
        params: list[Any] = [book_id]
        if unit and unit != "ALL":
            clauses.append("w.unit_name = ?")
            params.append(unit)
        if search.strip():
            q = f"%{search.strip()}%"
            clauses.append("(w.word LIKE ? OR w.summary LIKE ? OR w.meanings_json LIKE ?)")
            params.extend([q, q, q])
        where_sql = " AND ".join(clauses)

        total = conn.execute(f"SELECT COUNT(*) FROM words w WHERE {where_sql}", params).fetchone()[0]
        offset = (page - 1) * page_size
        rows = conn.execute(
            f"""
            SELECT w.*
            FROM words w
            WHERE {where_sql}
            ORDER BY w.order_index ASC
            LIMIT ? OFFSET ?
            """,
            (*params, page_size, offset),
        ).fetchall()

        words_serialized = serialize_words_with_progress(conn, user["id"], list(rows), is_lexeme_shared(user))

    return {
        "total": total,
        "page": page,
        "page_size": page_size,
        "words": words_serialized,
    }


@router.patch("/api/words/{word_id}/note")
def save_word_note(word_id: int, req: NoteReq, user: dict[str, Any] = Depends(require_user)) -> dict[str, Any]:
    note_clean = req.note[:500]
    with db_session() as conn:
        word = conn.execute("SELECT * FROM words WHERE id = ?", (word_id,)).fetchone()
        if not word:
            raise HTTPException(status_code=404, detail="单词不存在")
        cur = conn.execute(
            "SELECT id FROM user_word_progress WHERE user_id = ? AND word_id = ?",
            (user["id"], word_id),
        ).fetchone()
        if cur:
            conn.execute("UPDATE user_word_progress SET note = ? WHERE id = ?", (note_clean, cur["id"]))
        else:
            conn.execute(
                """
                INSERT INTO user_word_progress (user_id, word_id, book_id, word_lower, status, note)
                VALUES (?, ?, ?, ?, 'new', ?)
                """,
                (user["id"], word["id"], word["book_id"], word["word_lower"], note_clean),
            )
        # Keep Global Lexeme note synced cleanly
        conn.execute(
            """
            INSERT INTO user_lexeme_progress (user_id, word_lower, status, note)
            VALUES (?, ?, 'new', ?)
            ON CONFLICT(user_id, word_lower) DO UPDATE SET note = excluded.note
            """,
            (user["id"], word["word_lower"], note_clean),
        )
    return {"status": "ok", "note": note_clean}
