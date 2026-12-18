import json
import unittest
from pathlib import Path


LEAGUE_PATH = Path(__file__).resolve().parents[2] / "public-data" / "league.json"


@unittest.skipUnless(LEAGUE_PATH.is_file(), "generated league data is not present")
class RealTotalsTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = json.loads(LEAGUE_PATH.read_bytes())

    def test_real_game_and_first_pick_totals(self):
        self.assertEqual(sum(len(series["g"]) for series in self.data["series"]), 1709)
        first_pick = self.data["facts"]["firstPickSide"]
        self.assertEqual(
            sum(row["blue"] for row in first_pick if row["year"] == 2025), 1268
        )
        self.assertEqual(sum(row["red"] for row in first_pick if row["year"] == 2025), 0)
        for league, expected in (("LCS", (66, 139)), ("LEC", (137, 99))):
            rows = [row for row in first_pick if row["league"] == league and row["year"] == 2026]
            self.assertEqual((sum(row["blue"] for row in rows), sum(row["red"] for row in rows)), expected)

    def test_real_cell_results_and_after_loss_totals(self):
        expected_cells = {
            ("LCS", "blue-first"): (66, 40),
            ("LCS", "blue-second"): (139, 80),
            ("LCS", "red-first"): (139, 59),
            ("LCS", "red-second"): (66, 26),
            ("LEC", "blue-first"): (137, 75),
            ("LEC", "blue-second"): (99, 46),
            ("LEC", "red-first"): (99, 53),
            ("LEC", "red-second"): (137, 62),
        }
        rows = self.data["facts"]["winByCell"]
        for (league, cell), expected in expected_cells.items():
            item = next(row for row in rows if row["league"] == league and row["year"] == 2026 and row["cell"] == cell)
            self.assertEqual((item["games"], item["wins"]), expected)
        expected_losses = {
            "LCS": {"red-first": 80, "red-second": 34, "blue-first": 9, "blue-second": 7},
            "LEC": {"red-first": 24, "red-second": 46, "blue-first": 21, "blue-second": 14},
        }
        losses = self.data["facts"]["afterResult"]
        for league, expected in expected_losses.items():
            rows = [row for row in losses if row["league"] == league and row["year"] == 2026 and row["after"] == "loss"]
            self.assertEqual(sum(row["games"] for row in rows), 130 if league == "LCS" else 105)
            self.assertEqual({row["cell"]: row["games"] for row in rows}, expected)

    def test_real_champion_records(self):
        champions = self.data["champions"]
        teams = self.data["teams"]
        for team_name, champion_name, expected in (
            ("Team Liquid Alienware", "Orianna", {"picks": 8}),
            ("LYON", "Varus", {"picks": 6, "bannedAgainst": 23}),
        ):
            panel = next(
                panel
                for panel in self.data["panels"]
                if teams[panel["team"]] == team_name and panel["league"] == "LCS" and panel["year"] == 2026
            )
            record = next(row for row in panel["record"] if champions[row["champion"]]["name"] == champion_name)
            for key, value in expected.items():
                self.assertEqual(record[key], value)

    def test_real_series_lengths_include_known_bo_values(self):
        series = self.data["series"]
        self.assertTrue(all(item["bo"] in (0, 1, 3, 5) for item in series))
        self.assertGreaterEqual(sum(item["bo"] > 0 for item in series), 700)

    def test_held_out_role_check_meets_the_required_threshold(self):
        role_check = self.data["roleCheck"]
        if role_check["checked"]:
            self.assertGreaterEqual(role_check["matched"] * 10, role_check["checked"] * 9)


if __name__ == "__main__":
    unittest.main()