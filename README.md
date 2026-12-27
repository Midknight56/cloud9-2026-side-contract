# Side Contract

In November 2025, a coin toss gave KT Rolster the choice of side for Game 1 of the League of Legends world final. KT took the blue side, where it had won all six of its games at the event ([Sheep Esports](https://www.sheepesports.com/en/articles/lol-worlds-2025-kt-rolster-wins-the-coin-toss-and-will-start-the-final-on-the-blue-side/en)). KT lost Game 1 on blue. It lost Game 5 on blue too, and T1 won the title 3 to 2 ([Games of Legends match record](https://gol.gg/game/stats/72980/page-game/)). Riot had seen that win rates differ by side. For 2026 it split the choice in two: a team now chooses its side of the map or its turn to pick champions, and the opponent gets the other choice ([Riot's post](https://lolesports.com/en-US/news/season-start-2026-lol-esports)).

In LCS 2026 the red side had first pick in 139 of 205 games, and blue won 59% of games. The team that lost the previous game holds First Selection, and it ended on red with first pick in 80 of 130 games. That team won 58 of its 130 games (45%). Side Contract shows these facts from the real match data, then helps a coach plan what to open with when the opponent takes the other choice.

![League facts screen](docs/evidence/0.5.0/01-league.png)

## Judging criteria at a glance

**Technological Implementation.** Real match data is turned into one small file by a tested step: [prepare/run.py](prepare/run.py) reads 745 series and keeps 1,709 complete drafts. Its totals are checked against the counts of a second script, written apart from this code ([prepare/tests/test_real_totals.py](prepare/tests/test_real_totals.py) holds those counts). The solver is checked against all 10,000 boards of four grades ([tests/decision.test.mjs](tests/decision.test.mjs)). Every one of the 741 real series can be picked in the Ledger for either team ([tests/release.test.mjs](tests/release.test.mjs)), loads without a ledger error ([tests/league.test.mjs](tests/league.test.mjs)) and gets a starter plan that keeps an opening for each set of bans ([tests/starter.test.mjs](tests/starter.test.mjs)). The work used Junie, JetBrains Air, PyCharm and WebStorm: see [the tool log](docs/JETBRAINS-LOG.md), [the task files](docs/tasks), [the fault hunt in Air](docs/AIR-FAULT-HUNT.md) and [the inspection results](docs/INSPECTIONS.json).

**Design.** The first screen is the facts, then Opponent, Board, Tracker, Ledger, Setup and Handout. The board gives four panels, one answer (keep the side, keep the pick order, or the choices that tie) and a printed one page handout. Pictures of each screen are in [docs/evidence/0.5.0](docs/evidence/0.5.0). The browser check covers keyboard use, a 390 pixel phone width, no outside requests and axe accessibility scans ([tests/browser-check.mjs](tests/browser-check.mjs)).

**Potential Impact.** A coach picks an opponent and sees its games by side and pick order, also after a win and after a loss, its first picks and its first three bans. A starter plan is built from the real games. Its ban forecast was tried on 1,359 real drafts with only earlier games as input: in 78% of cases at least one of a team's three bans came true ([the test](tests/starter.test.mjs)). Each opening card gets a suggested grade that starts at 5. One of the facts behind it is how the team did on that side with that pick order, so blue and red can get different grades. When the coach edits a card of a starter plan, "Why" lists each fact with its points, and the coach can set each grade from 1 to 9. The handout shows both answers that the opponent can give, and flags a missing opening. [Starter plan code](src/domain/league.ts).

**Quality of the Idea.** From 2026 one team takes a side or a pick order and the other takes what is left. The rule text says who holds the right from Game 2 on: the team that lost the previous game ([rulebook quotes](docs/RULES-SOURCE.md)). Side Contract plans for all four outcomes at once and keeps the choice that has the best worst case. A caution on the League screen says why blue's win rate mixes the side with the team, and shows the previous loser's own results.

**Presentation.** Open the app: the League screen is the first screen. Choose Board for Cloud9 Kia against LYON in Game 3 and open a panel to see the likely bans. Close it, press Review all projections, tick the box, confirm all four panels, and read the decision. The [outside check](docs/OUTSIDE-CHECK.md) compares 419 LCS and LEC drafts of 2026 with the public Leaguepedia record: all 419 match.

## Try it

**Live page:** <https://side-contract.pages.dev/> (no login). **Film, 2:53:** <https://youtu.be/Mli3UXb4ncE>. **Download:** <https://github.com/Midknight56/cloud9-2026-side-contract/releases/latest>

You need Node.js 22.16 to 24 and Python 3.12.

```powershell
npm ci
npm run build
npm start
```

Open http://127.0.0.1:4173/. Stop the server with Ctrl+C. To use the Windows package instead, download `side-contract-0.5.0-portable.zip` from the release page, extract it and run its `run.cmd`. It needs no install and no network.

## Data

`public-data/league.json` holds counts and ordered picks and bans made from the Cloud9 x JetBrains hackathon GRID starter data. It holds no raw feed files, event ids, timings or player names. [Data notice](public-data/DATA-NOTICE.md). The starter data itself is not in this repository: it is the public [contest starter of Cloud9](THIRD_PARTY_NOTICES.md). To rebuild the file from it:

```powershell
python -m pip install -r requirements.txt
$env:STL_DATA_DIR = "path\to\the\starter\data"
python prepare/run.py
```

## Tests

Install the parts once:

```powershell
python -m pip install -r requirements.txt
npm ci
npx playwright-core install chromium
```

| Command | What it checks |
| --- | --- |
| `npm test` | build and all node tests (81) |
| `npm run test:league` | the league data layer on the real file |
| `npm run test:starter` | starter plans for all 741 real series, for both teams |
| `npm run test:views` | what each screen shows, from League to the Handout |
| `npm run test:browser` | the whole app in a headless browser |
| `npm run portable`, then `npm run test:portable` | builds the Windows package in `dist` and opens it from a clean folder (needs Windows and Node.js 24) |
| `python -m unittest discover -s prepare/tests -t .` | the prepare step (19 tests) |

## Tools

Built with TypeScript and Node. JetBrains tools: Junie wrote the first version of each task, a coding agent in JetBrains Air ran [a fault hunt](docs/AIR-FAULT-HUNT.md), PyCharm and WebStorm inspected the code with the [Contest profile](.idea/inspectionProfiles/Contest.xml), and the [guidelines Junie follows](.junie/guidelines.md) are in the repo. How the work was done, with the proof: [AI_SHOWCASE.md](AI_SHOWCASE.md).

Side Contract is not endorsed by Riot Games and does not reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games and all associated properties are trademarks or registered trademarks of Riot Games, Inc.

[MIT license](LICENSE) · [Third party notices](THIRD_PARTY_NOTICES.md)
