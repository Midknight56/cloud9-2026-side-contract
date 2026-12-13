# Verification

December 13, 2026

The verified local release is Side Contract 0.1.1, build `f2c86f4fddabd85c`, with 16 offline assets. Tests ran on Windows 11 with Node 24.19.0 and headless Chromium 159.0.8154.6. The Chromium run used separate desktop and touch profiles and a server bound to 127.0.0.1.

| Check | Result |
| --- | --- |
| Domain and readiness | 18 tests passed. Included series rules, exclusions, legality, round-trip and six independent release regressions for rendered legal picks, missing holder, sandbox, opponent comparisons, ledger repair and the roster example. |
| Independent arithmetic | 10,000 of 10,000 grade boards matched branch-by-branch. Giving Cloud9 First Selection raised the modeled floor on 5,460 boards, lowered it on 2,730 and left it equal on 1,810. This evenly enumerated test has no probability interpretation for real series. |
| Original Game 3 | Blue first 9, blue second 4, red first 8, red second 6. Floors 4, 6, 8 and 4. Choose first pick. |
| Revised Game 3 | The exact Game 2 substitution of Tarn Lark with Ember Lynx kept the ledger legal. The two first-pick cells dropped to 2 and 1. Floors 2, 1, 1 and 4. Choose second pick. Undo restored the original review. |
| Opponent holder | Harbor Club’s blue, red, first and second rights leave Cloud9 grades 8, 9, 6 and 9 respectively under the original plan. Reply floor 6. |
| Print | The practice comparison and single opponent reply table each occupied one A4 landscape PDF page. The comparison shows the first-pick floor falling from 8/9 to 1/9 and keeps the revised second-pick recommendation separate. Browser assertions verified both recommendation sentences and the reason the earlier pick changed them. |
| Browser persistence | Restored an exported plan in a fresh profile, edited a projection with touch, reloaded offline and recovered a cleared local draft. Practice undo survived reload and a cleared comparison, preserving a later holder edit. A stale tab and a simulated quota limit preserved the stored draft and correctly reported temporary changes. |
| Browser accessibility | Keyboard inspection and Escape returned focus. The 390 px touch viewport had no horizontal overflow and the holder controls were 44 px high. The 200% text check at 720 CSS pixels had no horizontal overflow. Axe reported no violations in its WCAG 2 A/AA and 2.1 AA checks across board, reply drawer, ledger, setup and handout. |
| Fresh source archive | `npm ci --offline` installed the three pinned build and test dependencies in an empty source export. The archive included `LICENSE` and `THIRD_PARTY_NOTICES.md`, passed all 18 tests and reproduced `f2c86f4fddabd85c`. |
| Windows launcher | `run.cmd` builds and serves the HTML, JavaScript and manifest over loopback. The server was closed after the check. |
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

A blind internal reader of the earlier PDF saw the blue first cell change from 9 to 2 but missed both recommended rights and the reply that limits each. A second cold read on the revised 0.1.0 output correctly recovered first pick with Ember Lynx at 8/9 and second pick with Thistle Cat plus Kettle Drake at 4/9. The reviewer reproduced a one-page PDF, rated its usability 8/10, and identified the remaining missing link between the ledger change and the first-pick grade drop. I inspected the 0.1.1 PDF with that explanation added and confirmed it still occupies one A4 page.

The independent code and browser review reproduced nine failed checks in the original 0.1.0 probe and four in its extra probe. The reviewer verified corrections in an isolated checkout. The integrated release verified the six added source regressions and the new undo and storage cases in the 11 browser groups above.

The browser run used simulated touch and a headless desktop. It does not cover a physical phone, an assistive-technology session, other browser engines, an independently verified tournament or a professional coaching trial.
