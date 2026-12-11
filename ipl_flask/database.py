"""Thin database layer.

All SQL in the app is written with the ``?`` placeholder, which is rewritten to
``%s`` when ``DB_BACKEND=mysql``.  That keeps every query portable across
SQLite (default) and MySQL.
"""
import os
import sqlite3

from config import Config

try:  # optional dependency, only needed for DB_BACKEND=mysql
    import pymysql
except ImportError:  # pragma: no cover
    pymysql = None


def _adapt(sql):
    if Config.DB_BACKEND == "mysql":
        return sql.replace("?", "%s")
    return sql


class Database:
    def __init__(self):
        self.backend = Config.DB_BACKEND

    # ---------------------------------------------------------------- conn
    def _connect(self):
        if self.backend == "mysql":
            if pymysql is None:
                raise RuntimeError(
                    "pymysql is required to use DB_BACKEND=mysql. "
                    "Install it with: pip install pymysql"
                )
            return pymysql.connect(
                host=Config.MYSQL_HOST,
                port=Config.MYSQL_PORT,
                user=Config.MYSQL_USER,
                password=Config.MYSQL_PASSWORD,
                database=Config.MYSQL_DATABASE,
                charset="utf8mb4",
                cursorclass=pymysql.cursors.DictCursor,
                autocommit=True,
            )

        os.makedirs(os.path.dirname(Config.SQLITE_PATH), exist_ok=True)
        conn = sqlite3.connect(Config.SQLITE_PATH)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA foreign_keys = ON")
        return conn

    # ------------------------------------------------------------- helpers
    @staticmethod
    def _rows_to_dicts(cursor, rows):
        if rows is None:
            return []
        if Config.DB_BACKEND == "mysql":
            return list(rows)
        return [dict(r) for r in rows]

    # ------------------------------------------------------------- public
    def execute(self, sql, params=()):
        """Run an INSERT/UPDATE/DELETE and return the new row id (if any)."""
        conn = self._connect()
        try:
            cur = conn.cursor()
            cur.execute(_adapt(sql), params)
            if self.backend == "sqlite":
                conn.commit()
            return cur.lastrowid
        finally:
            conn.close()

    def query_all(self, sql, params=()):
        conn = self._connect()
        try:
            cur = conn.cursor()
            cur.execute(_adapt(sql), params)
            return self._rows_to_dicts(cur, cur.fetchall())
        finally:
            conn.close()

    def query_one(self, sql, params=()):
        conn = self._connect()
        try:
            cur = conn.cursor()
            cur.execute(_adapt(sql), params)
            rows = cur.fetchall()
            dicts = self._rows_to_dicts(cur, rows)
            return dicts[0] if dicts else None
        finally:
            conn.close()

    def executescript(self, script):
        conn = self._connect()
        try:
            if self.backend == "sqlite":
                conn.executescript(script)
                conn.commit()
            else:  # split on ';' for MySQL
                cur = conn.cursor()
                for stmt in script.split(";"):
                    stmt = stmt.strip()
                    if stmt:
                        cur.execute(stmt)
        finally:
            conn.close()

    def init_schema(self):
        schema_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "schema.sql")
        with open(schema_path, "r", encoding="utf-8") as fh:
            self.executescript(fh.read())


db = Database()
