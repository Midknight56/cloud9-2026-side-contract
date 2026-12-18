# Verification

## 0.4.1

Run on 18 December 2026: `npm test` (54), `npm run test:views` (5, includes a hand counted fixture for the holder table and the real totals LCS 58 of 130 and 72 of 130, LEC 42 of 105 and 63 of 105), `npm run test:browser` (no console error, favicon served), `npm run portable` and `npm run test:portable`, and `python -m unittest discover -s prepare/tests -t .` (12 tests, hand counted wins after a loss and after a win). Outside check: 10 of 10 ([OUTSIDE-CHECK.md](OUTSIDE-CHECK.md)).

December 18, 2026

## 0.4.0 · Build b873b1c2d0b54c1d

Windows x64, headless Chromium 159.0.8154.6, real League data. The app opens on League. The default plan is Cloud9 Kia versus LYON in Split 3 2026. The [League](evidence/0.4.0/01-league.png), [LYON panel](evidence/0.4.0/02-opponent.png), [default Board](evidence/0.4.0/03-board.png), [Tracker after six bans](evidence/0.4.0/04-tracker.png) and [390 px League](evidence/0.4.0/01-league-390.png) are full page captures.

| Check | Observed result |
| --- | --- |
| `npm test` | 52 Node tests passed. |
| `npm run test:league` | 10 tests passed. |
| `npm run test:starter` | 4 tests passed. |
| `npm run test:views` | 3 tests passed. |
| `npm run test:browser` | 17 groups and 70 assertions passed. Twelve axe surfaces reported zero violations. 24 requests, zero outside requests and zero page errors. |
| `python -m unittest discover -s prepare/tests -t .` | 12 prepare tests passed. |
| `npm run portable` | Built `side-contract-0.4.0-portable.zip`, 32 files, 34,863,818 bytes. SHA 256 `a93679c1819697d0dbb718a96ed4160d2cff3c7e55552e63493ce0d25b77de4c`. |
| `npm run test:portable` | Clean extraction matched all 32 files. The Windows launcher and offline views passed. |
| `npm run evidence` | 21 browser assertions passed. Five full page pictures were saved above. |
| `python tools/outside_check.py` | 10 of 10 games matched all five fields against the existing Leaguepedia cache. First pick holder is not checked. See [outside check](OUTSIDE-CHECK.md). |

The portable check printed Node `DEP0137` FileHandle cleanup warnings after its PASS result.

## 0.3.1 · Build 51ff38fccc0ec8af

The practice board gives Harbor Club First Selection. Remove all red opening cards, then acknowledge both gaps in each red panel. Harbor Club can take blue and force two zero-grade replies. The [board](evidence/0.3.1/forced-gap.png) identifies that right and both tied gaps. The [handout](evidence/0.3.1/forced-gap.pdf) names the same choice without recommending an opening.

| Check | Observed result |
| --- | --- |
| `npm.cmd test` | 35 Node tests passed, including 10,000 solver comparisons, Unicode and spacing variants of the same team name, forced gaps and genuine positive ties. |
| `npm.cmd run test:browser` | Headless Chromium 159.0.8154.6 passed [15 browser groups](evidence/0.3.1/browser-check.json). Nine axe surfaces, zero reported violations, zero page errors and zero external requests. Coverage included the [desktop](evidence/0.3.1/01-board-desktop.png), [simulated touch](evidence/0.3.1/05-board-touch.png), [missing art](evidence/0.3.1/no-illustration.png) and the full gap exercise. |
| Print checks | PyMuPDF verified that the [forced gap](evidence/0.3.1/forced-gap.pdf), [original opponent sheet](evidence/0.3.1/opponent-handout.pdf) and [comparison](evidence/0.3.1/comparison.pdf) each fit one A4 landscape page. The first gap capture inherited screen media from the artwork test. Restoring automatic media selection removed the navigation and restored the print layout. The new gap sheet states that both grades are zero and offers no prepared reply. |
| `npm.cmd run portable` and `python scripts/portable.py` | Both runs produced `side-contract-0.3.1-portable.zip` with 27 files and 34,746,999 bytes. SHA-256 `50acbe754e8210d7d672c2c4955a5165b6762b820495c792f82cb4826a94f1a0`. The 0.3.0 ZIP retained its original digest. |
| `npm.cmd run test:portable` | A clean extraction matched all 27 files. The bundled Windows launcher passed startup, 30 Undo steps, import limits, pending setup, standalone handout, interrupted updates, missing and restored art, offline holder and all four opponent branches. The server closed after the test. |

