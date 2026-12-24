"""Storage shared by local SQLite and hosted PostgreSQL instances."""

import sqlite3
from contextlib import closing, contextmanager


class Transaction:
    def __init__(self, connection, postgres):
        self.connection = connection
        self.postgres = postgres

    def execute(self, statement, params=()):
        # In our fixed SQL statements every ? is a bound parameter.
        if self.postgres:
            statement = statement.replace("?", "%s")
        return self.connection.execute(statement, params)

    def record_attempt(self, now):
        # SQLite's DELETE takes a write lock. Serialize the count and insert
        # on PostgreSQL too, even when multiple login requests arrive at once.
        if self.postgres:
            self.execute("LOCK TABLE attempts IN SHARE ROW EXCLUSIVE MODE")
        self.execute("DELETE FROM attempts WHERE at <= ?", (now - 300,))
        if self.execute("SELECT COUNT(*) FROM attempts").fetchone()[0] >= 10:
            return False
        self.execute("INSERT INTO attempts VALUES (?)", (now,))
        return True


class Database:
    def __init__(self, directory, url=None):
        self.url = url
        self.file = directory / "training.sqlite"
        if not url:
            directory.mkdir(parents=True, exist_ok=True)

    @contextmanager
    def transaction(self):
        if self.url:
            import psycopg

            with psycopg.connect(self.url, connect_timeout=15) as connection:
                yield Transaction(connection, postgres=True)
        else:
            with closing(sqlite3.connect(self.file, timeout=5)) as connection:
                with connection:
                    yield Transaction(connection, postgres=False)

    def initialize(self):
        with self.transaction() as db:
            db.execute(
                """
                CREATE TABLE IF NOT EXISTS sessions (
                    token TEXT PRIMARY KEY, owner TEXT, expires BIGINT
                )
            """
            )
            db.execute("CREATE TABLE IF NOT EXISTS attempts (at BIGINT)")
            db.execute(
                """
                CREATE TABLE IF NOT EXISTS progress (
                    id INTEGER PRIMARY KEY, revision BIGINT, content TEXT
                )
            """
            )
            db.execute(
                """
                INSERT INTO progress (id, revision, content)
                VALUES (1, 0, '{}') ON CONFLICT (id) DO NOTHING
            """
            )
