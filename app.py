"""Single-owner web server. Submitted C++ runs in the browser only."""

import hashlib
import json
import os
import secrets
import time
from pathlib import Path

from argon2 import PasswordHasher
from argon2.exceptions import VerificationError
from flask import Flask, abort, redirect, render_template, request, send_from_directory

from database import Database

ROOT = Path(__file__).resolve().parent
SESSION_AGE = 7 * 24 * 3600
PASSWORD = PasswordHasher()


def local_password(directory):
    """Create a private development credential without exposing a web signup."""
    file = directory / "local-password.txt"
    if not file.exists():
        with file.open("x", encoding="ascii") as output:
            output.write(secrets.token_urlsafe(24))
        file.chmod(0o600)
    print(f"Local owner password is in {file}", flush=True)
    return PASSWORD.hash(file.read_text(encoding="ascii").strip())


def digest(value):
    return hashlib.sha256(value.encode()).hexdigest()


def create_app(directory, origin, password_hash, *, local=False, database_url=None):
    app = Flask(__name__, static_folder=None)
    app.config["MAX_CONTENT_LENGTH"] = 512 * 1024
    database = Database(directory, database_url)
    database.initialize()
    cookie = "local-session" if local else "__Host-session"
    owner = digest(password_hash)

    def session_key():
        return digest(request.cookies.get(cookie, ""))

    @app.before_request
    def protect():
        if request.host != origin.split("://")[1]:
            abort(400)
        if (
            request.method not in ("GET", "HEAD")
            and request.headers.get("Origin") != origin
        ):
            abort(403)
        if request.endpoint in ("login", "login_style", "health"):
            return
        with database.transaction() as db:
            record = db.execute(
                "SELECT 1 FROM sessions WHERE token=? AND owner=? AND expires>?",
                (session_key(), owner, time.time()),
            ).fetchone()
        if not record:
            if request.path == "/":
                return redirect("/login")
            abort(401)

    @app.after_request
    def headers(response):
        response.headers.update(
            {
                "X-Content-Type-Options": "nosniff",
                "Referrer-Policy": "same-origin",
                "Content-Security-Policy": (
                    "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; "
                    "style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data:; object-src 'none'; "
                    "base-uri 'none'; frame-ancestors 'none'; form-action 'self'"
                ),
                "Cache-Control": "no-store",
            }
        )
        if request.path.startswith("/clang/") and response.status_code == 200:
            response.headers["Cache-Control"] = "private, max-age=604800"
        return response

    @app.get("/health")
    def health():
        return {"ok": True}

    @app.get("/login.css")
    def login_style():
        return send_from_directory(ROOT / "templates", "login.css")

    @app.route("/login", methods=["GET", "POST"])
    def login():
        if request.method == "GET":
            return render_template("login.html", local=local)
        now = int(time.time())
        with database.transaction() as db:
            if not db.record_attempt(now):
                return (
                    render_template("login.html", error="Try again in five minutes."),
                    429,
                )

        try:
            PASSWORD.verify(password_hash, request.form.get("password", ""))
        except VerificationError:
            return (
                render_template("login.html", error="Incorrect password.", local=local),
                403,
            )

        token = secrets.token_urlsafe(32)
        with database.transaction() as db:
            db.execute("DELETE FROM attempts")
            db.execute(
                "DELETE FROM sessions WHERE expires<=? OR token=?", (now, session_key())
            )
            db.execute(
                "INSERT INTO sessions VALUES (?, ?, ?)",
                (digest(token), owner, now + SESSION_AGE),
            )
        response = redirect("/", 303)
        response.set_cookie(
            cookie,
            token,
            max_age=SESSION_AGE,
            secure=not local,
            httponly=True,
            samesite="Strict",
            path="/",
        )
        return response

    @app.post("/logout")
    def logout():
        with database.transaction() as db:
            db.execute("DELETE FROM sessions WHERE token=?", (session_key(),))
        response = redirect("/login", 303)
        response.delete_cookie(
            cookie, secure=not local, httponly=True, samesite="Strict"
        )
        return response

    @app.get("/api/progress")
    def read_progress():
        with database.transaction() as db:
            revision, data = db.execute(
                "SELECT revision, content FROM progress WHERE id=1"
            ).fetchone()
        return {"revision": revision, "data": json.loads(data)}

    @app.put("/api/progress")
    def save_progress():
        payload = request.get_json()
        if not isinstance(payload, dict) or not isinstance(payload.get("data"), dict):
            abort(400)
        revision = payload.get("revision")
        if type(revision) is not int or not 0 <= revision < 2**62:
            abort(400)
        # A stale tab or a second device must never silently overwrite newer work.
        with database.transaction() as db:
            update = db.execute(
                "UPDATE progress SET content=?, revision=revision+1 WHERE id=1 AND revision=?",
                (json.dumps(payload["data"]), revision),
            )
            if not update.rowcount:
                return {"error": "Newer progress exists"}, 409
        return {"revision": revision + 1}

    @app.get("/")
    def index():
        return send_from_directory(ROOT / "dist", "index.html")

    @app.get("/<path:asset>")
    def assets(asset):
        return send_from_directory(ROOT / "dist", asset)

    return app


if __name__ == "__main__":
    from waitress import serve

    port = int(os.getenv("PORT", "5100"))
    production = os.getenv("APP_MODE", "local") != "local"
    data = Path(os.getenv("DATA_DIR", ROOT / "instance"))
    database_url = None
    if production:
        from urllib.parse import urlsplit

        render_origin = os.getenv("RENDER_EXTERNAL_URL")
        database_url = os.getenv("DATABASE_URL")
        if render_origin and not database_url:
            raise SystemExit("Render requires DATABASE_URL for persistent storage")
        origin = (os.getenv("APP_ORIGIN") or render_origin or "").rstrip("/")
        url = urlsplit(origin)
        if (
            url.scheme != "https"
            or not url.hostname
            or origin != f"https://{url.netloc}"
        ):
            raise SystemExit("APP_ORIGIN must be an HTTPS origin")
        encoded = os.environ["OWNER_PASSWORD_HASH"]
        if not encoded.startswith("$argon2id$"):
            raise SystemExit("Set OWNER_PASSWORD_HASH to an Argon2id hash")
        host = "0.0.0.0"
    else:
        data.mkdir(parents=True, exist_ok=True)
        host = "127.0.0.1"
        origin = f"http://{host}:{port}"
        encoded = local_password(data)

    print(f"Paranoia is listening at {origin}", flush=True)
    app = create_app(
        data, origin, encoded, local=not production, database_url=database_url
    )
    serve(app, host=host, port=port)