All checks used invented records. Physical-device checks and a human screen-reader session remain unverified.

December 13, 2026

## 0.3.0 · Build fa8c4ee42945f860

Windows x64 · Local practice · Headless Chromium 159.0.8154.6. This build updates the illustration and responsive layout from commit `8d03817`. The decision model and practice ledger are unchanged. [Desktop board](evidence/0.3.0/01-board-desktop.png) · [1280 × 720](evidence/0.3.0/board-720.png) · [Touch](evidence/0.3.0/05-board-touch.png) · [Without artwork](evidence/0.3.0/no-illustration.png)

| Check | Observed result |
| --- | --- |
| `npm.cmd test` | 32 Node tests passed, including 10,000 independent solver comparisons. |
| `npm.cmd run test:browser` | [14 groups passed](evidence/0.3.0/browser-check.json). Nine axe surfaces, zero reported violations, zero page errors or outside requests. Tested all ten previous widths plus the 1100 and 1101 px hinge boundary. |
| Painting and fallback | [The browser check](../tests/artwork.mjs) decodes the SVG and compares a screenshot of the painted slot with the same slot cleared. The drawing stays clear of neighboring controls and is hidden on narrow screens, paper and in forced colors. A failed request leaves the slot empty and the correct first-pick decision at 8. |
| `npm.cmd run portable` | Two builds gave identical `side-contract-0.3.0-portable.zip` files. 34,746,787 bytes. SHA-256 `0c8349e7824e0b32a04175d7608cd654c5de2b9930606160abc293f1b8436805`. |
| `npm.cmd run test:portable` | All 27 extracted files matched. The bundled Windows launcher passed clean startup, interrupted update, missing artwork during installation, restored offline artwork, restored holder, 30 Undo steps, import bounds and standalone handout checks. The port closed. |
| [Comparison](evidence/0.3.0/comparison.pdf) and [opponent sheet](evidence/0.3.0/opponent-handout.pdf) | PyMuPDF verified one A4 landscape page each with identical text and rendered pixels to the 0.2.0 handouts. The prior ZIP still matches the hash below. |

All interactions used invented data. Touch was simulated. Physical devices, a human screen-reader session and publication were outside this check.

## 0.2.0 · Build 857fc3dc0a9d4add

Windows x64, Node.js 24.19.0, headless Chromium 159.0.8154.6, local practice only. This version keeps the original 0.1.x evidence separately. [Desktop board](evidence/0.2.0/01-board-desktop.png) · [1280 × 720](evidence/0.2.0/board-720.png) · [Touch](evidence/0.2.0/05-board-touch.png) · [Browser report](evidence/0.2.0/browser-check.json)

