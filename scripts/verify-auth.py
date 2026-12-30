"""Verify FightClub authentication against a fresh loopback-only PostgreSQL cluster."""

from concurrent.futures import ThreadPoolExecutor
from contextlib import ExitStack
import json
import os
from pathlib import Path
import secrets
import socket
import subprocess
from tempfile import TemporaryDirectory
import time
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
API = ROOT / "src/FightClub.Api/bin/Release/net10.0/FightClub.Api.dll"


def free_port():
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        return sock.getsockname()[1]


def verify(stack):
    assert API.is_file(), "Build FightClub.slnx in Release first"
    temp = Path(stack.enter_context(TemporaryDirectory(prefix="fightclub-auth-")))
    postgres_bin = os.environ.get("PG_BINDIR") or subprocess.check_output(
        ["pg_config", "--bindir"], text=True, timeout=10).strip()
    pg_ctl = Path(postgres_bin) / "pg_ctl"
    data = temp / "db"
    db_port = free_port()
    subprocess.run([pg_ctl.with_name("initdb"), "-D", data, "--auth=trust",
                    "--username=postgres", "--no-locale", "--encoding=UTF8"],
                   check=True, stdout=subprocess.DEVNULL, timeout=100)
    subprocess.run([pg_ctl, "-D", data, "-l", temp / "postgres.log", "-w",
                    "-o", f"-h 127.0.0.1 -p {db_port} -k ''", "start"],
                   check=True, stdout=subprocess.DEVNULL, timeout=40)
    stack.callback(subprocess.run, [pg_ctl, "-D", data, "-m", "fast", "stop"],
                   stdout=subprocess.DEVNULL, check=False, timeout=20)

    port = free_port()
    admin_password = secrets.token_hex(18)
    env = {**os.environ, "DOTNET_ENVIRONMENT": "Development", "ASPNETCORE_ENVIRONMENT": "Development",
           "ASPNETCORE_URLS": f"http://127.0.0.1:{port}",
           "ConnectionStrings__Default": f"Host=127.0.0.1;Port={db_port};Database=postgres;Username=postgres",
           "JwtOptions__SecretKey": secrets.token_hex(32), "Seed__AdminPassword": admin_password}
    log = stack.enter_context((temp / "api.log").open("w"))
    api = subprocess.Popen(["dotnet", API], cwd=API.parents[3],
                           env=env, stdout=log, stderr=subprocess.STDOUT)

    def stop_api():
        if api.poll() is None:
            api.terminate()
            try:
                api.wait(timeout=10)
            except subprocess.TimeoutExpired:
                api.kill()
                api.wait(timeout=5)

    stack.callback(stop_api)

    def request(path, expected, body=None, token=None):
        headers = {"Content-Type": "application/json"}
        if token:
            headers["Authorization"] = f"Bearer {token}"
        outgoing = Request(f"http://127.0.0.1:{port}{path}", headers=headers,
                           data=None if body is None else json.dumps(body).encode())
        try:
            response = urlopen(outgoing, timeout=35)
        except HTTPError as error:
            response = error
        with response:
            acceptable = expected if isinstance(expected, tuple) else (expected,)
            assert response.code in acceptable, (path, acceptable, response.code)
            data = response.read()
            if data and response.headers.get_content_type() == "application/json":
                return response.code, json.loads(data)
            return response.code, None

    def request_pair(path, body, rejected):
        with ThreadPoolExecutor(max_workers=2) as pool:
            responses = list(pool.map(lambda _: request(path, (200, rejected), body), range(2)))
        assert sorted(code for code, _ in responses) == [200, rejected]
        return next(body for code, body in responses if code == 200)

    deadline = time.monotonic() + 120
    while True:
        assert api.poll() is None, "API exited before health check"
        try:
            request("/health", 200)
            break
        except URLError:
            assert time.monotonic() < deadline, "API did not start"
            time.sleep(0.3)

    fixture = {"userName": "test_member", "email": "test_member@example.com", "password": "Safe1234Example"}
    login = {"email": fixture["email"], "password": fixture["password"]}
    request("/api/fights", 401)
    request("/api/auth/login", 401, login)
    member = request_pair("/api/auth/register", fixture, 409)
    request("/api/auth/register", 409, fixture)
    request("/api/auth/me", 200, token=member["accessToken"])
    request("/api/boxers", 403, {}, member["accessToken"])

    _, admin = request("/api/auth/login", 200, {"email": "admin@fightclub.com", "password": admin_password})
    old_session = {"refreshToken": admin["refreshToken"]}
    refreshed = request_pair("/api/auth/refresh", old_session, 401)
    _, me = request("/api/auth/me", 200, token=refreshed["accessToken"])
    assert any(claim["value"] == "Admin" and claim["type"].endswith("/role") for claim in me["claims"])
    request("/api/auth/refresh", 401, old_session)
    current_session = {"refreshToken": refreshed["refreshToken"]}
    request("/api/auth/logout", 204, current_session)
    request("/api/auth/refresh", 401, current_session)

    for _ in range(13):
        status, _ = request("/api/auth/login", (401, 429),
                            {"email": "missing@example.com", "password": fixture["password"]})
        if status == 429:
            break
    else:
        raise AssertionError("Login exhausted its budget without returning HTTP 429")
    request("/api/auth/register", 429, fixture)
    print("Verified migrations, registration and refresh races, admin authorization, logout and rate limiting.")


if __name__ == "__main__":
    with ExitStack() as stack:
        verify(stack)
