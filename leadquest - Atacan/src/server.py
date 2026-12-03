"""LeadQuest web server. Python standard library only.

Run:  python3 src/server.py      (or: make run)
"""

from __future__ import annotations

import json
import mimetypes
import os
import secrets
import sys
import time
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

sys.path.insert(0, str(Path(__file__).resolve().parent))
import ai  # noqa: E402
import analytics  # noqa: E402
import store  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
LEGACY_WEB = ROOT / "src" / "web"
REACT_WEB = ROOT / "frontend" / "dist"
WEB = REACT_WEB if (REACT_WEB / "index.html").is_file() else LEGACY_WEB


def load_env() -> None:
    """Minimal .env loader (KEY=VALUE lines). Real environment variables win."""
    env = ROOT / ".env"
    if not env.exists():
        return
    for line in env.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))


load_env()
STORE = store.Store()
TOKENS: dict[str, float] = {}
TOKEN_TTL = 12 * 3600


def admin_ok(headers) -> bool:
    auth = headers.get("authorization", "")
    token = auth.removeprefix("Bearer ").strip()
    exp = TOKENS.get(token)
    return bool(exp and exp > time.time())


def bootstrap(journey_id: str, preview: bool) -> dict:
    journeys = STORE.items("journeys", preview)
    journey = journeys.get(journey_id) or next(iter(journeys.values()), None)
    sims = STORE.items("simulations", preview)
    wanted = {t.get("simulation") for t in (journey or {}).get("topics", []) if t.get("simulation")}
    lessons = store.lessons()
    return {
        "settings": STORE.settings(),
        "journey": journey,
        "journeys": [{"id": k, "title": v.get("title")} for k, v in journeys.items()],
        "simulations": {k: v for k, v in sims.items() if k in wanted},
        "resources": store.resources(),
        "lessons": lessons.get("lessons", {}),
        "meta": {
            "llm": ai.llm_config() is not None,
            "ingestedAt": lessons.get("generatedAt"),
            "preview": preview,
        },
    }


