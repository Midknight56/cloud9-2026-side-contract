import unittest

from prepare.facts import build_facts
from prepare.tests.fixture import serialized_series, team


class FactsTests(unittest.TestCase):
    def test_hand_counted_facts_and_panel_draft_opens(self):
        a = team("A", "Alpha", "blue")
        b = team("B", "Beta", "red")
        c = team("C", "Cinder", "blue")
        d = team("D", "Delta", "red")
        e = team("E", "Elm", "blue")
        f = team("F", "Fern", "red")
        series = [
            serialized_series(
                "lcs-1",
                "LCS - Split 1 2026",
                [
                    (1, a, b, "blue", "B", "Ace", 1),
                    (2, b, a, "red", None, "Ace", 0),
                ],
            ),
            serialized_series(
                "lec-1",
                "LEC - Spring 2026",
                [
                    (1, c, d, "red", "C", "CinderFirst", 0),
                    (2, d, c, "blue", "D", "DeltaFirst", 0),
                ],
            ),
            serialized_series(
                "lec-2",
                "LEC - Winter 2025",
                [
                    (1, e, f, "blue", "E", "ElmFirst", 0),
                    (2, f, e, "blue", "E", "FernFirst", 0),
                ],
            ),
        ]
        team_names = sorted({entry["name"] for series_item in series for game in series_item["games"] for entry in game["teams"]})
        champion_names = sorted(
            {action[2] for series_item in series for game in series_item["games"] for action in game["actions"]}
        )
        team_index = {name: index for index, name in enumerate(team_names)}
        champion_index = {name: index for index, name in enumerate(champion_names)}

        facts, panels = build_facts(series, team_index, champion_index)

        self.assertEqual(
            facts["firstPickSide"],
            [
                {"league": "LCS", "year": 2026, "blue": 1, "red": 1},
                {"league": "LEC", "year": 2025, "blue": 2, "red": 0},
                {"league": "LEC", "year": 2026, "blue": 1, "red": 1},
            ],
        )
        self.assertEqual(
            facts["winByCell"],
            [
                {"league": "LCS", "year": 2026, "cell": "blue-first", "games": 1, "wins": 0},
                {"league": "LCS", "year": 2026, "cell": "blue-second", "games": 1, "wins": 0},
                {"league": "LCS", "year": 2026, "cell": "red-first", "games": 1, "wins": 0},
                {"league": "LCS", "year": 2026, "cell": "red-second", "games": 1, "wins": 1},
                {"league": "LEC", "year": 2025, "cell": "blue-first", "games": 2, "wins": 1},
                {"league": "LEC", "year": 2025, "cell": "red-second", "games": 2, "wins": 1},
                {"league": "LEC", "year": 2026, "cell": "blue-first", "games": 1, "wins": 1},
                {"league": "LEC", "year": 2026, "cell": "blue-second", "games": 1, "wins": 1},
                {"league": "LEC", "year": 2026, "cell": "red-first", "games": 1, "wins": 0},
                {"league": "LEC", "year": 2026, "cell": "red-second", "games": 1, "wins": 0},
            ],
        )
        self.assertEqual(
            facts["afterResult"],
            [
                {"league": "LCS", "year": 2026, "after": "loss", "cell": "red-first", "games": 1, "wins": 0},
                {"league": "LCS", "year": 2026, "after": "win", "cell": "blue-second", "games": 1, "wins": 0},
                {"league": "LEC", "year": 2025, "after": "loss", "cell": "blue-first", "games": 1, "wins": 0},
                {"league": "LEC", "year": 2025, "after": "win", "cell": "red-second", "games": 1, "wins": 1},
                {"league": "LEC", "year": 2026, "after": "loss", "cell": "blue-first", "games": 1, "wins": 1},
                {"league": "LEC", "year": 2026, "after": "win", "cell": "red-second", "games": 1, "wins": 0},
            ],
        )
        alpha_panel = next(panel for panel in panels if panel["team"] == team_index["Alpha"])
        ace = champion_index["Ace"]
        self.assertEqual(alpha_panel["afterLoss"]["red-first"], 1)
        self.assertEqual(alpha_panel["afterWin"]["red-first"], 0)
        self.assertEqual(alpha_panel["firstPicks"], [{"champion": ace, "picks": 2, "open": 1, "games": 2}])
        self.assertEqual(
            alpha_panel["record"],
            [
                {"champion": 0, "games": 2, "picks": 2, "wins": 0, "bannedBy": 0, "bannedAgainst": 0, "firstThreeBans": 0},
                {"champion": 25, "games": 2, "picks": 1, "wins": 0, "bannedBy": 0, "bannedAgainst": 0, "firstThreeBans": 0},
                {"champion": 27, "games": 2, "picks": 1, "wins": 0, "bannedBy": 0, "bannedAgainst": 0, "firstThreeBans": 0},
                {"champion": 28, "games": 2, "picks": 1, "wins": 0, "bannedBy": 0, "bannedAgainst": 0, "firstThreeBans": 0},
                {"champion": 30, "games": 2, "picks": 1, "wins": 0, "bannedBy": 0, "bannedAgainst": 0, "firstThreeBans": 0},
                {"champion": 32, "games": 2, "picks": 1, "wins": 0, "bannedBy": 0, "bannedAgainst": 0, "firstThreeBans": 0},
                {"champion": 34, "games": 2, "picks": 1, "wins": 0, "bannedBy": 0, "bannedAgainst": 0, "firstThreeBans": 0},
                {"champion": 37, "games": 2, "picks": 1, "wins": 0, "bannedBy": 0, "bannedAgainst": 0, "firstThreeBans": 0},
                {"champion": 39, "games": 2, "picks": 1, "wins": 0, "bannedBy": 0, "bannedAgainst": 0, "firstThreeBans": 0},
                {"champion": 41, "games": 2, "picks": 1, "wins": 0, "bannedBy": 0, "bannedAgainst": 0, "firstThreeBans": 0},
                {"champion": 43, "games": 2, "picks": 1, "wins": 0, "bannedBy": 0, "bannedAgainst": 0, "firstThreeBans": 0},
                {"champion": 45, "games": 2, "picks": 1, "wins": 0, "bannedBy": 0, "bannedAgainst": 0, "firstThreeBans": 0},
                {"champion": 47, "games": 2, "picks": 1, "wins": 0, "bannedBy": 0, "bannedAgainst": 0, "firstThreeBans": 0},
                {"champion": 5, "games": 2, "picks": 0, "wins": 0, "bannedBy": 0, "bannedAgainst": 2, "firstThreeBans": 0},
                {"champion": 6, "games": 2, "picks": 0, "wins": 0, "bannedBy": 0, "bannedAgainst": 2, "firstThreeBans": 0},
                {"champion": 7, "games": 2, "picks": 0, "wins": 0, "bannedBy": 0, "bannedAgainst": 2, "firstThreeBans": 0},
                {"champion": 1, "games": 2, "picks": 0, "wins": 0, "bannedBy": 2, "bannedAgainst": 0, "firstThreeBans": 2},
                {"champion": 2, "games": 2, "picks": 0, "wins": 0, "bannedBy": 2, "bannedAgainst": 0, "firstThreeBans": 2},
                {"champion": 3, "games": 2, "picks": 0, "wins": 0, "bannedBy": 2, "bannedAgainst": 0, "firstThreeBans": 2},
                {"champion": 4, "games": 2, "picks": 0, "wins": 0, "bannedBy": 1, "bannedAgainst": 0, "firstThreeBans": 0},
            ],
        )
        self.assertEqual(
            alpha_panel["firstBans"],
            [
                {"champion": champion_index["Ban-A-1"], "times": 2},
                {"champion": champion_index["Ban-A-2"], "times": 2},
                {"champion": champion_index["Ban-A-3"], "times": 2},
            ],
        )


if __name__ == "__main__":
    unittest.main()