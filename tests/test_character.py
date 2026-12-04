import sys
import tempfile
import unittest
from contextlib import ExitStack
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))
import character
import store
from users import Users


class CharacterTests(unittest.TestCase):
    def setUp(self):
        contexts = ExitStack()
        self.addCleanup(contexts.close)
        directory = contexts.enter_context(tempfile.TemporaryDirectory())
        contexts.enter_context(patch.object(store, "STORE", Path(directory) / "store.json"))
        self.db = store.Store()
        self.users = Users(self.db)
        self.user = self.users.login("test-learner")
        self.catalog = character.catalog()
        self.settings = self.db.settings()
        self.level_item = self.item_for("level")
        self.achievement_item = next(i for i in self.catalog["items"]
                                     if i.get("requirement", {}).get("ids") == ["first-steps"])

    def item_for(self, kind):
        return next(i for i in self.catalog["items"] if i.get("requirement", {}).get("type") == kind)

    def test_customize_unlock_equip_and_restore(self):
        default = self.users.character_for(self.user)
        self.assertFalse(default["customized"])
        self.assertNotIn(self.level_item["id"], default["unlocked"])
        skin = self.catalog["options"]["skin"][-1]["id"]
        view = self.users.character_for(self.user, {"appearance": {"skin": skin}})
        self.assertTrue(view["customized"])
        self.assertEqual(view["appearance"]["skin"], skin)

        xp = character.xp_for_level(self.level_item["requirement"]["target"], self.settings)
        saved = self.users.save_progress(self.user, {"xp": xp, "achievements": {"first-steps": 10}})
        self.assertIn(self.level_item["id"], saved["newItems"])
        self.assertIn(self.achievement_item["id"], saved["newItems"])
        view = self.users.character_for(self.user, {
            "appearance": {self.level_item["slot"]: self.level_item["id"]},
            "seen": [self.level_item["id"], self.level_item["id"]],
        })
        self.assertNotIn(self.level_item["id"], view["newItems"])
        reloaded_users = Users(store.Store())
        reloaded_user = reloaded_users.by_token(self.user["token"])
        restored = reloaded_users.character_for(reloaded_user)
        self.assertEqual(restored, view)
        self.assertEqual(restored["appearance"][self.level_item["slot"]], self.level_item["id"])
        self.assertEqual(restored["appearance"]["skin"], skin)

    def test_locked_or_invalid_patch_has_no_partial_effect(self):
        original = self.users.character_for(self.user)
        skin = self.catalog["options"]["skin"][-1]["id"]
        locked = {self.level_item["slot"]: self.level_item["id"], "skin": skin}
        with self.assertRaises(character.LockedCosmetic):
            self.users.character_for(self.user, {"appearance": locked})
        with self.assertRaises(ValueError):
            self.users.character_for(self.user, {"appearance": {"skin": skin}, "seen": [{}]})
        with self.assertRaises(ValueError):
            self.users.character_for(self.user, {"unlocked": [self.level_item["id"]]})
        with self.assertRaises(ValueError):
            self.users.character_for(self.user, {"appearance": {"clothing": None}})
        saved = self.users.save_progress(self.user, {"character": {"unlocked": [self.level_item["id"]]}})
        self.assertEqual(saved, original)
        self.assertNotIn("character", self.user["progress"])

    def test_backfill_and_demo_preserve_earned_items(self):
        self.user["progress"] = {"savedAt": 3, "achievements": {"first-steps": 10}}
        backfilled = self.users.character_for(self.user)
        self.assertIn(self.achievement_item["id"], backfilled["newItems"])
        same = self.users.character_for(self.user)
        self.assertEqual(same, backfilled)
        demo = self.users.save_progress(self.user, {"savedAt": 4, "xp": 1_000_000, "demoMode": True})
        self.assertEqual(demo, same)

        # A late write must not overwrite progress or grant ownership from its snapshot.
        late = self.users.save_progress(self.user, {"savedAt": 2, "xp": 1_000_000})
        self.assertEqual(late, same)
        self.assertEqual(self.user["progress"]["savedAt"], 4)
        reset = self.users.save_progress(self.user, {"savedAt": 5, "xp": 0})
        self.assertIn(self.achievement_item["id"], reset["unlocked"])

    def test_streak_and_simulation_requirements_use_saved_progress(self):
        streak = self.item_for("streak")
        sims = self.item_for("simulations")
        threshold = streak["requirement"]["target"]
        sim_count = sims["requirement"]["target"]
        progress = {"streak": {"count": 0, "best": threshold - 1},
                    "sims": {str(i): {"passed": i != 0} for i in range(sim_count)}}
        view = self.users.save_progress(self.user, progress)
        self.assertEqual(view["requirements"][streak["id"]], {"current": threshold - 1, "target": threshold})
        self.assertNotIn(sims["id"], view["unlocked"])
        progress["streak"]["best"] += 1
        progress["sims"]["0"]["passed"] = True
        view = self.users.save_progress(self.user, progress)
        self.assertIn(streak["id"], view["newItems"])
        self.assertIn(sims["id"], view["newItems"])


if __name__ == "__main__":
    unittest.main()
