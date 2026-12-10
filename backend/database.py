"""
Astra Vocabulary System - SQLite Database Layer
Zero-config single-file local database with strict per-user account isolation
and full profile/UI customization persistence.
"""

from __future__ import annotations

import hashlib
import hmac
import os
import secrets
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timedelta
from pathlib import Path
from typing import Iterator

_env_root = os.environ.get("ASTRA_ROOT_DIR")
ROOT_DIR = Path(_env_root).resolve() if _env_root else Path(__file__).resolve().parent.parent
DATA_DIR = ROOT_DIR / "data"
WORDBOOKS_DIR = ROOT_DIR / "wordbooks"
AUDIO_CACHE_DIR = ROOT_DIR / "audio_cache"
DB_PATH = DATA_DIR / "astra.db"

DATA_DIR.mkdir(parents=True, exist_ok=True)
WORDBOOKS_DIR.mkdir(parents=True, exist_ok=True)
AUDIO_CACHE_DIR.mkdir(parents=True, exist_ok=True)


def utc_now_iso() -> str:
    return datetime.utcnow().replace(microsecond=0).isoformat() + "Z"


def local_today_str() -> str:
    return datetime.now().strftime("%Y-%m-%d")


def hash_password(password: str, salt: str | None = None) -> str:
    if salt is None:
        salt = secrets.token_hex(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 120_000)
    return f"pbkdf2_sha256${salt}${dk.hex()}"


def verify_password(password: str, stored: str) -> bool:
    try:
        algo, salt, digest = stored.split("$", 2)
        if algo != "pbkdf2_sha256":
            return False
        candidate = hash_password(password, salt).split("$", 2)[2]
        return hmac.compare_digest(candidate, digest)
    except Exception:
        return False


