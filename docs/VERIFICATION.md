# Verification

December 13, 2026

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
