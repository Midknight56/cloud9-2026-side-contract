# Side Contract build checkpoint

December 13, 2026

## Local outcome

The standalone planner opens at Game 3 of an invented best-of-five and can start a blank series. The board supports explicit selection-holder assignment, opponent replies, scenario and card editing, a validated game ledger, local saves, plan interchange, representative print sheets and undo.

| Piece | Path |
| --- | --- |
| Versioned draft model and import checks | src/domain/model.ts |
| Fearless replay and game eligibility | src/domain/series.ts |
| Projections, card legality and review | src/domain/openers.ts and src/domain/contract.ts |
| First Selection and opponent reply branches | src/domain/selection.ts |
| Original practice series and blank board | src/domain/fixtures.ts |
| Board, drawer, ledger, setup and handout | src/app.ts and src/ui/ |
| Static shell, print CSS and local server | public/ and scripts/ |
| Tests, outputs, browser evidence | tests/ and docs/VERIFICATION.md |

Side Contract 0.1.1, build `f2c86f4fddabd85c`, passed 18 Node tests, the 10,000-board independent enumeration and 11 browser check groups. A fresh source archive reproduced the hash and included the proposed MIT license and third-party notices. The practice comparison and single opponent handout each fit one A4 page.

A repeat blind reading of 0.1.0 correctly identified both rights and fallback openings. The 0.1.1 handout also states why the first-pick floor fell. The release fixes cover legal pick names, ledger repair, missing and unsupported holder states, full opponent comparisons, editable roster input, persistent practice undo, keyboard focus and truthful storage feedback. The private media and page draft use 0.1.1. External hosting, license approval, publication and submission remain portfolio steps.
