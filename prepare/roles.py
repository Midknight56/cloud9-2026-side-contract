import itertools
import math
from collections import Counter, defaultdict


ROLES = ("Top", "Jungle", "Mid", "Bot", "Support")
SEEDS = {
    "Top": ("Renekton", "Gnar", "Ornn", "Sion", "Malphite", "Camille", "Jax", "Fiora", "Kled", "Garen"),
    "Jungle": ("Lee Sin", "Elise", "Nidalee", "Kindred", "Xin Zhao", "Vi", "Sejuani", "Viego", "Nocturne", "Graves"),
    "Mid": ("Ahri", "Syndra", "Viktor", "Azir", "Orianna", "Cassiopeia", "Zed", "Akali", "Taliyah", "Corki"),
    "Bot": ("Jinx", "Kai'Sa", "Ezreal", "Aphelios", "Zeri", "Caitlyn", "Varus", "Jhin", "Ashe", "Lucian"),
    "Support": ("Nautilus", "Thresh", "Rakan", "Alistar", "Lulu", "Braum", "Leona", "Renata Glasc", "Rell", "Milio"),
}
_SEED_ROLE = {champion: role for role, champions in SEEDS.items() for champion in champions}


def infer_roles(team_games, champion_names=None):
    """Infer deterministic champion roles from five player and champion pairs per team-game."""
    normalized_games = []
    all_champions = set(champion_names or ())
    for team_game in team_games:
        if len(team_game) != 5:
            continue
        pairs = [(str(player), str(champion)) for player, champion in team_game]
        normalized_games.append(pairs)
        all_champions.update(champion for _, champion in pairs)

    priors = {
        champion: [10.0 if _SEED_ROLE.get(champion) == role else 0.1 for role in ROLES]
        if champion in _SEED_ROLE
        else [0.2] * len(ROLES)
        for champion in all_champions
    }
    champion_weights = {
        champion: list(weights) if champion in _SEED_ROLE else [1.0] * len(ROLES)
        for champion, weights in priors.items()
    }
    player_weights = defaultdict(lambda: [1.0] * len(ROLES))
    final_champion_counts = Counter()

    for _ in range(12):
        champion_counts = defaultdict(lambda: [0] * len(ROLES))
        player_counts = defaultdict(lambda: [0] * len(ROLES))
        final_champion_counts = Counter()
        for team_game in normalized_games:
            best_assignment = None
            best_score = float("-inf")
            for assignment in itertools.permutations(range(len(ROLES))):
                terms = []
                for (player, champion), role_index in zip(team_game, assignment):
                    weights = player_weights[player]
                    terms.append(math.log(champion_weights[champion][role_index]))
                    terms.append(math.log(weights[role_index] / sum(weights)))
                score = math.fsum(terms)
                if score > best_score:
                    best_score = score
                    best_assignment = assignment
            for (player, champion), role_index in zip(team_game, best_assignment):
                champion_counts[champion][role_index] += 1
                player_counts[player][role_index] += 1
                final_champion_counts[(champion, role_index)] += 1
        champion_weights = {
            champion: [champion_counts[champion][index] + priors[champion][index] for index in range(len(ROLES))]
            for champion in all_champions
        }
        player_weights = defaultdict(
            lambda: [1.0] * len(ROLES),
            {
                player: [player_counts[player][index] + 1 for index in range(len(ROLES))]
                for player in set(player_counts) | set(player_weights)
            },
        )

    results = {}
    for champion in sorted(all_champions):
        role_games = [final_champion_counts[(champion, index)] for index in range(len(ROLES))]
        games = sum(role_games)
        top_index = max(range(len(ROLES)), key=lambda index: (role_games[index], -index))
        if games < 3:
            selected = [top_index]
        else:
            selected = [
                index
                for index in range(len(ROLES))
                if role_games[index] >= 2 and role_games[index] / games >= 0.2
            ]
            if not selected:
                selected = [top_index]
            selected.sort(key=lambda index: (-role_games[index], index))
        results[champion] = {
            "games": games,
            "roleGames": {role: role_games[index] for index, role in enumerate(ROLES)},
            "roles": [ROLES[index] for index in selected],
        }
    return results