| Check | Observed result |
| --- | --- |
| `npm.cmd test` | 32 passing Node tests. The independent enumeration of 10,000 grade boards found the floor with First Selection higher on 5,460, lower on 2,730 and equal on 1,810. Tests cover BO3 and BO5 depth, grades, invalidation, ties and model size caps. |
| `npm.cmd run test:browser` | 13 groups passed. Nine axe surfaces reported zero violations. 19 request URLs, no outside requests or page exceptions. Ten widths from 320 to 1920, keyboard, simulated touch, forced colors, reduced motion, double text, saved game focus, blocked script recovery, malformed save and storage conflicts. |
| [Comparison](evidence/0.2.0/comparison.pdf) | Swapping Tarn Lark for Ember Lynx blocks the old decision until review. First pick falls from 8 to 1. Second pick at 4 becomes the recommendation. |
| [Opponent sheet](evidence/0.2.0/opponent-handout.pdf) | Undo returns to the original ledger. Giving Harbor Club First Selection yields replies 8, 9, 6, 9. Red second at 5 changes these to 8, 9, 5, 9 after review. |
| Printed text | PyMuPDF confirmed one A4 landscape page per background-free PDF, both decisions and cause in the comparison, and the Harbor Club holder with Mirror Hare and Lantern Koi at 6 on the opponent sheet. |
| `npm.cmd run portable` | Two builds gave identical `side-contract-0.2.0-portable.zip` bytes, 34,745,932 bytes. SHA-256 `56427d5e8cdf33e458a5fbfb634d4bd98a99948e1b7167fc31e335033785fc91`. |
| `npm.cmd run test:portable` | Matched all 27 extracted files against local inputs. Started the bundled launcher on port 43794, verified malformed JSON, the 1,000,000-byte boundary, 30 Undo steps, unsaved setup, decision reversal, offline standalone handout, restored holder and four replies. An interrupted worker update left the installed board usable. A simulated newer revision installed without the optional illustration. Restoring the release revision kept edits offline. Verified shutdown. |

The release uses original SVG linework and no sound. The official Node.js executable had a valid OpenJS Foundation signature. Its distribution license accompanies the runtime. The portable archive is local and separate from the static site. No professional records, physical-device checks, human screen-reader session, new film or publication are claimed here.

## Judging review of 44903a8

Build `03caeabf99025e83` passed 28 automated tests and [11 browser groups](evidence/browser-check.json). The First Selection solver still matches all 10,000 grade boards. For a pair of projections banning different first picks, the board and printable plan now keep the two legal answers even when their grades differ. This preserves the lower grade as the floor and names the projection that admits each reply. The regression in [release.test.mjs](../tests/release.test.mjs) checks grades 9 and 8 as well as the original tie. Two projections in a panel must have distinct names. The follow-up test covers case, spacing and full-width characters. Renaming the second projection restores the plan. The filmed sample still has the same legal reply.

## Independent review of `5f89832` and follow-up tests

Build `34ed6ba7d8970d76` passed 26 automated tests and [11 browser checks](evidence/browser-check-34ed6ba7.json). The browser recorded no external requests or page errors. The revised board names the scenario for each tied reply. The practice swap is offered only when the resulting ledger is legal. Undo checks the later edits before restoring a pick. If the restored pick conflicts with a ban or another pick, the plan stays intact. The practice guide now counts 20 earlier picks before Game 3.

The independent review checked all 10,000 grade boards. The default exercise still recommends first pick at 8 before the substitution and second pick at 4 after it. The film and example images show the earlier build below.

## Previous recorded build

The recorded release was Side Contract 0.1.2, source `4450f7e` and build `0e6ed6f305a51ff4`, with 16 offline assets. Tests ran on Windows 11 with Node 24.19.0 and headless Chromium 159.0.8154.6. The Chromium run used separate desktop and touch profiles and a server bound to 127.0.0.1.

