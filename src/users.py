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

import character
import office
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

    def save_progress(self, u: dict, progress: dict) -> dict | None:
        raw = json.dumps(progress, ensure_ascii=False)
        if len(raw) > MAX_PROGRESS_BYTES:
            return None
        progress = {k: v for k, v in progress.items() if k not in ("character", "office")}
        with store._lock:
            previous = u.get("progress") or {}
            old_at = character.number(previous.get("savedAt"))
            new_at = character.number(progress.get("savedAt"))
            if old_at > 0 and 0 < new_at < old_at:
                view, changed = self._character(u)
                if changed:
                    self.st._save()
                return view
            settings = self.st.settings()
            office.apply_purchase_spend(progress, u, settings)
            existing_office = u.get("office") or {}
            updated_office = office.reconcile_personal(u, settings, office.catalog(), progress=progress)
            balance_changed = office.balance(previous, settings) != office.balance(progress, settings)
            demo_changed = bool(previous.get("demoMode")) != bool(progress.get("demoMode"))
            if updated_office == existing_office and (balance_changed or demo_changed):
                updated_office["revision"] = existing_office.get("revision", 0) + 1
            u["office"] = updated_office
            view, _ = self._character(u, progress=progress)
            u["progress"] = progress
            u["lastSeen"] = _now()
            profile = progress.get("profile")
            name = profile.get("name") if isinstance(profile, dict) else None
            if name:
                u["name"] = str(name)[:40]
            self.st._save()
        return view

    def _character(self, u: dict, **kwargs) -> tuple[dict, bool]:
        record, view = character.reconcile(u, self.st.settings(), character.catalog(), **kwargs)
        changed = record != u.get("character")
        if changed:
            u["character"] = record
        return view, changed

    def character_for(self, u: dict, patch: dict | None = None) -> dict:
        with store._lock:
            view, changed = self._character(u, patch=patch)
            if changed:
                self.st._save()
            return view

    def office_for(self, u: dict, patch: dict | None = None) -> dict:
        with store._lock:
            config = office.catalog()
            settings = self.st.settings()
            updated_office = office.reconcile_personal(u, settings, config)
            updates = {"office": updated_office} if updated_office != u.get("office") else {}
            if patch is not None:
                updates.update(office.change({**u, **updates}, settings, config, patch))
            if updates:
                before = u.copy()
                u.update(updates)
                try:
                    self.st._save()
                except OSError:
                    u.clear()
                    u.update(before)
                    raise
            return office.snapshot(u, settings, config)

    # ---------------------------------------------------------------- stats
    def stats(self, u: dict, settings: dict) -> dict:
        p = u.get("progress") or {}
        xp = int(p.get("xp") or 0)
        week_start = _now() - 7 * 86400
        week = sum(int(e.get("xp", 0)) for e in p.get("xpLog") or [] if e.get("at", 0) / 1000 >= week_start)
        level = character.level_of(xp, settings)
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
            "title": self._title(p, settings),
        }

    @staticmethod
    def _title(p: dict, settings: dict) -> dict | None:
        """The achievement a player chose to show as their title (only if they really earned it)."""
        tid = (p.get("profile") or {}).get("title")
        if not tid or tid not in (p.get("achievements") or {}):
            return None
        a = next((a for a in settings.get("achievements", []) if a.get("id") == tid), None)
        if not a:
            return None
        return {**(a.get("title") or {}), "rarity": a.get("rarity", "common")}

    def leaderboard(self, settings: dict, me: dict | None) -> dict:
        rows = []
        for u in self.st.data["users"].values():
            if not u.get("progress"):
                continue
            s = self.stats(u, settings)
            is_me = bool(me and me["id"] == u["id"])
            rows.append({"name": s["name"] if (not s["anonymous"] or is_me) else "Anonymous leader",
                         "level": s["level"], "xp": s["xp"], "weekXp": s["weekXp"], "streak": s["streak"],
                         "quick": s["quick"], "me": is_me, "demo": False,
                         "title": s["title"] if (not s["anonymous"] or is_me) else None})
        for d in store._read_json(store.CONFIG / "leaderboard-demo.json", {}).get("leaders", []):
            rows.append({**d, "me": False, "demo": True})
        week = sorted(rows, key=lambda r: (-r["weekXp"], -r["xp"]))
        alltime = sorted(rows, key=lambda r: -r["xp"])
        week_xp = sum(r.get("weekXp", 0) for r in rows)
        # a shared weekly goal for everyone onboarding now (grows with the group, never a ranking)
        goal = max(1000, round(len(rows) * 150, -2))
        return {"week": week, "all": alltime, "cohort": {"members": len(rows), "weekXp": week_xp, "goal": goal}}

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
                    u["office"] = office.reconcile_personal(u, settings, office.catalog(), granted_level=level)
                    p["xp"] = character.xp_for_level(level, settings)
                if depth:
                    p["depthOverride"] = depth
                p.setdefault("appliedGrants", {})[g["id"]] = _now() * 1000
                self._character(u, granted_level=level)
            self.st._save()
        return g

    def grants_for(self, uid: str) -> list:
        return list(self.st.data["users"].get(uid, {}).get("grants", []))

    def delete_task(self, tid: str) -> None:
        with store._lock:
            self.st.data["tasks"] = [t for t in self.st.data["tasks"] if t["id"] != tid]
            self.st._save()
