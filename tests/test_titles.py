import sys, pathlib, unittest
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1] / "src"))
from users import Users  # noqa: E402

SETTINGS = {"achievements": [{"id": "deep-diver", "rarity": "epic", "title": {"en": "Deep Diver", "cs": "Ponor"}}]}


class TitleTest(unittest.TestCase):
    def test_title_only_when_earned(self):
        p = {"profile": {"title": "deep-diver"}, "achievements": {"deep-diver": 1}}
        self.assertEqual(Users._title(p, SETTINGS), {"en": "Deep Diver", "cs": "Ponor", "rarity": "epic"})
        self.assertIsNone(Users._title({"profile": {"title": "deep-diver"}, "achievements": {}}, SETTINGS))
        self.assertIsNone(Users._title({"profile": {}}, SETTINGS))
        self.assertIsNone(Users._title({"profile": {"title": "unknown"}, "achievements": {"unknown": 1}}, SETTINGS))


if __name__ == "__main__":
    unittest.main()
