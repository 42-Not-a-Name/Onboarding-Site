"""Reconcile character ownership against the learner's saved progression."""

from __future__ import annotations

import math

import store

SLOTS = ("clothing", "headwear", "eyewear", "accessory")


class LockedCosmetic(ValueError):
    """A valid item belongs to a slot but has not been earned yet."""


def catalog() -> dict:
    return store._read_json(store.CONFIG / "cosmetics.json", {})


def xp_for_level(level: int, settings: dict) -> int:
    lv = settings.get("levels", {})
    n = level - 1
    return math.floor(lv.get("a", 5) * n ** 2 + lv.get("b", 25) * n + 0.5)


def level_of(xp: int, settings: dict) -> int:
    maximum = settings.get("levels", {}).get("max") or 20
    level = 1
    while level < maximum and xp >= xp_for_level(level + 1, settings):
        level += 1
    return level


def number(value):
    if type(value) is int or (type(value) is float and math.isfinite(value)):
        return value
    return 0


def _object(value) -> dict:
    return value if isinstance(value, dict) else {}


def _progression(progress: dict, settings: dict) -> dict:
    badges = _object(progress.get("achievements"))
    return {
        "level": level_of(max(0, number(progress.get("xp"))), settings),
        "achievement": [a["id"] for a in settings.get("achievements", []) if badges.get(a["id"])],
        "streak": max(0, number(_object(progress.get("streak")).get("best"))),
        "simulations": sum(s.get("passed") is True
                           for s in _object(progress.get("sims")).values() if isinstance(s, dict)),
    }


def _requirement(rule: dict, progression: dict) -> dict:
    kind = rule["type"]
    if kind == "achievement":
        ids = rule["ids"]
        return {"current": sum(achievement in progression[kind] for achievement in ids),
                "target": len(ids)}
    return {"current": progression[kind], "target": rule["target"]}


def _validate_choice(key: str, value, options: dict, items: dict, unlocked: set) -> None:
    if key in options:
        if not any(value == option["id"] for option in options[key]):
            raise ValueError("Invalid appearance option")
        return
    if key in SLOTS:
        if value is None and key != "clothing":
            return
        item = items.get(value) if isinstance(value, str) else None
        if item and item["slot"] == key:
            if value not in unlocked:
                raise LockedCosmetic("This item is still locked")
            return
    raise ValueError("Invalid appearance option")


def _apply_patch(record: dict, patch: dict, config: dict, items: dict, unlocked: set) -> None:
    if patch.keys() - {"appearance", "seen"}:
        raise ValueError("Unsupported character field")
    if "appearance" in patch:
        appearance = patch["appearance"]
        if not isinstance(appearance, dict):
            raise ValueError("Invalid appearance")
        for key, value in appearance.items():
            _validate_choice(key, value, config["options"], items, unlocked)
        record["appearance"].update(appearance)
        record["customized"] = True
    if "seen" in patch:
        seen = patch["seen"]
        if not isinstance(seen, list) or any(not isinstance(i, str) or i not in unlocked for i in seen):
            raise ValueError("Invalid seen items")
        record["seen"] = sorted(set(record["seen"]).union(seen))


def reconcile(u: dict, settings: dict, config: dict, *, progress: dict | None = None,
              patch: dict | None = None, granted_level: int | None = None) -> tuple[dict, dict]:
    """Return a new saved record and a client view without changing the user."""
    saved = _object(u.get("character"))
    previous = _object(u.get("progress"))
    incoming = progress if progress is not None else previous
    if not incoming.get("demoMode"):
        progression = _progression(incoming, settings)
    elif not previous.get("demoMode"):
        progression = _progression(previous, settings)
    else:
        progression = {**_progression({}, settings), **saved.get("progression", {})}
        if granted_level is not None:
            progression["level"] = granted_level

    items = {item["id"]: item for item in config["items"]}
    requirements = {i: _requirement(item["requirement"], progression) for i, item in items.items()
                    if "requirement" in item}
    earned = set(saved.get("earned", []))
    earned.update(i for i, r in requirements.items() if r["current"] >= r["target"])
    unlocked = {i for i in items if i not in requirements or i in earned}

    appearance = dict(config["defaults"])
    for key, value in saved.get("appearance", {}).items():
        try:
            _validate_choice(key, value, config["options"], items, unlocked)
        except ValueError:
            continue
        appearance[key] = value
    record = {
        "appearance": appearance,
        "customized": bool(saved.get("customized", False)),
        "earned": sorted(earned),
        "seen": list(saved.get("seen", [])),
        "progression": progression,
        "revision": saved.get("revision", 0),
    }
    if patch is not None:
        _apply_patch(record, patch, config, items, unlocked)
    if record != saved:
        record["revision"] += 1
    view = {
        "appearance": record["appearance"],
        "customized": record["customized"],
        "unlocked": [i for i in items if i in unlocked],
        "newItems": [i for i in items if i in earned and i not in record["seen"]],
        "requirements": requirements,
        "revision": record["revision"],
    }
    return record, view