def get_connection() -> sqlite3.Connection:
    conn = sqlite3.connect(str(DB_PATH), timeout=30, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL;")
    conn.execute("PRAGMA foreign_keys=ON;")
    conn.execute("PRAGMA synchronous=NORMAL;")
    return conn


@contextmanager
def db_session() -> Iterator[sqlite3.Connection]:
    conn = get_connection()
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def _ensure_user_columns(conn: sqlite3.Connection) -> None:
    """Safely migrate existing SQLite DBs to include customization columns."""
    existing = {r["name"] for r in conn.execute("PRAGMA table_info(users)").fetchall()}
    migrations = [
        ("student_code", "TEXT NOT NULL DEFAULT 'ASTRA-001'"),
        ("bio", "TEXT NOT NULL DEFAULT '备考英语冲刺 · 每日精进'"),
        ("avatar", "TEXT NOT NULL DEFAULT 'preset:aurora'"),
        ("gradient_preset", "TEXT NOT NULL DEFAULT 'peach-lavender'"),
        ("custom_bg", "TEXT NOT NULL DEFAULT ''"),
        ("bg_blur", "INTEGER NOT NULL DEFAULT 18"),
        ("exam_name", "TEXT NOT NULL DEFAULT '目标考试倒计时'"),
        ("exam_date", "TEXT NOT NULL DEFAULT '2027-06-07'"),
        ("anim_speed", "REAL NOT NULL DEFAULT 1.0"),
        ("anim_intensity", "TEXT NOT NULL DEFAULT 'subtle'"),
        ("anim_specular", "INTEGER NOT NULL DEFAULT 1"),
        ("anim_ambient", "INTEGER NOT NULL DEFAULT 1"),
        ("font_family", "TEXT NOT NULL DEFAULT 'plus-jakarta-sans'"),
        ("share_lexeme_memory", "INTEGER NOT NULL DEFAULT 1"),
    ]
    for col, col_def in migrations:
        if col not in existing:
            conn.execute(f"ALTER TABLE users ADD COLUMN {col} {col_def}")


def _backfill_lexeme_progress(conn: sqlite3.Connection) -> None:
    """Losslessly seed user_lexeme_progress from existing user_word_progress rows (idempotent)."""
    conn.execute(
        """
        INSERT OR IGNORE INTO user_lexeme_progress (
            user_id, word_lower, status, stage, ease_factor, interval_days,
            next_review_at, last_reviewed_at, correct_count, wrong_count,
            consecutive_correct, in_wrongbook, last_wrong_at, wrong_reason, note
        )
        SELECT
            user_id,
            word_lower,
            CASE
                WHEN MAX(CASE WHEN status = 'mastered' THEN 3 WHEN status = 'review' THEN 2 WHEN status = 'learning' THEN 1 ELSE 0 END) = 3 THEN 'mastered'
                WHEN MAX(CASE WHEN status = 'mastered' THEN 3 WHEN status = 'review' THEN 2 WHEN status = 'learning' THEN 1 ELSE 0 END) = 2 THEN 'review'
                WHEN MAX(CASE WHEN status = 'mastered' THEN 3 WHEN status = 'review' THEN 2 WHEN status = 'learning' THEN 1 ELSE 0 END) = 1 THEN 'learning'
                ELSE 'new'
            END,
            MAX(stage),
            AVG(ease_factor),
            MAX(interval_days),
            MIN(next_review_at),
            MAX(last_reviewed_at),
            SUM(correct_count),
            SUM(wrong_count),
            MAX(consecutive_correct),
            MAX(in_wrongbook),
            MAX(last_wrong_at),
            MAX(wrong_reason),
            MAX(note)
        FROM user_word_progress uwp
        WHERE uwp.user_id IN (SELECT id FROM users)
        GROUP BY uwp.user_id, uwp.word_lower
        """
    )


def init_db() -> None:
    with db_session() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                username TEXT UNIQUE NOT NULL,
                display_name TEXT NOT NULL,
                student_code TEXT NOT NULL DEFAULT 'ASTRA-001',
                bio TEXT NOT NULL DEFAULT '备考英语冲刺 · 每日精进',
                avatar TEXT NOT NULL DEFAULT 'preset:aurora',
                password_hash TEXT NOT NULL,
                role TEXT NOT NULL DEFAULT 'student',
                coins INTEGER NOT NULL DEFAULT 0,
                streak_days INTEGER NOT NULL DEFAULT 0,
                last_study_date TEXT,
                daily_goal INTEGER NOT NULL DEFAULT 20,
                active_book_id TEXT NOT NULL DEFAULT 'gaokao-4600',
                accent TEXT NOT NULL DEFAULT 'us',
                theme_style TEXT NOT NULL DEFAULT 'liquid-glass',
                theme_mode TEXT NOT NULL DEFAULT 'light',
                gradient_preset TEXT NOT NULL DEFAULT 'peach-lavender',
                custom_bg TEXT NOT NULL DEFAULT '',
                bg_blur INTEGER NOT NULL DEFAULT 18,
                exam_name TEXT NOT NULL DEFAULT '目标考试倒计时',
                exam_date TEXT NOT NULL DEFAULT '2027-06-07',
                anim_speed REAL NOT NULL DEFAULT 1.0,
                anim_intensity TEXT NOT NULL DEFAULT 'subtle',
                anim_specular INTEGER NOT NULL DEFAULT 1,
                anim_ambient INTEGER NOT NULL DEFAULT 1,
                font_family TEXT NOT NULL DEFAULT 'plus-jakarta-sans',
                share_lexeme_memory INTEGER NOT NULL DEFAULT 1,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS sessions (
                token TEXT PRIMARY KEY,
                user_id INTEGER NOT NULL,
                created_at TEXT NOT NULL,
                expires_at TEXT NOT NULL,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS wordbooks (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                category TEXT NOT NULL DEFAULT '自定义词书',
                level TEXT NOT NULL DEFAULT '通用',
                description TEXT NOT NULL DEFAULT '',
                source_file TEXT NOT NULL DEFAULT '',
                is_builtin INTEGER NOT NULL DEFAULT 0,
                is_enabled INTEGER NOT NULL DEFAULT 1,
                total_words INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS words (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                book_id TEXT NOT NULL,
                word TEXT NOT NULL,
                word_lower TEXT NOT NULL,
                syllables TEXT NOT NULL DEFAULT '',
                phonetic_us TEXT NOT NULL DEFAULT '',
                phonetic_uk TEXT NOT NULL DEFAULT '',
                summary TEXT NOT NULL,
                meanings_json TEXT NOT NULL DEFAULT '[]',
                sentences_json TEXT NOT NULL DEFAULT '[]',
                phrases_json TEXT NOT NULL DEFAULT '[]',
                synonyms_json TEXT NOT NULL DEFAULT '[]',
                tags_json TEXT NOT NULL DEFAULT '[]',
                unit_name TEXT NOT NULL DEFAULT 'Unit1',
                order_index INTEGER NOT NULL DEFAULT 0,
                FOREIGN KEY (book_id) REFERENCES wordbooks(id) ON DELETE CASCADE,
                UNIQUE(book_id, word_lower)
            );

            CREATE INDEX IF NOT EXISTS idx_words_book_unit ON words(book_id, unit_name);
            CREATE INDEX IF NOT EXISTS idx_words_book_order ON words(book_id, order_index);
            CREATE INDEX IF NOT EXISTS idx_words_lower ON words(word_lower);

            CREATE TABLE IF NOT EXISTS user_word_progress (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                word_id INTEGER NOT NULL,
                book_id TEXT NOT NULL,
                word_lower TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'new',
                stage INTEGER NOT NULL DEFAULT 0,
                ease_factor REAL NOT NULL DEFAULT 2.5,
                interval_days REAL NOT NULL DEFAULT 0,
                next_review_at TEXT,
                last_reviewed_at TEXT,
                correct_count INTEGER NOT NULL DEFAULT 0,
                wrong_count INTEGER NOT NULL DEFAULT 0,
                consecutive_correct INTEGER NOT NULL DEFAULT 0,
                in_wrongbook INTEGER NOT NULL DEFAULT 0,
                last_wrong_at TEXT,
                wrong_reason TEXT NOT NULL DEFAULT '',
                note TEXT NOT NULL DEFAULT '',
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
                FOREIGN KEY (word_id) REFERENCES words(id) ON DELETE CASCADE,
                UNIQUE(user_id, word_id)
            );

            CREATE INDEX IF NOT EXISTS idx_uwp_user_review ON user_word_progress(user_id, next_review_at);
            CREATE INDEX IF NOT EXISTS idx_uwp_user_wrong ON user_word_progress(user_id, in_wrongbook);
            CREATE INDEX IF NOT EXISTS idx_uwp_user_book ON user_word_progress(user_id, book_id);

            CREATE TABLE IF NOT EXISTS unit_step_progress (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                book_id TEXT NOT NULL,
                unit_name TEXT NOT NULL,
                step_type TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'pending',
                best_score INTEGER NOT NULL DEFAULT 0,
                attempts INTEGER NOT NULL DEFAULT 0,
                completed_at TEXT,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
                UNIQUE(user_id, book_id, unit_name, step_type)
            );

            CREATE INDEX IF NOT EXISTS idx_usp_user_book ON unit_step_progress(user_id, book_id, unit_name);

            CREATE TABLE IF NOT EXISTS study_logs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                study_date TEXT NOT NULL,
                new_words INTEGER NOT NULL DEFAULT 0,
                reviewed_words INTEGER NOT NULL DEFAULT 0,
                wrong_words INTEGER NOT NULL DEFAULT 0,
                correct_answers INTEGER NOT NULL DEFAULT 0,
                total_answers INTEGER NOT NULL DEFAULT 0,
                study_seconds INTEGER NOT NULL DEFAULT 0,
                coins_earned INTEGER NOT NULL DEFAULT 0,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
                UNIQUE(user_id, study_date)
            );

            -- v6 Pre-seeded Foundation Table 1: Global Cross-Book Lexeme Memory State
            CREATE TABLE IF NOT EXISTS user_lexeme_progress (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                word_lower TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'new',
                stage INTEGER NOT NULL DEFAULT 0,
                ease_factor REAL NOT NULL DEFAULT 2.5,
                interval_days REAL NOT NULL DEFAULT 0,
                next_review_at TEXT,
                last_reviewed_at TEXT,
                correct_count INTEGER NOT NULL DEFAULT 0,
                wrong_count INTEGER NOT NULL DEFAULT 0,
                consecutive_correct INTEGER NOT NULL DEFAULT 0,
                in_wrongbook INTEGER NOT NULL DEFAULT 0,
                last_wrong_at TEXT,
                wrong_reason TEXT NOT NULL DEFAULT '',
                note TEXT NOT NULL DEFAULT '',
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
                UNIQUE(user_id, word_lower)
            );

            CREATE INDEX IF NOT EXISTS idx_ulp_user_review ON user_lexeme_progress(user_id, next_review_at);
            CREATE INDEX IF NOT EXISTS idx_ulp_user_wrong ON user_lexeme_progress(user_id, in_wrongbook);

            -- v6 Pre-seeded Foundation Table 2: Per-Attempt Learning Behavior Telemetry
            CREATE TABLE IF NOT EXISTS answer_events (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                word_id INTEGER NOT NULL,
                book_id TEXT NOT NULL,
                word_lower TEXT NOT NULL,
                mode TEXT NOT NULL,
                sub_mode TEXT NOT NULL DEFAULT '',
                outcome TEXT NOT NULL,
                typed_input TEXT NOT NULL DEFAULT '',
                error_tags_json TEXT NOT NULL DEFAULT '[]',
                word_len INTEGER NOT NULL DEFAULT 0,
                pos TEXT NOT NULL DEFAULT '',
                duration_ms INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );

            CREATE INDEX IF NOT EXISTS idx_ae_user_created ON answer_events(user_id, created_at);
            CREATE INDEX IF NOT EXISTS idx_ae_user_word ON answer_events(user_id, word_lower);
            CREATE INDEX IF NOT EXISTS idx_ae_user_mode ON answer_events(user_id, mode, outcome);

            -- v6 Pre-seeded Foundation Table 3: Lexical Knowledge Graph Edges
            CREATE TABLE IF NOT EXISTS lexeme_edges (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                src_lower TEXT NOT NULL,
                dst_lower TEXT NOT NULL,
                rel_type TEXT NOT NULL,
                weight REAL NOT NULL DEFAULT 1.0,
                meta_json TEXT NOT NULL DEFAULT '{}',
                UNIQUE(src_lower, dst_lower, rel_type)
            );

            CREATE INDEX IF NOT EXISTS idx_le_src ON lexeme_edges(src_lower, rel_type);
            CREATE INDEX IF NOT EXISTS idx_le_dst ON lexeme_edges(dst_lower);

            CREATE TABLE IF NOT EXISTS lexeme_meta (
                word_lower TEXT PRIMARY KEY,
                etymology TEXT NOT NULL DEFAULT '',
                root_hint TEXT NOT NULL DEFAULT ''
            );

            -- v7.1 Endfield Roguelike Protocol Run Archive
            CREATE TABLE IF NOT EXISTS game_runs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                zone TEXT NOT NULL,
                archetype TEXT NOT NULL,
                victory INTEGER NOT NULL DEFAULT 0,
                sectors_cleared INTEGER NOT NULL DEFAULT 0,
                score INTEGER NOT NULL DEFAULT 0,
                max_combo INTEGER NOT NULL DEFAULT 0,
                words_defeated INTEGER NOT NULL DEFAULT 0,
                words_missed INTEGER NOT NULL DEFAULT 0,
                coins_earned INTEGER NOT NULL DEFAULT 0,
                relics_json TEXT NOT NULL DEFAULT '[]',
                duration_seconds INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );

            CREATE INDEX IF NOT EXISTS idx_game_runs_user ON game_runs(user_id, created_at);
            """
        )

        _ensure_user_columns(conn)
        _backfill_lexeme_progress(conn)

        # Ensure a ready-to-use demo student account exists if no users yet
        count = conn.execute("SELECT COUNT(*) FROM users").fetchone()[0]
        if count == 0:
            now = utc_now_iso()
            conn.execute(
                """
                INSERT INTO users (
                    username, display_name, student_code, bio, avatar, password_hash, role,
                    coins, daily_goal, active_book_id, accent, theme_style, theme_mode,
                    gradient_preset, custom_bg, bg_blur, exam_name, exam_date, created_at
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    "astra",
                    "Astra 学员",
                    "ASTRA-001",
                    "高考 & 雅思词汇精进计划",
                    "preset:peach",
                    hash_password("astra123"),
                    "admin",
                    50,
                    20,
                    "gaokao-4600",
                    "us",
                    "liquid-glass",
                    "light",
                    "peach-lavender",
                    "",
                    18,
                    "目标考试倒计时",
                    "2027-06-07",
                    now,
                ),
            )


def create_session(conn: sqlite3.Connection, user_id: int) -> str:
    token = secrets.token_urlsafe(32)
    now = datetime.utcnow().replace(microsecond=0)
    expires = now + timedelta(days=30)
    conn.execute(
        "INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)",
        (token, user_id, now.isoformat() + "Z", expires.isoformat() + "Z"),
    )
    return token


def get_user_by_token(conn: sqlite3.Connection, token: str | None) -> dict | None:
    if not token:
        return None
    row = conn.execute(
        """
        SELECT u.*
        FROM sessions s
        JOIN users u ON u.id = s.user_id
        WHERE s.token = ? AND s.expires_at > ?
        """,
        (token, utc_now_iso()),
    ).fetchone()
    return dict(row) if row else None
