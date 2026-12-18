# Side Contract build checkpoint

## 0.4.1

The League screen shows how the team that lost the previous game did, by the side and pick order it ended up with, and a caution that blue's win rate mixes the side with the team. The app has a favicon. The `submission` folder moved out of the repo. The README and the workflow story are rewritten from the log.

December 18, 2026

## 0.4.0 local review

Build `b873b1c2d0b54c1d` opens on real League facts. It adds the opponent panel and tracker, starter plans from League data, series loading, and the real Cloud9 Kia default plan. The Windows portable package and new evidence are recorded in [verification](VERIFICATION.md).

## 0.3.1 local review

Team names use the same comparison as roster and scenario names. A forcing opponent choice now shows the gap and both zero-grade replies on the board and on paper. See the [versioned checks](VERIFICATION.md) for the invented practice case. The earlier releases and their evidence remain separate.

## 0.3.0 local review

The desktop header now uses a native SVG drawing of a hinge. See the [versioned results](VERIFICATION.md) for the rendered and missing-image checks, fresh Windows portable package and earlier evidence. Prior release artifacts remain separate.

## 0.2.0 local review

Build `857fc3dc0a9d4add` distinguishes the recommended right and limiting reply from a coach's inspected choice. It retains local edits when the optional hinge is unavailable. Use the [versioned results](VERIFICATION.md) for this revision. Older images and recordings refer to earlier builds.

## Earlier local outcome

The [prior test record](VERIFICATION.md) covers the updated practice swap and tied replies in build `34ed6ba7d8970d76`. The earlier milestones below retain the original recording versions.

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

A repeat blind reading by a separate automated reader on 0.1.0 correctly identified both rights and fallback openings. The 0.1.1 handout also states why the first-pick floor fell. The release fixes cover legal pick names, ledger repair, missing and unsupported holder states, full opponent comparisons, editable roster input, persistent practice undo, keyboard focus and truthful storage feedback. External hosting, license approval, publication and submission remain portfolio steps.

The recorded 0.1.2 build, `0e6ed6f305a51ff4` from `4450f7e`, fixes the second automated review's print, roster, Setup, Undo, saved-plan and accessibility issues. Successful board messages appear beside the board controls. All 22 tests passed in a new source extraction. The final project browser run passed 11 groups, including enlarged text at both 720 and 390 CSS pixels. The refreshed 126-second release film was captured from this build.

The exact 0.1.1 and final 0.1.2 Windows ZIPs both launched from an extracted folder, reloaded with the server stopped and the browser offline, and restored an exported plan in a fresh profile. The final 0.1.2 smoke also verified that Swap, review and Undo notices stay inline and leave the practice controls exposed. Both loopback servers were closed after testing.
