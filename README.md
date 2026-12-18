# Side Contract

## Judging criteria at a glance

| Criterion | What to check |
| --- | --- |
| Technological Implementation | Replay Full Fearless eligibility, then compare the production solver against all 10,000 four-grade boards. |
| Design | Select a right and open the shaded reply panel. The drawer identifies the card, projected bans and blocker. |
| Potential Impact | The handout shows both possible replies and flags any missing preparation. |
| Quality of the Idea | One legal substitution in Game 2 changes the best right to keep in Game 3. |
| Presentation | Load the practice board, make the substitution, and compare both plans on one printed A4 page. |

## In short

Side Contract helps a League of Legends coach decide whether to keep side or draft order when the opponent gets the other right. An editable ledger and prepared opening cards support a conservative decision for the first draft turn. TypeScript, Node, WebStorm, Chromium and axe were used to build or check the local application. The evidence labels each use. [Technical and browser results](docs/VERIFICATION.md)

![Game 3 practice board](docs/evidence/0.3.1/01-board-desktop.png)

The optional desktop hinge is a native SVG drawing. It stays out of the printed decision sheet and narrow layouts. [View without the illustration](docs/evidence/0.3.1/no-illustration.png)

## Run locally

From a source checkout, run these commands with Node.js 22.16–24 and npm.

```powershell
npm ci
npm run build
npm start
```

This is the 0.4.0 local build. On Windows, you can run `./run.cmd` after `npm ci` to build and serve in one step.

Open [the local board](http://127.0.0.1:4173/). Run `npm start -- 4300` to choose another port. Stop the local server with Ctrl+C.

The build emits a static site in `dist/`. The loopback server is enough to open it and to register offline support. The first visit needs the server and a browser that supports service workers. Once the footer says **Offline-ready**, the visited origin and profile can reopen the app without connectivity. The build uses no runtime APIs, analytics, web fonts or CDN dependencies. The footer’s source links open the source sites only on request.

## Portable edition

For the Windows x64 package, extract `side-contract-0.4.0-portable.zip` to a fresh folder and run its **run.cmd**. It opens on League, then use Board and Tracker. The real data is read from `dist/league.json` inside the folder. No network is needed. Open the app in the same browser profile and port each time to keep edits. Choose **Plan files** to save a JSON backup before switching machines or replacing the folder. Ctrl+C stops the server.

To assemble this package from source, use the official Windows x64 Node.js 24 distribution with its sibling `LICENSE`, Python 3.12 and the locked build tools. Run `npm.cmd run portable`, then `npm.cmd run test:portable`. The package check extracts into an isolated folder, compares every file with its source, starts the extracted **run.cmd** on port 43794, and simulates interrupted and restored updates. Only the files listed in `dist/build.json`, the build manifest, worker, server, runtime, launcher, instructions and notices enter the ZIP. Serve the listed static files alone for a web-only deployment.

## Judge path

1. Start at Game 3. Cloud9 and Harbor Club are tied 1–1. Twenty distinct earlier picks leave the pool. Cloud9’s best right is **First pick** at grade 8.
2. Inspect **Red side, first pick**. In the weaker projection, Harbor Club bans Rift Stag and Ember Lynx is the best legal card at 8. Inspect the other projection and Rift Stag is available at 9.
3. Choose **Swap the Game 2 pick**. Tarn Lark becomes Ember Lynx. Confirm the projected scenario sets under the new ledger. Cloud9 now keeps **Second pick** at grade 4. Compare both plans in **Handout**, then use **Undo swap** on the board. The practice undo remains available after reload and preserves later edits.
4. Give Harbor Club First Selection. Select **Blue side** and inspect Cloud9’s 8-versus-6 choice on red. The handout includes all four branches and the conservative reply grade of 6. Inspect the red second-pick projection, change Mirror Hare and Lantern Koi from 6 to 5 and confirm the panel again. The opponent can now hold the reply to 5. Undo or restore the practice plan before repeating.
5. To inspect pool depth, open **Ledger** and choose Games 1, 3 and 5. The plan loses 0, 4 and 6 of the 14 champions appearing in Game 1’s opening cards. This is invented preparation. The pool excludes 0, 20 and 40 picks at those checkpoints.
6. For a gap exercise, restore the practice series, give Harbor Club First Selection and remove every card from the two red panels. Acknowledge the gaps in both projections for each panel. Harbor Club can take blue side and leave Cloud9 with two tied zeros. The [board](docs/evidence/0.3.1/forced-gap.png) and [handout](docs/evidence/0.3.1/forced-gap.pdf) identify the forcing choice. Restore the practice plan after this exercise.

Open **Plan files** to load the practice scenario again or start a blank plan. In **Setup**, add team names, event rules, patch and the tab-separated champion pool. In **Ledger**, enter completed games with five final picks per team. In each **Board** panel, add projected bans, the opponent’s opener when appropriate and response cards. Fill every opening before confirming its review. Use **Handout** or **Plan files** to save a versioned local JSON file. Import that file to restore the editable plan in a fresh profile. **Download handout** creates a self-contained printable HTML file. The original scenario and explicit comparison both print on one A4 landscape page. Larger custom reviews can continue on later pages.

## Method and limits

- **Technological Implementation.** Earlier final picks carry forward for both teams. Prior bans expire. The model checks game order, winners, a possible clinch, at least 20 available champions entering a standard game, and full starting pool depth. It also replays downstream games when an earlier game is edited. A standard full best-of-five requires 60 eligible champions at Game 1.
- **Design.** Board labels always refer to the coach’s team. Each reviewed scenario scores its best legal card. A panel uses the lowest scenario grade and preserves tied scenarios and cards. Grade 0 requires an explicit reviewed gap. An unfinished or invalid panel has no grade.
- **Potential Impact.** If the coach chooses first, each right is worth its worse reply. If the opponent chooses first, each of their possibilities is worth the coach’s better reply. A zero floor means there is no safe prepared recommendation. Equal grades are shown as ties. The planner compares team names using Unicode compatibility normalization, collapsed spacing and lowercase letters. Team labels that become identical block the decision.
- **Quality of the Idea.** A good opening in one cell can be fragile. The model asks which right the coach can afford to concede. The 10,000 enumerated boards cover grade assignments and are unrelated to event frequencies or win probabilities.
- **Presentation.** All names used for opponents, champions, match results and grades in the exercise are invented. The versioned rules only model the six first-phase bans and the initial turn. Verify the event’s format, patch, disables, order and selection assignment before using the results for a real event. Sandbox scores illustrate the modeled rights and carry no official recommendation. [Riot’s 2026 First Selection announcement](https://lolesports.com/en-US/lolesports/news/season-start-2026-lol-esports) · [Riot’s Full Fearless explanation](https://lolesports.com/en-US/news/lol-esports-in-2025)

## Checks

```powershell
npm test
npx playwright-core install chromium --only-shell
npm run test:browser
```

The browser check starts and closes its own loopback server on port 43793. It writes screenshots, local PDFs, an invented plan file and a result report under `test-results/0.4.0/`. The Node tests do not need a browser. Read the [evidence](docs/VERIFICATION.md), [comparison](docs/evidence/0.3.1/comparison.pdf), [opponent sheet](docs/evidence/0.3.1/opponent-handout.pdf) and the [workflow record](AI_SHOWCASE.md).

## Licensing

The proposed [MIT license](LICENSE) covers original Side Contract source, documentation and the invented practice fixture. Third-party tools and materials keep their own terms. The static app includes no match records or bundled third-party package code. [Third-party notices](THIRD_PARTY_NOTICES.md)
