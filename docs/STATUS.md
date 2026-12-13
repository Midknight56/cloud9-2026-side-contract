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

`faab5741cf052748` passed 12 domain tests, the 10,000-board independent enumeration and nine browser check groups. The two PDF examples each fit one A4 page. The comparison now leads with the recommended right, opponent choice, fallback card and worst grade. The original comparison had obscured those answers for a blind reader. **Status is local verified.** A repeat blind reading, external hosting, licensing, publication and submission remain portfolio-side actions.
