# How Side Contract was built

An AI lane lead planned and reviewed the work. Junie, JetBrains' coding agent on the free Junie Lite tier, wrote the first version of each task. PyCharm and WebStorm inspected the code. JetBrains Air ran a fault hunt on the finished code. This page says who did what, and where the proof is.

## The problem that nearly hid a bug

The first goal was to turn the real match data into a small file the app can read. The data comes as one event feed for each series. A draft is correct only if the picks and bans are counted in the right order, and if an undone action is removed.

Junie's first version of the reader passed its own tests. On the real data it found 1,725 games, but a separate research script had counted 1,709. The 16 extra games were drafts that had been undone in the feed. The cause was a wrong event name for an undo (`team-!-picked-character` instead of `team-!picked-character`). The same wrong name was in the test helper that makes fake feeds, so the unit tests could never fail on it. The lane lead found the gap by comparing the totals with the research script, fixed the name in the reader and in the helper, and added the 1,709 total to the real data test so the fault cannot return. [Reader](prepare/reader.py) · [Real totals test](prepare/tests/test_real_totals.py)

## Who did what

| Step | Done by | Proof |
| --- | --- | --- |
| Task files. All but the release task name the tests to write first | AI lane lead | [docs/tasks](docs/tasks) |
| First version of the code for each task (9 tasks, about 71 minutes of Junie time) | Junie (Junie Lite) | [docs/JETBRAINS-LOG.md](docs/JETBRAINS-LOG.md) |
| Review of the changes (7 Junie reviews) | Junie review | the same log |
| Faults fixed by hand (8 log rows) | AI lane lead | the same log, rows marked "by hand" |
| Fault hunt on the finished code (1 run, 2.7 minutes) | A coding agent inside JetBrains Air | [docs/AIR-FAULT-HUNT.md](docs/AIR-FAULT-HUNT.md) |
| Code inspection of `prepare` and `src` | PyCharm 2026.3.1 and WebStorm 2026.3.1 | [docs/INSPECTIONS.json](docs/INSPECTIONS.json) |
| Rules Junie follows in this repo | Written by the lane lead | [.junie/guidelines.md](.junie/guidelines.md) |

## One mistake a Junie review caught

The starter plan builds two projected ban sets for each panel and three opening cards. Junie's first version made the second pick cards by pairing the top champions in order, so every pair shared one champion. In the set called "Squeeze on our best" one ban removed all three cards, and the panel had no opening left. A Junie review of the change reported exactly this. The fix makes the pairs share no champion. A new test checks that every projection of the default plan keeps at least one card that can be picked. [Test](tests/starter.test.mjs)

## A fault hunt with JetBrains Air

On 23 December, with every test green, a coding agent ran inside JetBrains Air. Its brief was one page: find one real fault that the tests miss, prove it with a test that fails, then fix it. It checked 8 possible faults in 2.7 minutes. The worst one: when a coach corrected the winner of a game, the next game kept the wrong First Selection holder. The board then answered for the wrong team. Junie then fixed the next fault on the list. Junie's review of the whole branch found no defect. [The table, the failing test and the fix](docs/AIR-FAULT-HUNT.md)

## What the IDE checks found

PyCharm and WebStorm ran headless on the same Contest profile. The first PyCharm run on `prepare` reported an unused import, an inconsistent return, and shadowed names. The lane lead fixed them and ran the inspection again. The last runs are in the inspection file. WebStorm still reports HTML attribute findings inside template strings. They are not defects in the rendered page, which the browser tests check with axe.

## Limits

These checks show that the software does what its tests say. They do not show that a coach saves time or that a decision improves a result. The outside check compared 419 drafts with the public Leaguepedia record and all 419 matched on picks, bans, sides and winner. It does not cover who held the first pick, because that record does not list it. The rulebooks do: the team that lost the previous game holds First Selection ([RULES-SOURCE.md](docs/RULES-SOURCE.md)).