| Check | Result |
| --- | --- |
| Domain and readiness | 22 tests passed. These include the original rules and enumeration, the six release regressions, and four second-review regressions for holder-specific explanations, escaped champion names, empty roster imports and ambiguous duplicate labels. |
| Independent arithmetic | 10,000 of 10,000 grade boards matched branch-by-branch. Giving Cloud9 First Selection raised the modeled floor on 5,460 boards, lowered it on 2,730 and left it equal on 1,810. This evenly enumerated test has no probability interpretation for real series. |
| Original Game 3 | Blue first 9, blue second 4, red first 8, red second 6. Floors 4, 6, 8 and 4. Choose first pick. |
| Revised Game 3 | The exact Game 2 substitution of Tarn Lark with Ember Lynx kept the ledger legal. The two first-pick cells dropped to 2 and 1. Floors 2, 1, 1 and 4. Choose second pick. Undo restored the original review. |
| Opponent holder | Harbor Club’s blue, red, first and second rights leave Cloud9 grades 8, 9, 6 and 9 respectively under the original plan. Reply floor 6. |
| Print | The practice comparison and standalone opponent reply table each occupied one A4 landscape PDF page. The practice comparison shows the first-pick floor falling from 8/9 to 1/9 while Cloud9 holds selection and keeps the revised second-pick recommendation separate. Browser assertions verified both recommendation sentences. |
| Browser persistence | Restored an exported plan in a fresh profile, edited a projection with touch, reloaded offline and recovered a cleared local draft. Practice undo survived reload and a cleared comparison, preserving a later holder edit. A stale tab and a simulated quota limit preserved the stored draft and correctly reported temporary changes. |
| Browser accessibility | Keyboard inspection and Escape returned focus. The 390 px touch viewport had no horizontal overflow and 44 px holder controls. The expanded check at 720 and 390 CSS pixels with 200% text had no horizontal overflow or clipped panel grades. Saved board announcements moved into the board footer. Axe reported no violations in the five tested views. |
| Fresh source archive | `npm ci --offline` installed the three pinned build and test dependencies from the local cache. The isolated source ZIP includes `LICENSE` and `THIRD_PARTY_NOTICES.md`, passed all 22 tests and reproduced `0e6ed6f305a51ff4`. |
| Windows launcher | `run.cmd` builds and serves the HTML, JavaScript and manifest over loopback. The server was closed after the check. |
| Portable Windows ZIP | Verified the archive and every payload hash, launched the extracted CMD, stopped the server, reloaded with Chromium offline and imported the exported plan in a fresh profile. All four reviewed grades returned. The final smoke also checked that Swap, review and Undo notices did not block the controls at 1440 × 1000. |
| Browser requests | 18 distinct loopback requests, zero external requests and zero captured page errors. |

## Artifacts

- [Practice board](evidence/board.png)
- [Red-first reply](evidence/reply.png)
- [Touch viewport](evidence/board-touch.png)
- [Original and revised comparison PDF](evidence/comparison.pdf)
- [Opponent reply PDF](evidence/opponent-handout.pdf)
- [Browser check JSON](evidence/browser-check.json)

## Tool inspection

The first WebStorm 2026.3.1 inspection found 115 zero-length `HtmlWrongAttributeValue` warnings at TypeScript interpolation sites. Ten `GrazieInspection` reports flagged the same “first bans first” wording. The editor now says “The team with first pick opens the ban phase.” The second CLI run on 0.1.0 still reported the interpolation warnings and returned no grammar warnings. The release browser checks exercise the controls and axe checks the resulting DOM. The raw WebStorm reports stay in the portfolio’s internal evidence location.

## Comparison review

A separate automated reader of the earlier PDF saw the blue first cell change from 9 to 2 but missed both recommended rights and the reply that limits each. A second automated cold read on the revised 0.1.0 output correctly recovered first pick with Ember Lynx at 8/9 and second pick with Thistle Cat plus Kettle Drake at 4/9. That review reproduced a one-page PDF, rated its usability 8/10, and identified the remaining missing link between the ledger change and the first-pick grade drop. I inspected the 0.1.1 PDF with that explanation added and confirmed it still occupies one A4 page.

The independent code and browser review reproduced nine failed checks in the original 0.1.0 probe and four in its extra probe. The reviewer verified corrections in an isolated checkout. The integrated release verified the six added source regressions and the new undo and storage cases in the 11 browser groups above.

The second automated review reproduced and isolated mistakes in comparison wording, roster validation, preservation of pending Setup edits, Undo history, optional save corruption, accessible names and zoom. The final 0.1.2 browser run checks the corrected inline board messages and the narrow zoom layout. The release film uses this build and identifies the historical WebStorm inspection as a 0.1.0 contribution.

The browser run used simulated touch and a headless desktop. It does not cover a physical phone, an assistive-technology session, other browser engines, an independently verified tournament or a professional coaching trial.
