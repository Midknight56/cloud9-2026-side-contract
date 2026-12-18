import tempfile
import unittest
from pathlib import Path

from prepare.reader import load_series, read_feed, read_format
from prepare.tests.fixture import game_events, start_game, team, team_action, undo_action, undo_start, winner, write_fixture


class ReaderTests(unittest.TestCase):
    def test_reads_series_format(self):
        for series_format, expected in (("best-of-5", 5), ("best-of-1", 1), (None, None), ("regular", None)):
            with self.subTest(series_format=series_format), tempfile.TemporaryDirectory() as temporary:
                root = Path(temporary)
                write_fixture(
                    root,
                    [{"series_id": "s1", "event": "Test League - Split 1 2026"}],
                    {"s1": []},
                    series_format=series_format,
                )
                feed_path = root / "lol" / "events_s1_grid.jsonl.zst"
                self.assertEqual(read_format(feed_path), expected)

    def test_merges_early_drafts_and_drops_undo_incomplete_and_bad_side_games(self):
        blue = team("blue-id", "Blue Team", "blue")
        red = team("red-id", "Red Team", "red")
        actions = [("blue", "ban", f"Ban{index}") for index in range(10)] + [
            ("red", "pick", f"Pick{index}") for index in range(10)
        ]
        events = [{"type": "grid-started-feed"}]
        events.extend(game_events("good", blue, red, actions, number=2, patch="16.7", winner_id="blue-id"))
        events.append({"type": "grid-started-feed"})
        events.append(start_game("good", 2, "16.8", [blue, red]))

        incomplete = [("blue", "pick", f"Short{index}") for index in range(20)]
        events.extend(team_action("short", blue, kind, champion) for _, kind, champion in incomplete)
        events.append(undo_action("short", blue, "pick", "Short19"))
        events.append(start_game("short", 3, "16.8", [blue, red]))

        events.append(start_game("undone", 4, "16.9", [blue, red]))
        events.append(undo_start("undone"))

        invalid_sides = [("blue", "pick", f"Side{index}") for index in range(20)]
        events.extend(team_action("bad-sides", blue, kind, champion) for _, kind, champion in invalid_sides)
        events.append(
            start_game(
                "bad-sides",
                5,
                "16.10",
                [blue, {"id": "red-id", "name": "Red Team", "side": "blue"}],
            )
        )
        events.append({"type": "irrelevant-event"})

        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            write_fixture(
                root,
                [{"series_id": "s1", "event": "Test League - Split 1 2026"}],
                {"s1": events},
            )
            games, counts = read_feed(root / "lol" / "events_s1_grid.jsonl.zst")
            loaded, report = load_series(root, workers=1)

        self.assertIn("good", games)
        self.assertEqual(len(games["good"]["actions"]), 20)
        self.assertEqual(games["good"]["number"], 2)
        self.assertEqual(games["good"]["patch"], "16.8")
        self.assertEqual(games["good"]["teams"], [blue, red])
        self.assertEqual(games["good"]["actions"][0], ("blue-id", "ban", "Ban0"))
        self.assertNotIn("short", games)
        self.assertNotIn("undone", games)
        self.assertNotIn("bad-sides", games)
        self.assertEqual(counts["dropped_incomplete"], 1)
        self.assertEqual(counts["dropped_undone"], 1)
        self.assertEqual(counts["dropped_invalid_sides"], 1)
        self.assertEqual(len(loaded), 1)
        self.assertEqual(len(loaded[0]["games"]), 1)
        self.assertEqual(report, counts)


if __name__ == "__main__":
    unittest.main()