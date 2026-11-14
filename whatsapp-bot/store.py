"""Conversation memory and duplicate protection, in SQLite."""

import sqlite3
import threading
import time

SCHEMA = """
CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    phone TEXT NOT NULL,
    role TEXT NOT NULL,
    content TEXT NOT NULL,
    ts REAL NOT NULL
);
CREATE INDEX IF NOT EXISTS by_phone ON messages (phone, id);
CREATE TABLE IF NOT EXISTS seen (
    msg_id TEXT PRIMARY KEY,
    ts REAL NOT NULL
);
"""


class Store:
    def __init__(self, path: str) -> None:
        self.db = sqlite3.connect(path, check_same_thread=False)
        self.lock = threading.Lock()
        with self.lock, self.db:
            self.db.executescript(SCHEMA)

    def first_time(self, msg_id: str) -> bool:
        """True the first time we see this message id."""
        with self.lock, self.db:
            cur = self.db.execute(
                "INSERT OR IGNORE INTO seen VALUES (?, ?)",
                (msg_id, time.time()),
            )
            return cur.rowcount == 1

    def add(self, phone: str, role: str, content: str) -> None:
        with self.lock, self.db:
            self.db.execute(
                "INSERT INTO messages"
                " (phone, role, content, ts)"
                " VALUES (?, ?, ?, ?)",
                (phone, role, content, time.time()),
            )

    def history(self, phone: str, limit: int) -> list[dict]:
        """The last `limit` messages, oldest first."""
        with self.lock:
            rows = self.db.execute(
                "SELECT role, content FROM messages"
                " WHERE phone = ? ORDER BY id DESC LIMIT ?",
                (phone, limit),
            ).fetchall()
        return [{"role": r, "content": c} for r, c in rows[::-1]]

    def clear(self, phone: str) -> None:
        with self.lock, self.db:
            self.db.execute(
                "DELETE FROM messages WHERE phone = ?", (phone,)
            )
