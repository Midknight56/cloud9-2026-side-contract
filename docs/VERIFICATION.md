# Verification

December 13, 2026

The verified local static build used for these checks is `faab5741cf052748` with 16 offline assets. Tests ran on Windows 11 with Node 24.19.0 and headless Chromium 159.0.8154.6. The Chromium run used separate desktop and touch profiles and a server bound to 127.0.0.1.

| Check | Result |
| --- | --- |
| Domain and readiness | 12 tests passed. Included both series lengths, 0/10/20/30/40 prior-pick exclusions, the clinch, expired bans, disabled and repeated champions, illegal projections, card conflicts, zero vs unknown, review invalidation, and versioned round-trip. |
| Independent arithmetic | 10,000 of 10,000 grade boards matched branch-by-branch. Giving Cloud9 First Selection raised the modeled floor on 5,460 boards, lowered it on 2,730 and left it equal on 1,810. This evenly enumerated test has no probability interpretation for real series. |
| Original Game 3 | Blue first 9, blue second 4, red first 8, red second 6. Floors 4, 6, 8 and 4. Choose first pick. |
| Revised Game 3 | The exact Game 2 substitution of Tarn Lark with Ember Lynx kept the ledger legal. The two first-pick cells dropped to 2 and 1. Floors 2, 1, 1 and 4. Choose second pick. Undo restored the original review. |
| Opponent holder | Harbor Club’s blue, red, first and second rights leave Cloud9 grades 8, 9, 6 and 9 respectively under the original plan. Reply floor 6. |
| Print | The before and after comparison and opponent reply table each occupied one A4 landscape PDF page. Browser assertions verified the recommended right, opponent action, prepared card, side and worst grade on both halves of the comparison. |
| Browser persistence | Reloaded while offline, restored the exported plan in a fresh browser profile, edited a scenario with touch input, cleared the local draft and recovered it with Undo. |
| Browser accessibility | Keyboard inspection and Escape returned focus. The 390 px touch viewport had no horizontal overflow and the holder controls were 44 px high. The 200% text check at 720 CSS pixels had no horizontal overflow. Axe reported no violations in its WCAG 2 A/AA and 2.1 AA checks across board, reply drawer, ledger, setup and handout. |
| Earlier clean source archive | `npm ci --offline` installed the three pinned build and test dependencies. The archive of the earlier version passed all 12 tests and reproduced `ba25f1e12dc0c3c9`. |
| Windows launcher | `run.cmd 43794` built and served the expected HTML (200), JavaScript MIME type and 16-asset manifest. Both test server ports were closed afterward. |
| Browser requests | 18 distinct loopback requests, zero external requests and zero captured page errors. |

## Artifacts

- [Practice board](evidence/board.png)
- [Red-first reply](evidence/reply.png)
- [Touch viewport](evidence/board-touch.png)
- [Original and revised comparison PDF](evidence/comparison.pdf)
- [Opponent reply PDF](evidence/opponent-handout.pdf)
- [Browser check JSON](evidence/browser-check.json)

## Tool inspection

The first actual WebStorm 2026.3.1 inspection found 115 zero-length `HtmlWrongAttributeValue` warnings where the IDE parsed attribute fragments made by TypeScript string interpolation. The generated controls use complete attribute values. The browser checks exercise these controls and axe checks the resulting DOM. Ten `GrazieInspection` reports flagged the same “first bans first” wording in the scenario editor. The copy now says “The team with first pick opens the ban phase.” The second CLI run still reported the 115 zero-length interpolation warnings and returned no grammar warnings. The raw reports stay in the portfolio’s internal evidence location.

## Comparison review

A blind internal reader of the earlier PDF saw the blue first cell change from 9 to 2 but missed both recommended rights and the reply that limits each. The revised board and comparison name the action and fallback together. The comparison preserves every right’s grade in a compact row and shows the two replies that determine the recommendation. I inspected the rendered PDF after the fix. A repeat blind reading is a separate portfolio check.

The browser run used simulated touch and a headless desktop. It does not cover a physical phone, an assistive-technology session, other browser engines, an independently verified tournament or a professional coaching trial.
