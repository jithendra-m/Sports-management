"""Application configuration.

The app runs on SQLite by default so it works out of the box. Set
DB_BACKEND=mysql together with the MYSQL_* variables to point the exact same
code at the MySQL database (see schema.sql for the 1:1 field mapping).
"""
import os

BASE_DIR = os.path.abspath(os.path.dirname(__file__))


class Config:
    SECRET_KEY = os.environ.get("SECRET_KEY", "ipl-flask-secret-change-me")

    # "sqlite" (default) or "mysql"
    DB_BACKEND = os.environ.get("DB_BACKEND", "sqlite")

    # --- SQLite ---
    SQLITE_PATH = os.environ.get("SQLITE_PATH", os.path.join(BASE_DIR, "ipl_auction.sqlite3"))

    # --- MySQL (used only when DB_BACKEND=mysql) ---
    MYSQL_HOST = os.environ.get("MYSQL_HOST", "127.0.0.1")
    MYSQL_PORT = int(os.environ.get("MYSQL_PORT", "3306"))
    MYSQL_USER = os.environ.get("MYSQL_USER", "root")
    MYSQL_PASSWORD = os.environ.get("MYSQL_PASSWORD", "")
    MYSQL_DATABASE = os.environ.get("MYSQL_DATABASE", "ipl_auction")

    # --- Uploads ---
    UPLOAD_FOLDER = os.environ.get("UPLOAD_FOLDER", os.path.join(BASE_DIR, "static", "uploads"))
    MAX_CONTENT_LENGTH = 4 * 1024 * 1024  # 4 MB
    ALLOWED_PHOTO_EXT = {".png", ".jpg", ".jpeg", ".gif", ".webp"}

    # --- Business rules ---
    MIN_AGE = 10  # a player must be at least this old
    PLAYING_ROLES = ["Batsman", "Bowler", "All-Rounder", "Wicketkeeper"]
    BATTING_STYLES = ["Right-hand bat", "Left-hand bat"]
    BOWLING_STYLES = [
        "Right-arm fast",
        "Right-arm medium",
        "Right-arm off-break",
        "Right-arm leg-break",
        "Left-arm fast",
        "Left-arm medium",
        "Left-arm orthodox",
        "Left-arm chinaman",
        "Does not bowl",
    ]
