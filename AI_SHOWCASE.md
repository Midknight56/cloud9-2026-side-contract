# Letting the opponent answer

A separate enumeration covers the opponent’s reply. In the practice fixture, Blue side contains a grade-9 opener. Taking Blue side lets the opponent give Cloud9 second pick, which has a prepared grade of 4. Taking First pick guarantees 8 across the two sides in that same model. The independent test enumerates each response directly and matches the production solver on all 10,000 boards.

A second check makes the failure visible. Changing one earlier legal pick removes Ember Lynx from both first-pick plans. The displayed recommendation moves from First pick at 8 to Second pick at 4. The [one-page comparison](docs/evidence/comparison.pdf) names the edit and each fallback. The [opponent reply handout](docs/evidence/opponent-handout.pdf) shows how the other holder changes the calculation.

During implementation, the first browser-generated comparison ran to two pages. The revised sheet groups identical projected bans and repeated response cards while keeping every weakest scenario. Chromium then verified the practice comparison and opponent sheet at one A4 landscape page each. WebStorm inspected the TypeScript project and flagged one repeated phrase in the editor. It also flagged zero-length HTML attribute fragments at interpolation sites. Chromium exercised the rendered controls, axe checked the results, and the editor copy was revised. [Measured results](docs/VERIFICATION.md)

A blind internal reader of the first one-page comparison saw one opening drop from 9 to 2 and missed both recommended rights. The next version of the sheet gives the recommendation and limiting reply a clear place at the top and checks the full sentences against both the board and the print view. The WebStorm run, blind reading and browser assertions cover different parts of the workflow. [Current comparison](docs/evidence/comparison.pdf)

The example uses invented preparations. The enumeration establishes the solver result on the modeled boards. It makes no claim about real win rates, unmodeled bans or the performance of a professional coach. The record covers the tools and checks listed here.
