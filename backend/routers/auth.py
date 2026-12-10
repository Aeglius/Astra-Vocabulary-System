"""Health, Authentication & User Profile/Preferences Router."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, Header, HTTPException
from fastapi.responses import JSONResponse
from pydantic import BaseModel

from ..database import (
    create_session,
    db_session,
    hash_password,
    utc_now_iso,
    verify_password,
)
from ..deps import extract_token, require_user, serialize_user

router = APIRouter(tags=["auth"])

VALID_THEME_STYLES = (
    "liquid-glass",
    "neumorphism",
    "flat",
    "geometric",
    "editorial",
    "arch-deck",
    "tokyo-tdc",
    "dumbar-poster",
    "song-celadon",
    "cinema-monograph",
    "livepaper-dot",
    "endfield-protocol",
)


class RegisterReq(BaseModel):
    username: str
    password: str
    display_name: str | None = None


class LoginReq(BaseModel):
    username: str
    password: str


class PreferencesReq(BaseModel):
    display_name: str | None = None
    student_code: str | None = None
    bio: str | None = None
    avatar: str | None = None
    daily_goal: int | None = None
    active_book_id: str | None = None
    accent: str | None = None
    theme_style: str | None = None
    theme_mode: str | None = None
    gradient_preset: str | None = None
    custom_bg: str | None = None
    bg_blur: int | None = None
    exam_name: str | None = None
    exam_date: str | None = None
    anim_speed: float | None = None
    anim_intensity: str | None = None
    anim_specular: bool | None = None
    anim_ambient: bool | None = None
    font_family: str | None = None
    share_lexeme_memory: bool | None = None


class ChangePasswordReq(BaseModel):
    old_password: str
    new_password: str


@router.get("/api/health")
def health() -> dict[str, Any]:
    with db_session() as conn:
        book_cnt = conn.execute("SELECT COUNT(*) FROM wordbooks").fetchone()[0]
        word_cnt = conn.execute("SELECT COUNT(*) FROM words").fetchone()[0]
    return {
        "status": "ok",
        "app": "Astra Vocabulary System",
        "mode": "server",
        "wordbooks": book_cnt,
        "words": word_cnt,
    }


@router.get("/api/auth/accounts")
def list_local_accounts() -> dict[str, Any]:
    with db_session() as conn:
        rows = conn.execute(
            "SELECT id, username, display_name, student_code, avatar, role, coins, streak_days, active_book_id FROM users ORDER BY id ASC"
        ).fetchall()
    return {"accounts": [dict(r) for r in rows]}


@router.post("/api/auth/register")
def register(req: RegisterReq) -> dict[str, Any]:
    uname = req.username.strip()
    if len(uname) < 2 or len(uname) > 32:
        raise HTTPException(status_code=400, detail="用户名长度需在 2~32 个字符之间")
    if len(req.password) < 4:
        raise HTTPException(status_code=400, detail="密码至少需要 4 位字符")
    display = (req.display_name or uname).strip()
    with db_session() as conn:
        exists = conn.execute("SELECT id FROM users WHERE lower(username) = lower(?)", (uname,)).fetchone()
        if exists:
            raise HTTPException(status_code=409, detail="该用户名已被注册")
        first_book = conn.execute(
            "SELECT id FROM wordbooks WHERE is_enabled = 1 ORDER BY is_builtin DESC, id ASC LIMIT 1"
        ).fetchone()
        default_book = first_book["id"] if first_book else "gaokao-4600"
        cnt = conn.execute("SELECT COUNT(*) FROM users").fetchone()[0]
        code = f"ASTRA-{cnt + 1:03d}"
        cur = conn.execute(
            """
            INSERT INTO users (
                username, display_name, student_code, bio, avatar, password_hash, role,
                coins, daily_goal, active_book_id, accent, theme_style, theme_mode,
                gradient_preset, created_at
            )
            VALUES (?, ?, ?, '备考英语冲刺 · 每日精进', 'preset:lavender', ?, 'student', 20, 20, ?, 'us', 'liquid-glass', 'light', 'peach-lavender', ?)
            """,
            (uname, display, code, hash_password(req.password), default_book, utc_now_iso()),
        )
        user_id = cur.lastrowid
        token = create_session(conn, user_id)
        user = dict(conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone())
    return {"token": token, "user": serialize_user(user)}


@router.post("/api/auth/login")
def login(req: LoginReq) -> dict[str, Any]:
    with db_session() as conn:
        row = conn.execute("SELECT * FROM users WHERE lower(username) = lower(?)", (req.username.strip(),)).fetchone()
        if not row or not verify_password(req.password, row["password_hash"]):
            raise HTTPException(status_code=401, detail="用户名或密码错误")
        token = create_session(conn, row["id"])
        user = dict(row)
    return {"token": token, "user": serialize_user(user)}


@router.post("/api/auth/logout")
def logout(
    authorization: str | None = Header(default=None),
    x_astra_token: str | None = Header(default=None),
) -> dict[str, str]:
    token = extract_token(authorization, x_astra_token)
    if token:
        with db_session() as conn:
            conn.execute("DELETE FROM sessions WHERE token = ?", (token,))
    return {"status": "ok"}


@router.get("/api/auth/me")
def me(user: dict[str, Any] = Depends(require_user)) -> dict[str, Any]:
    return {"user": serialize_user(user)}


@router.patch("/api/user/preferences")
def update_preferences(req: PreferencesReq, user: dict[str, Any] = Depends(require_user)) -> dict[str, Any]:
    updates: dict[str, Any] = {}
    if req.display_name is not None and req.display_name.strip():
        updates["display_name"] = req.display_name.strip()[:40]
    if req.student_code is not None and req.student_code.strip():
        updates["student_code"] = req.student_code.strip()[:32]
    if req.bio is not None:
        updates["bio"] = req.bio.strip()[:80]
    if req.avatar is not None and len(req.avatar) <= 1_800_000:
        updates["avatar"] = req.avatar
    if req.daily_goal is not None:
        updates["daily_goal"] = max(5, min(200, int(req.daily_goal)))
    if req.active_book_id is not None:
        updates["active_book_id"] = req.active_book_id
    if req.accent in ("us", "uk"):
        updates["accent"] = req.accent
    if req.theme_style in VALID_THEME_STYLES:
        updates["theme_style"] = req.theme_style
    if req.theme_mode in ("dark", "light"):
        updates["theme_mode"] = req.theme_mode
    if req.gradient_preset is not None:
        updates["gradient_preset"] = req.gradient_preset[:40]
    if req.custom_bg is not None and len(req.custom_bg) <= 4_500_000:
        updates["custom_bg"] = req.custom_bg
    if req.bg_blur is not None:
        updates["bg_blur"] = max(0, min(48, int(req.bg_blur)))
    if req.exam_name is not None and req.exam_name.strip():
        updates["exam_name"] = req.exam_name.strip()[:32]
    if req.exam_date is not None and req.exam_date.strip():
        updates["exam_date"] = req.exam_date.strip()[:16]
    if req.anim_speed is not None:
        updates["anim_speed"] = max(0.0, min(2.5, round(float(req.anim_speed), 2)))
    if req.anim_intensity in ("off", "subtle", "rich"):
        updates["anim_intensity"] = req.anim_intensity
    if req.anim_specular is not None:
        updates["anim_specular"] = 1 if req.anim_specular else 0
    if req.anim_ambient is not None:
        updates["anim_ambient"] = 1 if req.anim_ambient else 0
    if req.font_family is not None and req.font_family.strip():
        updates["font_family"] = req.font_family.strip()[:40]
    if req.share_lexeme_memory is not None:
        updates["share_lexeme_memory"] = 1 if req.share_lexeme_memory else 0

    with db_session() as conn:
        if updates:
            set_clause = ", ".join(f"{k} = ?" for k in updates.keys())
            conn.execute(f"UPDATE users SET {set_clause} WHERE id = ?", (*updates.values(), user["id"]))
        fresh = dict(conn.execute("SELECT * FROM users WHERE id = ?", (user["id"],)).fetchone())
    return {"user": serialize_user(fresh)}


@router.post("/api/user/change-password")
def change_password(req: ChangePasswordReq, user: dict[str, Any] = Depends(require_user)) -> dict[str, str]:
    if len(req.new_password) < 4:
        raise HTTPException(status_code=400, detail="新密码至少需要 4 位字符")
    with db_session() as conn:
        row = conn.execute("SELECT password_hash FROM users WHERE id = ?", (user["id"],)).fetchone()
        if not row or not verify_password(req.old_password, row["password_hash"]):
            raise HTTPException(status_code=400, detail="原密码不正确")
        conn.execute("UPDATE users SET password_hash = ? WHERE id = ?", (hash_password(req.new_password), user["id"]))
    return {"status": "ok"}


@router.get("/api/user/export-data")
def export_personal_data(user: dict[str, Any] = Depends(require_user)) -> JSONResponse:
    with db_session() as conn:
        progress = [dict(r) for r in conn.execute("SELECT * FROM user_word_progress WHERE user_id = ?", (user["id"],)).fetchall()]
        lexeme_progress = [dict(r) for r in conn.execute("SELECT * FROM user_lexeme_progress WHERE user_id = ?", (user["id"],)).fetchall()]
        steps = [dict(r) for r in conn.execute("SELECT * FROM unit_step_progress WHERE user_id = ?", (user["id"],)).fetchall()]
        logs = [dict(r) for r in conn.execute("SELECT * FROM study_logs WHERE user_id = ?", (user["id"],)).fetchall()]
    return JSONResponse(
        content={
            "user": serialize_user(user),
            "progress": progress,
            "lexeme_progress": lexeme_progress,
            "steps": steps,
            "logs": logs,
        },
        headers={"Content-Disposition": f'attachment; filename="astra-backup-{user["username"]}.json"'},
    )
