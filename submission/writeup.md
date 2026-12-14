# Side Contract

## Judging criteria at a glance

| Criterion | Evidence |
| --- | --- |
| Technological Implementation | Independent reply enumeration matched every branch and tie on all 10,000 grade boards. |
| Design | Four folded panels expose the weaker reply and an explanation for each projected draft. |
| Potential Impact | The printed decision records the four score pairs, the cards that determine them and the assumptions a coach can challenge. |
| Quality of the Idea | One earlier legal pick changes both first-pick panels and changes which right to keep. |
| Presentation | Game 3 opens immediately in an invented 1–1 series. The judge can flip the choice, print the comparison and undo the edit. |

## In short

Side Contract is a local First Selection planner for League of Legends coaches preparing a series. Choose side or draft order and rehearse the reply. TypeScript was used to build it. The local WebStorm CLI inspected the project, and headless Chromium verified the decision, printed pages and offline recovery. Every champion, opponent name and result in this exercise is invented. [Evidence](../docs/VERIFICATION.md)

## Technological Implementation

The ledger replays completed games in order. Each side contributes five unique final picks. Those picks make the champion unavailable to both teams in every later game. Past bans are recorded separately and expire after their game. A game must start with enough champions for the modeled ten picks and ten bans, and a five-game sample starts with at least 60 eligible champions after disables. Invalid edits affect every later game and suspend the decision until repaired. A team that reaches three wins in the five-game example closes the series.

Each of the four side-and-order cells has several projected first-phase drafts. They carry six ordered bans and, when the coach picks second, an opposing opener. A prepared response is one pick for the first-pick slot or two distinct champions with distinct intended roles for the second-pick slot. The best legal response sets a scenario’s grade. The lowest reviewed scenario sets the cell’s grade. A coach-reviewed gap has grade 0. A cell with unfinished review has no grade.

With First Selection, each possible right leaves two replies. The lower grade is the floor of keeping that right. With opponent control, take the higher reply within each of their four possible branches. The lowest of those four best replies summarizes the prepared coverage. A separate test enumerates replies without using the solver’s lookup. All 10,000 grade boards matched. Choosing first gave a higher modeled floor on 5,460 boards, a lower one on 2,730 and the same one on 1,810. These counts describe the test grid. [Solver](../src/domain/selection.ts) · [Independent check](../tests/decision.test.mjs)

## Design

Blue and red each have a first- and second-pick panel. The labels are always from the coach’s team’s perspective. Changing the selection holder changes whose chosen right fixes the player's remaining options. The reply drawer shows the coach’s grade, the best legal response, the projected bans and exactly which constraint blocks a better card. The rules and history remain editable in their own views, and the board can be read as a table.

The Windows run checked keyboard navigation, focus return, 44 px touch controls in a simulated 390 px viewport and 200% text at 720 CSS pixels. Axe reported no automated violations in the tested views. The untethered run reloaded offline and the saved JSON restored a reviewed plan in a fresh browser profile. [Browser evidence](../docs/evidence/browser-check.json)

## Potential Impact

The coach can bring a local pool and keep input in the browser or an editable JSON file. The handout gives an analyst the same grades and projections that produced the recommendation. With the original plan, an opponent choosing blue gives Cloud9 red and the choice of first pick at 8 or second pick at 6. The conservative grade across all opponent branches is 6.

Across Games 1, 3 and 5, the sample loses 0, 4 and 6 of the 14 unique champions appearing in the Game 1 response cards. The ledger names each champion and the game in which it left the pool. This shows the coach which preparations disappeared and which cards may need rehearsal. The app does not infer the selection holder or predict how often a real opponent makes a reply. [Opponent handout](../docs/evidence/opponent-handout.pdf)

## Quality of the Idea

On the initial board, taking blue side can lead to the 4-grade second-pick opening even though blue first scores 9. Keeping first pick guarantees at least 8 against either side choice. Change the single Game 2 pick of Tarn Lark to Ember Lynx. The substitution keeps the draft legal and removes the same champion from both first-pick lines. Their grades fall from 9 to 2 and 8 to 1. The original 4 and 6 second-pick grades remain available, so the decision becomes second pick with a floor of 4.

This model addresses an initial draft choice. The bans and opponent opener are assumptions. The grade comes from the invented coach preparation and says nothing about later bans, final lineup quality or win rates. The tool requires event verification or clearly labels the result as a sandbox. [Side-by-side comparison](../docs/evidence/comparison.pdf) · [Riot’s First Selection rules](https://lolesports.com/en-US/lolesports/news/season-start-2026-lol-esports) · [Riot’s Full Fearless explanation](https://lolesports.com/en-US/news/lol-esports-in-2025)

## Presentation

Open Game 3, choose First pick, and inspect the red-side reply. One projection bans Rift Stag, leaving Ember Lynx as the best practiced answer. Swap the Game 2 pick and confirm the four reviewed sets. Open the side-by-side handout, then undo. Give Harbor Club First Selection and choose blue for Harbor Club. The sheet shows all four branches. The browser verified both example handouts fit a single A4 landscape page.

The WebStorm CLI inspected the real project snapshot. It flagged repeated wording in the scenario editor and interpolation sites where attribute fragments appear as incomplete HTML to the static checker. The explanation now says the team with first pick opens the ban phase, and browser and axe checks cover the rendered controls. [Workflow and measured results](../AI_SHOWCASE.md)

The local 0.1.2 release includes a one-page comparison that names the lost opening and explains the drop from 8/9 to 1/9 in the first-pick floor when Cloud9 holds selection. An independent automated review checked legal picks after editing, ledger repair, comparison Undo, storage recovery, roster input, enlarged text and all opponent branches. The recording shows 22 Node tests. The latest review passed 28 Node tests and 11 browser check groups. [Release verification](../docs/VERIFICATION.md)


Each projection needs a distinct name within its panel. Give two conflicting projections the same name and the plan pauses for repair. Rename one to restore review. A coach can now tell which opening goes with each set of bans, including the case where one reply is graded 9 and the other 8.
