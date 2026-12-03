"""Learner accounts, server-side progress, admin-assigned tasks and the leaderboard.

Prototype sign-in: a username is enough (no password) - the token returned on sign-in
identifies the learner afterwards. Everything is stored in data/app/store.json.
"""

from __future__ import annotations

import json
import re
import secrets
import time
import unicodedata
from datetime import datetime, timezone

import store

MAX_PROGRESS_BYTES = 600_000


def slug(name: str) -> str:
    s = unicodedata.normalize("NFKD", name.strip().lower())
    s = "".join(c for c in s if not unicodedata.combining(c))
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")[:32]


def _now() -> float:
    return time.time()


def _iso_to_ts(value: str) -> float | None:
    try:
        dt = datetime.fromisoformat(value.replace("Z", "+00:00"))
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt.timestamp()
    except (ValueError, AttributeError):
        return None


class Users:
    def __init__(self, st: store.Store) -> None:
        self.st = st
        st.data.setdefault("users", {})
        st.data.setdefault("tasks", [])

    # ---------------------------------------------------------------- accounts
    def login(self, username: str, name: str = "") -> dict | None:
        uid = slug(username)
        if not uid:
            return None
        with store._lock:
            users = self.st.data["users"]
            u = users.get(uid)
            if not u:
                u = {"id": uid, "name": (name or username).strip()[:40], "token": secrets.token_urlsafe(24),
                     "createdAt": _now(), "lastSeen": _now(), "progress": None}
                users[uid] = u
            u["lastSeen"] = _now()
            self.st._save()
        return u

    def by_token(self, token: str) -> dict | None:
        if not token:
            return None
        for u in self.st.data["users"].values():
            if secrets.compare_digest(u.get("token", ""), token):
                return u
        return None

    def save_progress(self, u: dict, progress: dict) -> bool:
        raw = json.dumps(progress, ensure_ascii=False)
        if len(raw) > MAX_PROGRESS_BYTES:
            return False
        with store._lock:
            u["progress"] = progress
            u["lastSeen"] = _now()
            name = (progress.get("profile") or {}).get("name")
            if name:
                u["name"] = str(name)[:40]
            self.st._save()
        return True

    # ---------------------------------------------------------------- stats
    def stats(self, u: dict, settings: dict) -> dict:
        p = u.get("progress") or {}
        xp = int(p.get("xp") or 0)
        week_start = _now() - 7 * 86400
        week = sum(int(e.get("xp", 0)) for e in p.get("xpLog") or [] if e.get("at", 0) / 1000 >= week_start)
        lv = settings.get("levels", {})
        a, b, mx = lv.get("a", 5), lv.get("b", 25), lv.get("max", 20)
        level = 1
        while level < mx and xp >= round(a * level ** 2 + b * level):
            level += 1
        streak = (p.get("streak") or {}).get("count", 0)
        quick = sum(1 for c in (p.get("completed") or {}).values() if c.get("quick"))
        res = p.get("res") or {}
        open_tasks = [t for t in self.tasks_for(u["id"]) if t["state"] == "open"]
        return {
            "id": u["id"], "name": u.get("name") or u["id"], "xp": xp, "weekXp": week, "level": level,
            "streak": streak, "quick": quick, "missions": len(p.get("completed") or {}),
            "simsPassed": sum(1 for s in (p.get("sims") or {}).values() if s.get("passed")),
            "res": res, "lastSeen": u.get("lastSeen"), "openTasks": len(open_tasks),
            "anonymous": bool((p.get("settings") or {}).get("anonymous")),
            "depthOverride": p.get("depthOverride") or 0,
        }

    def leaderboard(self, settings: dict, me: dict | None) -> dict:
        rows = []
        for u in self.st.data["users"].values():
            if not u.get("progress"):
                continue
            s = self.stats(u, settings)
            is_me = bool(me and me["id"] == u["id"])
            rows.append({"name": s["name"] if (not s["anonymous"] or is_me) else "Anonymous leader",
                         "level": s["level"], "xp": s["xp"], "weekXp": s["weekXp"], "streak": s["streak"],
                         "quick": s["quick"], "me": is_me, "demo": False})
        for d in store._read_json(store.CONFIG / "leaderboard-demo.json", {}).get("leaders", []):
            rows.append({**d, "me": False, "demo": True})
        week = sorted(rows, key=lambda r: (-r["weekXp"], -r["xp"]))
        alltime = sorted(rows, key=lambda r: -r["xp"])
        return {"week": week, "all": alltime}

    # ---------------------------------------------------------------- tasks
    def _state(self, t: dict) -> str:
        if t.get("status") == "done":
            return "done"
        dl = _iso_to_ts(t.get("deadline", ""))
        return "missed" if dl and _now() > dl else "open"

    def tasks_for(self, uid: str) -> list:
        out = []
        for t in self.st.data["tasks"]:
            if t["userId"] == uid:
                out.append({**t, "state": self._state(t)})
        return sorted(out, key=lambda t: t.get("deadline", ""))

    def all_tasks(self) -> list:
        users = self.st.data["users"]
        return [{**t, "state": self._state(t), "userName": users.get(t["userId"], {}).get("name", t["userId"])}
                for t in sorted(self.st.data["tasks"], key=lambda t: -t.get("createdAt", 0))]

    def create_tasks(self, body: dict) -> list:
        ids = [i for i in body.get("userIds", []) if i in self.st.data["users"]]
        title = str(body.get("title", "")).strip()[:120]
        deadline = str(body.get("deadline", ""))
        if not ids or not title or not _iso_to_ts(deadline):
            raise ValueError("Pick at least one user, a title and a valid deadline")
        reward = {k: int(v) for k, v in (body.get("reward") or {}).items() if k in ("xp", "reputation", "budget", "productivity") and str(v).lstrip("-").isdigit()}
        penalty = {k: int(v) for k, v in (body.get("penalty") or {}).items() if k in ("reputation", "budget", "productivity") and str(v).isdigit()}
        created = []
        with store._lock:
            for uid in ids:
                t = {"id": secrets.token_hex(5), "userId": uid, "title": title,
                     "description": str(body.get("description", ""))[:1000], "deadline": deadline,
                     "reward": reward, "penalty": penalty, "mission": body.get("mission") or None,
                     "createdAt": _now(), "status": "open"}
                self.st.data["tasks"].append(t)
                created.append(t)
            self.st._save()
        return created

    def complete_task(self, u: dict, tid: str, note: str) -> dict | None:
        with store._lock:
            for t in self.st.data["tasks"]:
                if t["id"] == tid and t["userId"] == u["id"] and self._state(t) == "open":
                    t["status"] = "done"
                    t["doneAt"] = _now()
                    t["note"] = str(note or "")[:500]
                    self.st._save()
                    return {**t, "state": "done"}
        return None

    # ---------------------------------------------------------------- level grants
    def grant(self, uid: str, level: int | None, depth: int | None, settings: dict) -> dict | None:
        u = self.st.data["users"].get(uid)
        if not u:
            return None
        lv = settings.get("levels", {})
        mx = lv.get("max", 20)
        level = max(1, min(mx, int(level))) if level else None
        depth = max(1, int(depth)) if depth else None
        if not level and not depth:
            return None
        g = {"id": secrets.token_hex(5), "level": level, "depth": depth, "at": _now()}
        with store._lock:
            u.setdefault("grants", []).append(g)
            p = u.get("progress")
            if p is not None:  # update the stored copy too, so admin views and other devices see it at once
                if level:
                    p["xp"] = round(lv.get("a", 5) * (level - 1) ** 2 + lv.get("b", 25) * (level - 1))
                if depth:
                    p["depthOverride"] = depth
                p.setdefault("appliedGrants", {})[g["id"]] = _now() * 1000
            self.st._save()
        return g

    def grants_for(self, uid: str) -> list:
        return list(self.st.data["users"].get(uid, {}).get("grants", []))

    def delete_task(self, tid: str) -> None:
        with store._lock:
            self.st.data["tasks"] = [t for t in self.st.data["tasks"] if t["id"] != tid]
            self.st._save()
