# A fault hunt with JetBrains Air

23 December 2026. A coding agent ran inside JetBrains Air (the command line tool) in its own copy of this repo. Its whole brief was one page: [the task file](tasks/11-air-fault-hunt.md). All tests were green before it began. The job: find one real fault that the tests miss, prove it with a test that fails, then fix it. The run took 2.7 minutes.

## What it looked at

| # | Where | How a coach meets it | Real? | What happened then |
| --- | --- | --- | --- | --- |
| 1 | Real series | Load a real series, then correct the winner of the last game. The next game keeps the First Selection holder of the old result. | Yes | Fixed in this run |
| 2 | Real series | Set our team to one with no games in 2026, for example 100 Thieves, and load one of its series. The app refuses, or loads the other team. | Yes | Fixed by Junie, [task 12](tasks/12-series-team.md) |
| 3 | Board text | All choices tie and the text names only one. | No | The text has a line for each of them |
| 4 | Opponent panel | A matchup with 0 games gives a broken number. | No | It says "none" |
| 5 | Import | A cut short, wrong or very long file replaces a good plan. | No | All four files were refused, and the plan stayed |
| 6 | Import | A file with an unknown champion loads with no message. | No | The list says it is outside the event pool |
| 7 | Handout | The handout shows other grades than the board. | No | The same grades on both |
| 8 | The numbers | The LCS 2026 numbers are wrong. | No | Counted again from the data: red first pick in 139 of 205 games, blue won 120 of 205. The same |

## The fault it fixed

In this ruleset the team that lost the previous game holds First Selection. A loaded series sets that holder. When the coach corrected the winner, the holder stayed. The board would then answer for the wrong team.

The fix from the hunt cleared the holder of the next game when the winner changed, and the board asked the coach to set it.

On 25 December we went one step further, by hand. Both rulebooks give the choice to the team that lost the last game ([rule text](RULES-SOURCE.md)). So a corrected winner now moves the choice to the team that lost the corrected game, and the board says why: "LYON lost Game 2. The loser chooses next." The test below was the first version. It is called "a corrected winner gives First Selection to the team that lost that game" now, and it asks for that team ([league.test.mjs](../tests/league.test.mjs)).

## The test failed first

```text
a corrected winner clears the next-game holder that came from the wrong result
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
  'away' !== null
tests 11
pass 10
fail 1
```

## How the result was checked

- The fix was taken out again: the new test fails. With the fix back, every test passes.
- Junie fixed fault 2, with the tests first.
- Junie then reviewed the whole branch and found no defect.
- All suites ran on the finished branch: 61 Node tests, 18 Python tests, the browser check and the single file build.
- A plan that was saved with a wrong holder before the fix is not repaired. Set the holder again.
