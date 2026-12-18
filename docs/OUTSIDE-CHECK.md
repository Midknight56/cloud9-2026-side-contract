# Outside check

Source: the public Leaguepedia record, table PicksAndBansS7, read through https://lol.fandom.com/api.php. Other people wrote it.

Which games: every LCS and LEC 2026 game in `public-data/league.json` (LCS Promotion left out, the wiki pages used here do not cover it), sorted by the SHA-256 of the game label, first 10. None skipped.
A game passes when 5 things are equal: the five bans of each side in order, the five picks of each side, and the winner. The sides come from the wiki's own SwitchedSides field.

Result: 10 of 10 games equal on all 5.

Not checked here: which team held the first pick. The public record does not list it. This tool takes it from the order of the bans and picks in the feed, and the rulebooks name the holder (see RULES-SOURCE.md).

| Game in this tool | Public record | Result | Equal |
| --- | --- | --- | --- |
| 2026-04-12 Team Vitality vs Shifters game 1 | [LEC/2026 Season/Spring Season](https://lol.fandom.com/wiki/LEC/2026_Season/Spring_Season) | all 5 equal | 5 of 5 |
| 2026-05-02 SK Gaming vs Team Vitality game 1 | [LEC/2026 Season/Spring Season](https://lol.fandom.com/wiki/LEC/2026_Season/Spring_Season) | all 5 equal | 5 of 5 |
| 2026-05-08 Movistar KOI vs GIANTX game 1 | [LEC/2026 Season/Spring Season](https://lol.fandom.com/wiki/LEC/2026_Season/Spring_Season) | all 5 equal | 5 of 5 |
| 2026-02-02 SK Gaming vs GIANTX game 1 | [LEC/2026 Season/Versus Season](https://lol.fandom.com/wiki/LEC/2026_Season/Versus_Season) | all 5 equal | 5 of 5 |
| 2026-03-01 Cloud9 Kia vs LYON game 2 | [LCS/2026 Season/Lock-In](https://lol.fandom.com/wiki/LCS/2026_Season/Lock-In) | all 5 equal | 5 of 5 |
| 2026-04-26 Natus Vincere vs Shifters game 3 | [LEC/2026 Season/Spring Season](https://lol.fandom.com/wiki/LEC/2026_Season/Spring_Season) | all 5 equal | 5 of 5 |
| 2026-09-19 Cloud9 Kia vs LYON game 4 | [LCS/2026 Season/Summer Playoffs](https://lol.fandom.com/wiki/LCS/2026_Season/Summer_Playoffs) | all 5 equal | 5 of 5 |
| 2026-02-22 Cloud9 Kia vs Sentinels game 3 | [LCS/2026 Season/Lock-In](https://lol.fandom.com/wiki/LCS/2026_Season/Lock-In) | all 5 equal | 5 of 5 |
| 2026-02-08 LYON vs Disguised game 1 | [LCS/2026 Season/Lock-In](https://lol.fandom.com/wiki/LCS/2026_Season/Lock-In) | all 5 equal | 5 of 5 |
| 2026-02-08 Team Heretics vs Karmine Corp game 1 | [LEC/2026 Season/Versus Season](https://lol.fandom.com/wiki/LEC/2026_Season/Versus_Season) | all 5 equal | 5 of 5 |

Checked on 2026-12-18. Repeat with `python tools/outside_check.py`.
