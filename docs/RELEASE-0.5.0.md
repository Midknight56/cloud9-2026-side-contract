# Side Contract 0.5.0

## Changes from 0.4.1

A new look for every screen: the Versus split. Deep navy, blue against red, one gold accent, Archivo type.

League opens on a split: blue first picks on the left (66), red first picks on the right (139), a VS badge between them, and what each side won when it had first pick. The numbers count up. Under it the headline sentence, with its key numbers in gold, then two panels: win rate by side and pick order as bars (LCS bright, LEC faded), and where the team that lost the last game ended up, as one bar, with the opponent's most picked champions as portraits. The three tables of 0.4.1 stay below, under "The numbers as tables". The Opponent screen leads with portraits for first picks and first bans. The Tracker and the Board show a portrait next to every champion. Tracker, Ledger, Setup and Handout use the same navy look. The handout paper and the printed pages stay plain black on white.

The champion pictures are Riot's Data Dragon square icons, bundled in the app (156 files, 292 KB) so the app works offline. Archivo is bundled too (SIL Open Font License 1.1, `FONT-LICENSE.txt`). A picture that cannot be fetched never blocks the offline install.

The old hinge artwork of the Board header is removed (the look replaces it), with the tests that covered it.

The new look changes no number.

Fixes of December 23: a corrected game winner gives First Selection to the right team. A real series loads also when our team has no 2026 panel. On the Opponent screen, After a loss and After a win stand side by side. Every table keeps its words and dates whole, on laptops and on phones. The rows of buttons on a phone have 12 px between them. The sentences on League and the Board are plainer, and a series with no plan for Game 1 says so. The number above each bar stands clear of the 50 percent line. On Setup, the rules reference fits its box, the roster columns line up, and the note stands clear of its button. One LTA South game stood under a placeholder name in the feed. Its five players are the five of LEVIATÁN, so it counts for LEVIATÁN now. How the first faults were found: [AIR-FAULT-HUNT.md](AIR-FAULT-HUNT.md).

Fixes of December 24: all bars of the win rate chart stand on one base line. A heading of two lines pushed some of them 16 pixels down before. On the Tracker, 14 pixels stand between the first pick box and the draft order. In the engine of Safari, a long choice in a list made the Setup page wider than a phone of 320 pixels. Each list stays inside its own box now. The page asks Safari on an iPhone not to zoom in when a finger opens a small box; two fingers still zoom. The letters keep their size when a phone lies on its side. Safari draws a list thinner than other browsers do. Each list has its full height there now. After a mouse press Safari put a frame around the part that has the focus; the frame waits for a key now, as in other browsers. An iPhone drew the small arrow signs as blue pictures; they are plain signs there too now. On phones less than 408 pixels wide, the round VS sign covered a part of the numbers beside it. The numbers get smaller with the screen now. On the Board, a narrow phone cut the names of two champions in the middle of a word. The names go below their portraits now when a whole name does not fit beside them. The page keeps a copy of itself for a visit with no network. On a web host that answers index.html with a redirect, a browser refused that copy, so the second visit showed an error page. The copy is saved under the address of the folder now, and the host answers an address that does not exist.

Fixes of December 25: the plan knows the side now. The team's own results on that side with that pick order are one of the facts behind a suggested grade. Before, blue and red had the same grades in every one of the 1,482 starter plans, so a plan could never tell a coach to keep a side. Now 1,228 plans grade them differently. Each team bans in its own turns what it banned most; before, three of the six projected bans were the opponent's habits under our name. A corrected winner gives First Selection to the team that lost that game, and the board says which team chooses and why. The reason on a blocked card names the team that bans it. Each fact behind a suggested grade names its limit, so a coach sees why it gives 0 points. Two new tests run on the real drafts with only earlier games as input. The first counts how often a projected ban came true: at least one of three in 1,635 of 2,718 cases. The second counts what a high grade was worth: openings graded 7 to 9 won 59% of the games and openings graded 1 to 4 won 41%, but between teams of about equal strength there was no difference. A grade is a start for the coach, not a prediction.

## Release package

File: `dist/side-contract-0.5.0-portable.zip` (the hash prints at the end of `npm run portable`).

## Tests

- `npm test`: 81 passed (new: the Versus League view with its real numbers, the small-data case, portraits on every opponent row, every champion has a bundled picture).
- Python: `python -m unittest discover -s prepare/tests -t .` 19 passed (new: the bundled font, pictures, server types, license).
- `npm run test:browser`: 25 groups passed, including the second visit, a reload and a visit with no network on a web host that redirects index.html, 200% text at 390 px, no word cut in two, no champion name cut in two at sixteen phone widths, nothing under the round sign of the first screen, no empty place and no cut or crowded text in seven screens and nine widths, axe on every view (no violations), 44 px controls, the Versus look at ten widths and on paper.
- `npm run test:portable`: passed (offline, interrupted update, a missing picture does not block the install).
- Pictures of every screen: `docs/evidence/0.5.0/` (`npm run evidence`).

## Known limits

The public data contains counts and round references, not raw match files. A cell with fewer than 60 games is a lead, not a law.
