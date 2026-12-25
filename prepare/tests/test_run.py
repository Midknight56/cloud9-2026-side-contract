import copy
import json
import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from prepare import run
from prepare.reader import load_series
from prepare.tests.fixture import game_events, hand_draft, roster_row, team, write_fixture


class RunTests(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory()
        self.root = Path(self.temporary.name)
        self.data = self.root / "starter-data"
        blue = team("blue-id", "Blue Team", "blue")
        red = team("red-id", "Red Team", "red")
        actions = hand_draft(blue, red, "blue", "Ace")
        events = game_events("g1", blue, red, actions, winner_id="blue-id")
        rosters = []
        for team_info, lane in ((blue, "Blue"), (red, "Red")):
            for index in range(5):
                champion = f"{lane}Champion{index}"
                rosters.append(roster_row("s1", "g1", 1, team_info, f"{lane}Player{index}", champion))
        write_fixture(
            self.data,
            [{"series_id": "s1", "event": "Test League - Split 1 2026"}],
            {"s1": events},
            rosters,
        )
        self.output = self.root / "output"
        self.output.mkdir()
        self.league_path = self.output / "league.json"
        self.notice_path = self.output / "DATA-NOTICE.md"

    def tearDown(self):
        self.temporary.cleanup()

    def test_writes_stable_compact_data_and_fills_notice(self):
        with patch.dict(os.environ, {"STL_DATA_DIR": str(self.data)}), patch.object(
            run, "LEAGUE_PATH", self.league_path
        ), patch.object(run, "NOTICE_PATH", self.notice_path):
            run.main()
            first = self.league_path.read_bytes()
            first_notice = self.notice_path.read_bytes()
            run.main()
            second = self.league_path.read_bytes()
            second_notice = self.notice_path.read_bytes()

        self.assertEqual(first, second)
        self.assertEqual(first_notice, second_notice)
        decoded = json.loads(first)
        self.assertEqual(decoded["version"], 1)
        self.assertEqual(len(decoded["series"]), 1)
        self.assertEqual(len(decoded["series"][0]["g"]), 1)
        self.assertNotIn("id", decoded["series"][0])
        self.assertNotIn("id", decoded["series"][0]["g"][0])
        self.assertTrue(all(not isinstance(name, dict) or "id" not in name for name in decoded["teams"]))
        self.assertEqual(decoded["events"][0], {"name": "Test League - Split 1 2026", "league": "Test League", "year": 2026, "split": "Split 1"})
        self.assertEqual(decoded["series"][0]["g"][0]["f"], "b")
        self.assertEqual(len(decoded["series"][0]["g"][0]["a"]), 20)
        self.assertEqual(decoded["roleCheck"], {"checked": 0, "matched": 0})
        self.assertEqual(run._champion_id("K'Sante"), "ksante")
        self.assertEqual(run._champion_id("Jarvan IV"), "jarvan-iv")
        self.assertEqual(run._champion_id("Nunu & Willump"), "nunu-willump")
        self.assertNotIn("{{", self.notice_path.read_text(encoding="utf-8"))
        self.assertIn("Series: 1.", self.notice_path.read_text(encoding="utf-8"))
        self.assertIn("Games: 1 complete drafts.", self.notice_path.read_text(encoding="utf-8"))
        self.assertIn("Skipped: 0 games with a partial draft.", self.notice_path.read_text(encoding="utf-8"))

    def test_refuses_unset_or_repo_internal_data_directory(self):
        with patch.dict(os.environ, {}, clear=True):
            with self.assertRaisesRegex(ValueError, "STL_DATA_DIR"):
                run.main()
        with patch.dict(os.environ, {"STL_DATA_DIR": str(Path(run.ROOT) / "src")}):
            with self.assertRaisesRegex(ValueError, "inside this repository"):
                run.main()

    def test_a_game_under_a_placeholder_name_goes_to_its_real_team(self):
        series, _ = load_series(self.data, workers=1)
        second = copy.deepcopy(series[0])
        second["id"], second["games"][0]["id"] = "s2", "g2"
        names = {"blue-id": "TBD-1", "red-id": "Red Team"}
        for team_info in series[0]["games"][0]["teams"]:
            team_info["name"] = names[team_info["id"]]
        real = next(item for item in second["games"][0]["teams"] if item["id"] == "blue-id")
        real["id"], real["name"] = "lev-id", "LEVIATÁN"
        actions = second["games"][0]["actions"]
        second["games"][0]["actions"] = [("lev-id" if tid == "blue-id" else tid, kind, name) for tid, kind, name in actions]
        second["games"][0]["winner"] = "lev-id"

        league = run._assemble([*series, second], self.data)

        self.assertEqual(league["teams"], ["LEVIATÁN", "Red Team"])
        self.assertEqual([game["w"] for item in league["series"] for game in item["g"]], [0, 0])

    def test_rejects_colliding_champion_ids(self):
        series, _ = load_series(self.data, workers=1)
        actions = series[0]["games"][0]["actions"]
        actions[0] = (actions[0][0], actions[0][1], "Frost/Ash")
        actions[1] = (actions[1][0], actions[1][1], "Frost Ash")
        with self.assertRaisesRegex(ValueError, "Champion id collision"):
            run._assemble(series, self.data)


if __name__ == "__main__":
    unittest.main()