class Handler(BaseHTTPRequestHandler):
    server_version = "LeadQuest/1.0"

    def log_message(self, fmt, *args):  # quieter logs: only API calls
        if "/api/" in (args[0] if args else ""):
            sys.stderr.write("%s %s\n" % (self.log_date_time_string(), fmt % args))

    # ----- helpers -----
    def send_json(self, data, status=200):
        body = json.dumps(data, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("content-type", "application/json; charset=utf-8")
        self.send_header("content-length", str(len(body)))
        self.send_header("cache-control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def read_json(self):
        length = int(self.headers.get("content-length") or 0)
        if length > 2_000_000:
            raise ValueError("payload too large")
        raw = self.rfile.read(length) if length else b"{}"
        return json.loads(raw.decode("utf-8") or "{}")

    def require_admin(self) -> bool:
        if admin_ok(self.headers):
            return True
        self.send_json({"error": "Admin login required"}, HTTPStatus.UNAUTHORIZED)
        return False

    # ----- static files -----
    def serve_static(self, path: str):
        rel = path.lstrip("/") or "index.html"
        target = (WEB / rel).resolve()
        if not str(target).startswith(str(WEB.resolve())) or not target.is_file():
            target = WEB / "index.html"  # single-page app fallback
        data = target.read_bytes()
        ctype = mimetypes.guess_type(target.name)[0] or "application/octet-stream"
        if target.suffix == ".js":
            ctype = "text/javascript"
        self.send_response(200)
        self.send_header("content-type", f"{ctype}; charset=utf-8" if ctype.startswith("text") else ctype)
        self.send_header("content-length", str(len(data)))
        self.send_header("cache-control", "no-cache")
        self.end_headers()
        self.wfile.write(data)

    # ----- routing -----
    def do_GET(self):
        url = urlparse(self.path)
        q = parse_qs(url.query)
        p = url.path
        if not p.startswith("/api/"):
            return self.serve_static(p)
        if p == "/api/bootstrap":
            preview = q.get("preview", ["0"])[0] == "1"
            if preview and not admin_ok(self.headers):
                return self.send_json({"error": "Admin login required for preview"}, 401)
            return self.send_json(bootstrap(q.get("journey", ["new-leader"])[0], preview))
        if p == "/api/health":
            return self.send_json({"ok": True, "llm": ai.llm_config() is not None})
        if p == "/api/admin/state":
            if not self.require_admin():
                return
            return self.send_json({
                "journeys": STORE.admin_view("journeys"),
                "simulations": STORE.admin_view("simulations"),
                "settings": STORE.settings(),
                "lessons": {k: {"title": v["title"], "slides": len(v["slides"]), "durationSec": v["durationSec"]}
                            for k, v in store.lessons().get("lessons", {}).items()},
                "resources": store.resources(),
                "llm": ai.llm_config() is not None,
            })
        if p == "/api/admin/analytics":
            if not self.require_admin():
                return
            return self.send_json(analytics.report(STORE.events(), STORE.items("journeys")))
        self.send_json({"error": "Not found"}, 404)

    def do_POST(self):
        p = urlparse(self.path).path
        try:
            body = self.read_json()
        except (ValueError, json.JSONDecodeError):
            return self.send_json({"error": "Invalid JSON"}, 400)

        if p == "/api/events":
            allowed = {k: body.get(k) for k in ("type", "mission", "topic", "journey", "xp", "score", "sim", "passed", "minutes", "anon")}
            STORE.add_event(allowed)
            return self.send_json({"ok": True})
        if p == "/api/ai/mentor":
            journey = STORE.items("journeys").get(body.get("journey", "new-leader")) or {}
            return self.send_json(ai.mentor(body, journey, STORE.settings()))
        if p == "/api/ai/review":
            sim = STORE.items("simulations").get(body.get("sim", ""))
            if not sim:
                return self.send_json({"mode": "offline"})
            return self.send_json(ai.review(body, sim))
        if p == "/api/admin/login":
            user = os.environ.get("APP_ADMIN_USER", "admin")
            pw = os.environ.get("APP_ADMIN_PASSWORD", "changeme")
            if secrets.compare_digest(str(body.get("user", "")), user) and secrets.compare_digest(str(body.get("password", "")), pw):
                token = secrets.token_urlsafe(24)
                TOKENS[token] = time.time() + TOKEN_TTL
                return self.send_json({"token": token})
            return self.send_json({"error": "Wrong username or password"}, 401)

        if not p.startswith("/api/admin/"):
            return self.send_json({"error": "Not found"}, 404)
        if not self.require_admin():
            return
        parts = p.split("/")[3:]  # e.g. ['journeys', 'new-leader', 'publish']
        if len(parts) == 3 and parts[0] in ("journeys", "simulations") and parts[2] == "publish":
            ok = STORE.publish(parts[0], parts[1])
            return self.send_json({"ok": ok} if ok else {"error": "Nothing to publish"}, 200 if ok else 400)
        if len(parts) == 3 and parts[0] in ("journeys", "simulations") and parts[2] == "discard":
            STORE.discard_draft(parts[0], parts[1])
            return self.send_json({"ok": True})
        if len(parts) == 2 and parts[0] in ("journeys", "simulations"):
            if not isinstance(body, dict) or body.get("id") != parts[1]:
                return self.send_json({"error": "Body must be an object whose id matches the URL"}, 400)
            STORE.save_draft(parts[0], parts[1], body)
            return self.send_json({"ok": True})
        if parts == ["settings"]:
            if not isinstance(body.get("xp"), dict) or not isinstance(body.get("levels"), dict):
                return self.send_json({"error": "Settings need xp and levels"}, 400)
            STORE.save_settings(body)
            return self.send_json({"ok": True})
        self.send_json({"error": "Not found"}, 404)


def main() -> None:
    host = os.environ.get("APP_HOST", "127.0.0.1")
    port = int(os.environ.get("APP_PORT", "8000"))
    if not store.PROCESSED.exists():
        print("! data/processed/lessons.json is missing - run `make ingest` to load the Slack lesson files.")
    srv = ThreadingHTTPServer((host, port), Handler)
    mode = "LLM" if ai.llm_config() else "offline (no LLM_API_KEY)"
    print(f"LeadQuest running at http://{host if host != '0.0.0.0' else 'localhost'}:{port}  ·  AI mode: {mode}")
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        print("\nbye")


if __name__ == "__main__":
    main()
