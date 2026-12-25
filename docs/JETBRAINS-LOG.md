# JetBrains tool log

| Date | Tool | Task | Branch | Result | Minutes |
| --- | --- | --- | --- | --- | --- |
| 2026-12-18 11:49 | Junie task (Junie Lite) | sc-01-prepare | task/01-prepare | finished | 8.1 |
| 2026-12-18 11:56 | Junie review (Junie Lite) | sc-01-review | task/01-prepare | finished | 0.4 |
| 2026-12-18 12:06 | Junie task (Junie Lite) | sc-02-records | task/02-domain | finished | 7.2 |
| 2026-12-18 12:15 | Junie task (Junie Lite) | sc-03-league | task/03-league | finished | 6 |
| 2026-12-18 12:16 | Junie review (Junie Lite) | sc-03-review | task/03-league | finished | 0.3 |
| 2026-12-18 12:30 | Junie task (Junie Lite) | sc-04-starter | task/04-starter | finished | 12.8 |
| 2026-12-18 12:40 | Junie review (Junie Lite) | sc-04-review | task/04-starter | finished | 4.1 |
| 2026-12-18 12:51 | Junie task (Junie Lite) | sc-05-views | task/05-views | finished | 10.3 |
| 2026-12-18 13:01 | Junie review (Junie Lite) | sc-05-review | task/05-views | finished | 5 |
| 2026-12-18 13:16 | Junie task (Junie Lite) | sc-06-release | task/06-release | finished | 11 |
| 2026-12-18 | lane lead, by hand | sc-01 fixes: undo event names (team-!picked-character), side value "none", one name per team id, series length reader | task/01-prepare | tests green, 1,709 games | n/a |
| 2026-12-18 | lane lead, by hand | sc-04 fixes: pairs in second pick cards share no champion; outside check exit code | task/04-starter | tests green | n/a |
| 2026-12-18 | lane lead, by hand | outside check script, rules source and story draft | task/04-starter | 10 of 10 games match | n/a |
| 2026-12-18 | lane lead, by hand | axe scans of the three new views; evidence board picture after review | task/05-views | no violations | n/a |
| 2026-12-18 | lane lead, by hand | inspection fixes in prepare and src | default branch | tests green | n/a |
| 2026-12-18 | PyCharm 2026.3.1 inspect (headless) | prepare folder, Contest profile | default branch | 11 findings (test fixture duplication, test setUp attributes, naming) | 1 |
| 2026-12-18 | WebStorm 2026.3.1 inspect (headless) | src folder, Contest profile | default branch | see docs/INSPECTIONS.json (HTML attribute findings inside template strings, wording, unused exports) | 1 |
| 2026-12-18 13:48 | Junie task (Junie Lite) | sc-07-holder | task/07-round | finished | 6.6 |
| 2026-12-18 13:55 | Junie review (Junie Lite) | sc-07-review | task/07-round | finished | 3.7 |
| 2026-12-18 | lane lead, by hand | 0.4.1: prepare adds wins after a loss and after a win (test first), holder table style, README and workflow story from the log, submission folder moved out | default branch | tests green | n/a |
| 2026-12-18 | PyCharm 2026.3.1 inspect (headless) | prepare folder, Contest profile, fresh index | default branch | findings in test helpers only (duplicated fixture code, setUp attributes) | 1 |
| 2026-12-18 | WebStorm 2026.3.1 inspect (headless) | src folder, Contest profile | default branch | see docs/INSPECTIONS.json | 1 |
| 2026-12-19 11:24 | Junie task (Junie Lite) | sc-10-fonts-test | task/look-050 | finished | 1.5 |
| 2026-12-19 12:10 | lane lead, by hand | Versus look 0.5.0: League split, bar chart, loser bar, portraits (tool tools/bundle_icons.py), Archivo, hinge artwork retired; League view tests written first | task/look-050 | done | - |
| 2026-12-19 11:29 | Junie review (Junie Lite) | sc-look-review | task/look-050 | finished | 4 |
| 2026-12-19 12:09 | PyCharm 2026.3.1 inspect (prepare) | Contest profile, fresh index, final 0.5.0 code | main | 13 findings: test helper style only (unittest setUp names, two duplicated fixture lines); no product code finding | 1 |
| 2026-12-19 12:11 | WebStorm 2026.3.1 inspect (src) | Contest profile, fresh index, final 0.5.0 code | main | 140 findings: template string noise (118 attribute values built by concatenation, 19 grammar notes on joined text, 2 duplicated lines); no defect | 1 |
| 2026-12-23 10:20 | JetBrains Air (command line tool, one coding agent) | docs/tasks/11-air-fault-hunt.md: 8 possible faults checked; the worst one fixed with a test that failed first: a corrected game winner left the wrong First Selection holder on the board | air-hunt | finished | 2.7 |
| 2026-12-23 10:40 | Junie task (Junie Lite) | sc-12-series-team | air-hunt | finished | 7.2 |
| 2026-12-23 10:52 | lane lead, by hand | after task 12: one result line of the browser check put back; the check of a broken saved plan now waits for the page to load it | air-hunt | done | - |
| 2026-12-23 10:57 | Junie review (Junie Lite) | sc-12-review | air-hunt | finished; it read only the loose fault report, and ran the 61 node tests: all pass | 4.1 |
| 2026-12-23 11:05 | Junie review (Junie Lite) | sc-12b-review | air-hunt | finished; it read the whole branch: no defect found | 3.4 |
| 2026-12-23 12:17 | PyCharm 2026.3.1 inspect (prepare) | Contest profile, fresh index, code after the fault hunt | air-hunt | 12 findings: test helper style only (unittest names, two duplicated fixture blocks); no product code finding | 0.6 |
| 2026-12-23 12:18 | WebStorm 2026.3.1 inspect (src) | Contest profile, fresh index, code after the fault hunt | air-hunt | 139 findings: template string noise (118 attribute values built by concatenation, 19 grammar notes on joined text, 2 duplicated lines); no defect | 0.8 |
| 2026-12-23 14:04 | lane lead, by hand | 12 px of space between the menu rows on a phone and between the two buttons of the last game in the ledger, with a test on ten widths that failed first | film-take | done | - |
| 2026-12-23 14:04 | lane lead, by hand | words and dates in the tables stay whole and every table fits its card, in seven screens and nine widths, with a test that failed first | film-take | done | - |
| 2026-12-23 14:23 | lane lead, by hand | the opponent page: "After a loss" and "After a win" stand side by side again (a rule for the League page also hit this page and left an empty place), with a test on nine widths that failed first; the count in the headline stays on one line | film-take | done | - |
| 2026-12-24 06:07 | lane lead, by hand | the bar chart on the League page: in seven of eleven window widths a heading of two lines pushed its bars 16 pixels below the bars beside it. All bars of a row share one base line now. On the Tracker the first pick box touched the draft order; 14 pixels stand between them now. Both with tests that failed first | one-base-line | done | - |
| 2026-12-24 17:06 | lane lead, by hand | in the engine of Safari the hidden end of a long choice in a list counted as page width. The Setup page was 18 pixels wider than a phone of 320 pixels. Each list paints only inside its own box now, with a test on nine widths that failed first, and measured in the engine of Safari at 320 and 390 pixels | safari-width | done | - |
| 2026-12-24 17:38 | lane lead, by hand | Safari on an iPhone zooms in when a finger opens a box with letters under 16 pixels, and the page stays zoomed. The page asks Safari on an iPhone not to do that. Two fingers still zoom, and no other browser gets the line. The page also asks each phone to leave the letters at their size when the phone lies on its side. The new check in tests/browser-check.mjs opens the page as an iPhone and as another browser, and failed first | iphone-boxes | done | - |
| 2026-12-24 19:17 | lane lead, by hand | we opened the page in Safari on a Mac and on a simulated iPhone. Safari ignores the inner space and the smallest height of a list, so the lists were thinner there than in other browsers. Each list has a set height now. After a mouse press Safari also put a frame around the part that has the focus, as if a key had moved there. The frame waits for a key now, as in other browsers. An iPhone drew the small arrow signs as blue pictures. They ask for the plain sign now. The new checks in tests/browser-check.mjs put these habits of Safari on the page and failed first. Real presses on the simulated iPhone also showed that a text box with small letters zooms the page there and a list does not | safari-shapes | done | - |
| 2026-12-24 19:52 | lane lead, by hand | pictures of a small simulated iPhone showed two faults that other phones had too. The round VS sign covered a part of the number beside it on phones of 360 and 375 pixels, and after the review the reply cards cut names such as Jarvan and Bard in two up to 390 pixels. The numbers get smaller with the screen now, and the names go below the portraits when a whole name does not fit beside them. The new check in tests/browser-check.mjs reads the sign at seven phone widths and the names at sixteen widths, also with longer names, and failed first | phone-words | done | - |
| 2026-12-24 21:16 | lane lead, by hand | a test on a Mac opened the page twice at one address and got a broken page. The service worker answered every unknown address with index.html. On the local tool of the web host we then found the greater fault behind it: the host sends index.html to the folder address with a redirect, the worker kept that answer, and Chrome and Safari refuse a kept answer with a redirect. The second visit showed an error page. The worker keeps the folder address now and leaves unknown addresses to the host. The new tests/web-host.mjs failed first on the second visit | web-host | done | - |
