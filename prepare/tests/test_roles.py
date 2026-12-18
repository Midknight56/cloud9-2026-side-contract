import unittest

from prepare.roles import ROLES, infer_roles


class RoleTests(unittest.TestCase):
    def test_recovers_fixed_players_and_flex_roles_deterministically(self):
        players = ["top-player", "jungle-player", "mid-player", "bot-player", "support-player"]
        anchors = ["Renekton", "Lee Sin", "Ahri", "Jinx", "Thresh"]
        targets = ["Quartzguard", "Mossrunner", "Glimmerwing", "Emberfox", "Cloudkeeper"]
        team_games = []
        for _ in range(5):
            team_games.append(list(zip(players, anchors)))
        for _ in range(5):
            team_games.append(list(zip(players, targets)))
        for _ in range(2):
            team_games.append(
                list(zip(players, ["Quartzguard", "Mossrunner", "Flexlight", "Emberfox", "Cloudkeeper"]))
            )
            team_games.append(
                list(zip(players, ["Quartzguard", "Mossrunner", "Glimmerwing", "Flexlight", "Cloudkeeper"]))
            )

        first = infer_roles(team_games)
        second = infer_roles(team_games)

        self.assertEqual(first, second)
        self.assertEqual([first[name]["roles"][0] for name in targets], list(ROLES))
        self.assertEqual(first["Flexlight"]["roles"], ["Mid", "Bot"])


if __name__ == "__main__":
    unittest.main()