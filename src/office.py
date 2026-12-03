"""Company investments and cosmetic furniture for the manager's office."""

from __future__ import annotations

import math

import character
import store

BONUS_STATS = ("productivity", "reputation")


class OfficeError(ValueError):
    def __init__(self, code: str, message: str, status: int = 400) -> None:
        super().__init__(message)
        self.code = code
        self.status = status


def catalog() -> dict:
    return store._read_json(store.CONFIG / "office.json", {})


def balance(progress: dict, settings: dict) -> int | float:
    start = settings.get("resources", {}).get("start", {}).get("budget", 5)
    resources = progress.get("res")
    value = resources.get("budget", start) if isinstance(resources, dict) else start
    valid = type(value) is int or (type(value) is float and math.isfinite(value))
    return max(0, value) if valid else 0


def _loadout(defaults: dict, selections: dict, owned: set, items: dict) -> dict:
    equipped = dict(defaults)
    for slot, item_id in selections.items():
        if slot in defaults and item_id in owned and items.get(item_id, {}).get("slot") == slot:
            equipped[slot] = item_id
    return equipped


def reconcile_personal(user: dict, settings: dict, config: dict, *, progress: dict | None = None,
                       granted_level: int | None = None) -> dict:
    """Keep earned furniture and migrate the prior purchase-based collection once."""
    record = user.get("office") or {}
    previous = user.get("progress") or {}
    if previous.get("demoMode"):
        real = (user.get("character") or {}).get("progression", {})
        old_level = real.get("level", record.get("personalLevel", 1))
    else:
        old_level = character.level_of(max(0, character.number(previous.get("xp"))), settings)
    if granted_level is not None:
        level = granted_level
    elif progress is None or progress.get("demoMode"):
        level = old_level
    else:
        level = character.level_of(max(0, character.number(progress.get("xp"))), settings)

    starters = set(config.get("defaults", {}).values())
    earned = set(record.get("personalEarned", record.get("purchases", [])))
    highest = max(old_level, level)
    earned.update(item["id"] for item in config.get("items", []) if item.get("personalLevel", 1) <= highest)
    updated = {**record, "personalEarned": sorted(earned - starters), "personalLevel": level}
    if updated != record:
        updated["revision"] = record.get("revision", 0) + 1
    return updated


def snapshot(user: dict, settings: dict, config: dict) -> dict:
    record = user.get("office") or {}
    items = {item["id"]: item for item in config.get("items", [])}
    defaults = config.get("defaults", {})
    owned = set(defaults.values()) | set(record.get("purchases", []))
    personal_owned = set(defaults.values()) | set(record.get("personalEarned", record.get("purchases", [])))
    selections = record.get("equipped", {})
    equipped = _loadout(defaults, selections, owned, items)
    personal = _loadout(defaults, record.get("personal", selections), personal_owned, items)
    bonuses = {
        stat: min(config.get("limits", {}).get(stat, 0), sum(
            items[item_id].get("bonuses", {}).get(stat, 0) for item_id in equipped.values()
        ))
        for stat in BONUS_STATS
    }
    return {
        "owned": [item_id for item_id in items if item_id in owned],
        "equipped": equipped,
        "personalEquipped": personal,
        "personalOwned": [item_id for item_id in items if item_id in personal_owned],
        "personalLevel": record.get("personalLevel", 1),
        "bonuses": bonuses,
        "balance": balance(user.get("progress") or {}, settings),
        "spent": record.get("spent", 0),
        "revision": record.get("revision", 0),
    }


def apply_purchase_spend(progress: dict, user: dict, settings: dict) -> None:
    """Rebase a progress snapshot that has yet to account for a purchase."""
    spent = (user.get("office") or {}).get("spent", 0)
    acknowledged = progress.get("officeSpent", 0)
    if type(acknowledged) is not int or not 0 <= acknowledged <= spent:
        raise OfficeError("invalid_progress", "Invalid office spending snapshot")
    if isinstance(progress.get("res"), dict) or spent:
        resources = progress.get("res")
        resources = resources if isinstance(resources, dict) else {}
        progress["res"] = {**resources, "budget": max(0, balance(progress, settings) - (spent - acknowledged))}
    progress["officeSpent"] = spent


def change(user: dict, settings: dict, config: dict, data: dict) -> dict:
    """Prepare an inventory and Budget update. The caller saves both together."""
    action, item_id = data.get("action"), data.get("item")
    if set(data) != {"action", "item"} or action not in ("buy", "equip", "personal_equip"):
        raise OfficeError("invalid_item", "Choose an office item and a valid action")
    item = next((item for item in config.get("items", []) if item["id"] == item_id), None)
    if not item:
        raise OfficeError("invalid_item", "Unknown office item")
    current = snapshot(user, settings, config)
    already_owned = item_id in current["owned"]
    slot = item["slot"]
    record = user.get("office") or {}
    loadout = current["personalEquipped"] if action == "personal_equip" else current["equipped"]
    updates = {}
    if action == "buy":
        if already_owned:
            return updates
        progress = user.get("progress") or {}
        if progress.get("demoMode"):
            raise OfficeError("demo_budget", "Demo Budget cannot buy permanent upgrades", 409)
        price = item["price"]
        if current["balance"] < price:
            raise OfficeError("insufficient_budget", "You need more Budget for this item", 409)
        current["spent"] += price
        current["balance"] -= price
        record = {**record, "purchases": [*record.get("purchases", []), item_id]}
        resources = progress.get("res")
        resources = resources if isinstance(resources, dict) else {}
        updates["progress"] = {
            **progress,
            "res": {**resources, "budget": current["balance"]},
            "officeSpent": current["spent"],
        }
    elif action == "personal_equip" and item_id not in current["personalOwned"]:
        raise OfficeError("furniture_locked", "Reach the required level to place this furniture", 409)
    elif action == "equip" and not already_owned:
        raise OfficeError("not_owned", "Buy this item before equipping it", 409)
    elif loadout.get(slot) == item_id:
        return updates
    # Keep the original office layout when the legacy inventory first changes.
    loadout[slot] = item_id
    updates["office"] = {
        **record,
        "equipped": current["equipped"],
        "personal": current["personalEquipped"],
        "spent": current["spent"],
        "revision": current["revision"] + 1,
    }
    return updates
