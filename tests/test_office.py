import sys
import tempfile
import unittest
from concurrent.futures import ThreadPoolExecutor
from contextlib import ExitStack
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))
import character
import office
import store
from users import Users


class OfficeTests(unittest.TestCase):
    def setUp(self):
        contexts = ExitStack()
        self.addCleanup(contexts.close)
        directory = contexts.enter_context(tempfile.TemporaryDirectory())
        contexts.enter_context(patch.object(store, "STORE", Path(directory) / "store.json"))
        self.db = store.Store()
        self.users = Users(self.db)
        self.user = self.users.login("test-office-learner")
        self.config = office.catalog()
        self.upgrades = sorted((item for item in self.config["items"] if item["price"]), key=lambda item: item["price"])
        self.item = self.upgrades[0]

    def save(self, budget, saved_at, **extra):
        self.users.save_progress(self.user, {
            "savedAt": saved_at, "res": {"budget": budget, "reputation": 11, "productivity": 13},
            "xp": 80, **extra,
        })

    def change(self, action, item):
        return self.users.office_for(self.user, {"action": action, "item": item["id"]})

    def test_purchase_replay_switch_and_restore(self):
        starter = self.users.office_for(self.user)
        self.assertEqual(starter["equipped"], self.config["defaults"])
        self.assertEqual(starter["personalEquipped"], starter["equipped"])
        self.assertEqual(set(starter["owned"]), set(self.config["defaults"].values()))
        self.assertEqual(starter["personalOwned"], starter["owned"])
        self.assertEqual(starter["personalLevel"], 1)
        self.assertEqual(starter["balance"], self.db.settings()["resources"]["start"]["budget"])
        price = self.item["price"]
        self.save(price + 3, 10)
        purchased = self.change("buy", self.item)
        self.assertEqual(purchased["balance"], 3)
        self.assertEqual(purchased["spent"], price)
        self.assertEqual(purchased["equipped"][self.item["slot"]], self.item["id"])
        self.assertEqual(purchased["personalEquipped"], starter["personalEquipped"])
        self.assertIn(self.item["id"], purchased["owned"])
        self.assertEqual(self.user["progress"]["res"], {"budget": 3, "reputation": 11, "productivity": 13})
        self.assertEqual(self.user["progress"]["xp"], 80)
        self.assertEqual(self.change("buy", self.item), purchased)
        basic = {"id": self.config["defaults"][self.item["slot"]]}
        switched = self.change("equip", basic)
        self.assertEqual(switched["bonuses"], starter["bonuses"])
        self.assertEqual(self.change("buy", self.item), switched)
        restored_users = Users(store.Store())
        restored = restored_users.office_for(restored_users.by_token(self.user["token"]))
        self.assertEqual(restored, switched)
        self.assertEqual(self.change("equip", self.item)["balance"], 3)

    def test_rejects_insufficient_budget_and_unowned_or_invalid_items(self):
        self.save(self.item["price"] - 1, 10, xp=0)
        before = self.users.office_for(self.user)
        for action, item, code in (
            ("buy", self.item, "insufficient_budget"),
            ("equip", self.item, "not_owned"),
            ("personal_equip", self.item, "furniture_locked"),
            ("buy", {"id": "missing"}, "invalid_item"),
        ):
            with self.subTest(action=action, code=code):
                with self.assertRaises(office.OfficeError) as error:
                    self.change(action, item)
                self.assertEqual(error.exception.code, code)
                self.assertEqual(self.users.office_for(self.user), before)
        with self.assertRaises(office.OfficeError) as error:
            self.users.office_for(self.user, {"action": "buy", "item": self.item["id"], "price": 0})
        self.assertEqual(error.exception.code, "invalid_item")
        self.assertEqual(self.users.office_for(self.user), before)

    def test_existing_office_loadout_migrates_on_first_change(self):
        legacy_loadout = {
            "desk": "desk-executive", "chair": "chair-executive", "computer": "computer-elite",
            "monitor": "monitor-ultrawide", "lighting": "lighting-studio", "plants": "plants-monstera",
            "shelves": "shelves-cabinet", "decor": "decor-gallery", "floor": "floor-parquet",
            "walls": "walls-panels", "sofa": "sofa-leather",
        }
        for action, item_id, cost in (("buy", "chair-mesh", 7), ("equip", "chair-stool", 0)):
            with self.subTest(action=action):
                old_user = self.users.login(f"legacy-{action}")
                old_user["office"] = {
                    "purchases": list(legacy_loadout.values()), "equipped": legacy_loadout,
                    "spent": 301, "revision": 15,
                }
                old_user["progress"] = {
                    "res": {"budget": 18, "productivity": 23, "reputation": 11},
                    "officeSpent": 301, "xp": 80,
                }
                self.db._save()
                loaded = Users(store.Store())
                user = loaded.by_token(old_user["token"])
                before = loaded.office_for(user)
                self.assertEqual(loaded.office_for(user), before)
                self.assertEqual(before["equipped"], legacy_loadout)
                self.assertEqual(before["personalEquipped"], legacy_loadout)
                self.assertTrue(set(legacy_loadout.values()).issubset(before["personalOwned"]))
                self.assertEqual(before["bonuses"], {"productivity": 87, "reputation": 71})
                self.assertEqual(before["balance"], 18)
                self.assertNotIn("personal", user["office"])

                patch = {"action": action, "item": item_id}
                changed = loaded.office_for(user, patch)
                self.assertEqual(changed["equipped"], {**legacy_loadout, "chair": item_id})
                self.assertEqual(changed["personalEquipped"], legacy_loadout)
                self.assertTrue(set(legacy_loadout.values()).issubset(changed["owned"]))
                self.assertEqual(changed["balance"], 18 - cost)
                self.assertEqual(changed["spent"], 301 + cost)
                self.assertEqual(changed["revision"], before["revision"] + 1)
                self.assertEqual(loaded.office_for(user, patch), changed)
                restored = Users(store.Store())
                self.assertEqual(restored.office_for(restored.by_token(user["token"])), changed)
                self.assertEqual(user["progress"]["xp"], 80)

    def test_personal_appearance_keeps_company_equipment_and_bonuses(self):
        threshold = character.xp_for_level(self.item["personalLevel"], self.db.settings())
        self.save(self.item["price"] + 3, 10, xp=threshold)
        company = self.change("buy", self.item)
        manager = self.change("personal_equip", self.item)
        separate = {"personalEquipped": {**company["personalEquipped"], self.item["slot"]: self.item["id"]}}
        self.assertEqual(manager, {**company, **separate, "revision": company["revision"] + 1})
        self.assertEqual(self.change("personal_equip", self.item), manager)
        starter = {"id": self.config["defaults"][self.item["slot"]]}
        switched_company = self.change("equip", starter)
        self.assertEqual(switched_company["personalEquipped"], separate["personalEquipped"])
        self.assertEqual(switched_company["bonuses"], {"productivity": 0, "reputation": 0})

    def test_company_purchase_cannot_bypass_furniture_level(self):
        requirement = self.item["personalLevel"]
        threshold = character.xp_for_level(requirement, self.db.settings())
        self.save(self.item["price"] + 3, 10, xp=threshold - 1)
        company = self.change("buy", self.item)
        self.assertIn(self.item["id"], company["owned"])
        self.assertNotIn(self.item["id"], company["personalOwned"])
        with self.assertRaises(office.OfficeError) as error:
            self.change("personal_equip", self.item)
        self.assertEqual((error.exception.code, error.exception.status), ("furniture_locked", 409))

        self.save(company["balance"], 11, xp=threshold, officeSpent=company["spent"])
        unlocked = self.users.office_for(self.user)
        self.assertEqual(unlocked["personalLevel"], requirement)
        self.assertIn(self.item["id"], unlocked["personalOwned"])
        self.assertGreater(unlocked["revision"], company["revision"])
        furnished = self.change("personal_equip", self.item)
        self.assertEqual(furnished["personalEquipped"][self.item["slot"]], self.item["id"])
        for key in ("balance", "spent", "equipped", "bonuses", "owned"):
            self.assertEqual(furnished[key], company[key])

    def test_cosmetic_furniture_does_not_need_a_company_purchase(self):
        threshold = character.xp_for_level(self.item["personalLevel"], self.db.settings())
        self.save(5, 10, xp=threshold)
        before = self.users.office_for(self.user)
        self.assertNotIn(self.item["id"], before["owned"])
        self.assertIn(self.item["id"], before["personalOwned"])
        furnished = self.change("personal_equip", self.item)
        self.assertEqual(furnished["personalEquipped"][self.item["slot"]], self.item["id"])
        self.assertEqual(furnished["bonuses"], {"productivity": 0, "reputation": 0})
        self.assertEqual(furnished["balance"], 5)
        self.assertEqual(furnished["spent"], 0)
        with self.assertRaises(office.OfficeError) as error:
            self.change("equip", self.item)
        self.assertEqual(error.exception.code, "not_owned")

    def test_demo_cannot_unlock_furniture_and_earned_furniture_survives_reset(self):
        self.save(5, 10, xp=0)
        self.save(35, 11, xp=10_000, demoMode=True)
        demo = self.users.office_for(self.user)
        self.assertEqual(demo["personalLevel"], 1)
        self.assertNotIn(self.item["id"], demo["personalOwned"])
        self.users.grant(self.user["id"], 2, None, self.db.settings())
        real_grant = self.users.office_for(self.user)
        self.assertEqual(real_grant["personalLevel"], 2)
        self.assertIn(self.item["id"], real_grant["personalOwned"])
        entitled = self.change("personal_equip", self.item)

        self.save(5, 12, xp=0)
        restored_users = Users(store.Store())
        restored = restored_users.office_for(restored_users.by_token(self.user["token"]))
        self.assertEqual(restored["personalLevel"], 1)
        self.assertEqual(restored["personalOwned"], entitled["personalOwned"])
        self.assertEqual(restored["personalEquipped"], entitled["personalEquipped"])

    def test_legacy_personal_collection_is_migrated_without_spending(self):
        layout = {**self.config["defaults"], "chair": "chair-executive"}
        self.user["office"] = {"purchases": ["chair-executive", "walls-panels"], "personal": layout}
        self.user["progress"] = {"res": {"budget": 18}, "xp": 0}
        initial = self.users.office_for(self.user)
        self.assertEqual(initial["personalEquipped"], layout)
        self.assertIn("walls-panels", initial["personalOwned"])
        self.assertEqual(initial["balance"], 18)
        self.assertEqual(self.users.office_for(self.user), initial)
        edited = self.change("personal_equip", {"id": "walls-panels"})
        self.assertEqual(edited["personalEquipped"]["walls"], "walls-panels")
        self.assertEqual(edited["equipped"], initial["equipped"])
        self.assertEqual(edited["balance"], 18)

    def test_existing_progress_is_backfilled_before_a_reset(self):
        threshold = character.xp_for_level(self.item["personalLevel"], self.db.settings())
        self.user["progress"] = {"savedAt": 9, "res": {"budget": 18}, "xp": threshold}
        self.save(5, 10, xp=0)
        restored = self.users.office_for(self.user)
        self.assertEqual(restored["personalLevel"], 1)
        self.assertIn(self.item["id"], restored["personalOwned"])
        self.assertNotIn(self.item["id"], restored["owned"])
        self.assertEqual(restored["balance"], 5)

    def test_in_flight_saves_apply_spend_once_and_ownership_survives_reset(self):
        price = self.item["price"]
        self.save(price + 5, 10)
        before = self.users.office_for(self.user)
        purchased = self.change("buy", self.item)
        self.assertGreater(purchased["revision"], before["revision"])
        self.save(price + 4, 9)
        self.assertEqual(self.users.office_for(self.user), purchased)
        self.save(price + 8, 11)
        reconciled = self.users.office_for(self.user)
        self.assertEqual(reconciled["balance"], 8)
        self.assertGreater(reconciled["revision"], purchased["revision"])
        self.assertEqual(self.user["progress"]["officeSpent"], price)
        self.save(8, 12, officeSpent=price)
        self.assertEqual(self.users.office_for(self.user), reconciled)
        with self.assertRaises(office.OfficeError):
            self.save(8, 13, officeSpent=price + 1)
        self.assertEqual(self.users.office_for(self.user), reconciled)
        self.users.save_progress(self.user, {
            "savedAt": 14, "res": {"budget": 5}, "officeSpent": price,
            "office": {"purchases": ["bogus"]},
        })
        reset = self.users.office_for(self.user)
        self.assertEqual(reset["balance"], 5)
        self.assertEqual(reset["owned"], purchased["owned"])
        self.assertEqual(reset["equipped"], purchased["equipped"])
        self.assertNotIn("office", self.user["progress"])

    def test_concurrent_purchases_cannot_overspend(self):
        first, second = self.upgrades[:2]
        self.save(max(first["price"], second["price"]), 10)

        def purchase(item):
            try:
                self.change("buy", item)
                return "bought"
            except office.OfficeError as error:
                return error.code

        with ThreadPoolExecutor(max_workers=2) as threads:
            result = list(threads.map(purchase, [first, second]))
        self.assertCountEqual(result, ["bought", "insufficient_budget"])
        view = self.users.office_for(self.user)
        self.assertGreaterEqual(view["balance"], 0)
        self.assertEqual(sum(item["id"] in view["owned"] for item in (first, second)), 1)

    def test_failed_write_does_not_leave_partial_purchase(self):
        self.save(self.item["price"], 10)
        before = self.users.office_for(self.user)
        with patch.object(self.db, "_save", side_effect=OSError("test write failure")):
            with self.assertRaises(OSError):
                self.change("buy", self.item)
        self.assertEqual(self.users.office_for(self.user), before)
        self.assertEqual(self.user["progress"]["res"]["budget"], self.item["price"])

    def test_demo_budget_cannot_buy_permanent_gear(self):
        self.save(self.item["price"] * 2, 10, demoMode=True)
        before = self.users.office_for(self.user)
        with self.assertRaises(office.OfficeError) as error:
            self.change("buy", self.item)
        self.assertEqual(error.exception.code, "demo_budget")
        self.assertEqual(self.users.office_for(self.user), before)

    def test_catalog_bounds_for_every_loadout(self):
        ids = {item["id"] for item in self.config["items"]}
        self.assertEqual(len(ids), len(self.config["items"]))
        groups = {}
        for item in self.config["items"]:
            groups.setdefault(item["slot"], []).append(item)
        self.assertEqual(set(groups), set(self.config["defaults"]))
        self.assertCountEqual([slot for area in self.config["areas"] for slot in area["slots"]], list(groups))
        for slot, group in groups.items():
            self.assertEqual([item["id"] for item in group if not item["price"]], [self.config["defaults"][slot]])
            for item in group:
                self.assertIs(type(item["price"]), int)
                self.assertGreaterEqual(item["price"], 0)
                self.assertLessEqual(item["price"], 100)
                for stat, bonus in item["bonuses"].items():
                    self.assertIn(stat, office.BONUS_STATS)
                    self.assertIs(type(bonus), int)
                    self.assertTrue(0 <= bonus <= 30)
        for stat in office.BONUS_STATS:
            strongest = {
                slot: max(items, key=lambda item: item["bonuses"].get(stat, 0))["id"]
                for slot, items in groups.items()
            }
            raw = sum(item["bonuses"].get(stat, 0) for item in self.config["items"] if item["id"] in strongest.values())
            limit = self.config["limits"][stat]
            config_user = {"office": {"purchases": list(ids), "equipped": strongest}}
            view = office.snapshot(config_user, self.db.settings(), self.config)
            self.assertEqual(view["bonuses"][stat], min(raw, limit))
            self.assertLessEqual(view["bonuses"][stat], 100)
            capped = {**self.config, "limits": {**self.config["limits"], stat: 1}}
            self.assertEqual(office.snapshot(config_user, self.db.settings(), capped)["bonuses"][stat], 1)
