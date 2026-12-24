"""Smoke-test a disposable production instance on a loopback-only Docker port."""

import json
import os
import secrets
import subprocess
import sys
import time
from contextlib import ExitStack
from http.client import HTTPConnection
from urllib.parse import urlencode

from argon2 import PasswordHasher


def docker(*args, env=None):
    return subprocess.check_output(["docker", *args], env=env, text=True).strip()


def check(condition, message):
    if not condition:
        raise RuntimeError(message)


def verify(container, password):
    port = int(docker("port", container, "5100/tcp").split(":")[-1])
    headers = {"Host": "study.example", "Origin": "https://study.example"}

    def request(method, route, body=None):
        connection = HTTPConnection("127.0.0.1", port, timeout=2)
        try:
            connection.request(method, route, body, headers)
            response = connection.getresponse()
            return response.status, response.headers, response.read()
        finally:
            connection.close()

    def wait_for_server():
        for _ in range(15):
            try:
                if request("GET", "/health")[0] == 200:
                    return
            except OSError:
                pass
            time.sleep(0.25)
        raise RuntimeError("Container did not respond")

    wait_for_server()
    check(docker("exec", container, "id", "-u") == "10001", "Unexpected service user")
    check(request("GET", "/api/progress")[0] == 401, "Unprotected progress")
    check(request("GET", "/")[0] == 302, "Login redirect missing")
    headers["Content-Type"] = "application/x-www-form-urlencoded"
    status, response, _ = request("POST", "/login", urlencode({"password": password}))
    check(status == 303, "Sign-in failed")
    cookie = response["Set-Cookie"]
    for flag in ("__Host-session=", "Secure", "HttpOnly", "SameSite=Strict"):
        check(flag in cookie, f"Missing cookie attribute {flag}")

    # Simulate the request that an HTTPS reverse proxy forwards to Waitress.
    headers["Cookie"] = cookie.split(";")[0]
    check(request("GET", "/")[0] == 200, "App missing")
    check(
        request("GET", "/clang/runtime-manifest.v1.json")[0] == 200, "Compiler missing"
    )
    headers["Content-Type"] = "application/json"
    payload = {"revision": 0, "data": {"done": ["layout/0"]}}
    check(
        request("PUT", "/api/progress", json.dumps(payload))[0] == 200, "Write failed"
    )
    check(
        request("PUT", "/api/progress", json.dumps(payload))[0] == 409,
        "Stale save was accepted",
    )

    docker("restart", "-t", "2", container)
    # Desktop can reassign an ephemeral host port when restarting.
    port = int(docker("port", container, "5100/tcp").split(":")[-1])
    wait_for_server()
    payload["revision"] = 1
    check(json.loads(request("GET", "/api/progress")[2]) == payload, "Lost progress")
    check(request("POST", "/logout")[0] == 303, "Logout failed")
    check(request("GET", "/api/progress")[0] == 401, "Session still valid")


def postgres_options(cleanup, environment):
    network = "paranoia-test-" + secrets.token_hex(6)
    docker("network", "create", network)
    cleanup.callback(docker, "network", "rm", network)
    password = secrets.token_urlsafe(24)
    database = docker(
        "run",
        "-d",
        "--network",
        network,
        "--network-alias",
        "db",
        "-e",
        "POSTGRES_PASSWORD",
        "postgres:15",
        env=dict(os.environ, POSTGRES_PASSWORD=password),
    )
    cleanup.callback(docker, "rm", "-f", "-v", database)
    for _ in range(30):
        try:
            docker("exec", database, "pg_isready", "-h", "127.0.0.1", "-U", "postgres")
            break
        except subprocess.CalledProcessError:
            time.sleep(0.5)
    else:
        raise RuntimeError("PostgreSQL did not become ready")

    environment["DATABASE_URL"] = f"postgresql://postgres:{password}@db/postgres"
    return [
        "--network",
        network,
        "-e",
        "DATABASE_URL",
        "-e",
        "RENDER_EXTERNAL_URL=https://study.example",
    ]


def run_test(cleanup):
    password = secrets.token_urlsafe(32)
    environment = dict(os.environ, OWNER_PASSWORD_HASH=PasswordHasher().hash(password))
    options = [
        "--mount",
        "type=volume,destination=/data",
        "-e",
        "APP_ORIGIN=https://study.example",
    ]
    if "--postgres" in sys.argv:
        options = postgres_options(cleanup, environment)
    container = docker(
        "run",
        "-d",
        "-p",
        "127.0.0.1::5100",
        *options,
        "-e",
        "OWNER_PASSWORD_HASH",
        "paranoia:local",
        env=environment,
    )
    cleanup.callback(docker, "rm", "-f", "-v", container)
    verify(container, password)
    print("Production container passed sign-in, asset, persistence and logout checks.")


if __name__ == "__main__":
    with ExitStack() as cleanup:
        run_test(cleanup)
