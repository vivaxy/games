# 15 Puzzle mouse and touch controls

## Behavior

Click or tap a numbered tile in the row or column of the empty space to move the
space to that cell. Count each cell crossed as one step and stop on a solved
board. Ignore the space, gaps and other tiles. Show the hand cursor over a
playable tile while the mouse is idle.

Start following a drag on the first move. Keep the half-cell threshold for each
step. Moving more than 6 CSS pixels from the press cancels the click for the
entire gesture, even after returning to the origin. Release must never perform
both actions. A cancelled gesture cannot click. Keep the original
[score rules](2026-11-25-15-puzzle-scores.md) and
[keyboard controls](2026-12-15-15-puzzle-keyboard.md).

## Verification

- Run the Node tests for scoring, keyboard and pointer input.
- Check desktop and touch input in Chromium, including scale changes, cursor
  feedback, multiple steps, cancellation, Scores, Scramble and stored results.
- Compare repeated touch drags on a fixed board against commit `6b01000`. Count
  canvas bounds reads and steps. Measure intervals between canvas draws and time
  from pointer event dispatch to drawing the updated space.

## Verification results

All 17 Node tests passed, including six new pointer tests. The existing keyboard
tests now share their fixture with the pointer tests in
`15-puzzle/__tests__/input.test.mjs`.

Chromium 153 exercised mouse input at 1280 × 800 and simulated touch at 390
× 844. Clicks and taps moved several cells and stored the expected step counts.
Invalid clicks and cancelled gestures left the timer stopped. Dragging back to
the origin did not cause a click. A fast drag beyond the canvas kept the space
on the edge and a reversal moved it immediately. Resizing during a press
cancelled it. Scores scrolled by touch and history survived a reload.

### Drag measurements

In the same headless Chromium session, alternate the baseline and the working
tree for four runs each. Start the space at the top right. Send four vertical
round trips per run at 60 touch moves per second, 124 moves in total per run.
Observe the space as the canvas draws it. Both versions counted 16 steps per
run.

| Metric                                                                 | `6b01000` | Working tree |
| ---------------------------------------------------------------------- | --------: | -----------: |
| Canvas bounds reads per drag                                           |   119–123 |            1 |
| Median interval between draws                                          |   16.7 ms |      16.7 ms |
| 95th percentile interval between draws                                 |   17.3 ms |      17.5 ms |
| Intervals over 25 ms                                                   |  3 of 537 |     0 of 526 |
| 95th percentile from pointermove dispatch to drawing the changed space |    0.4 ms |       0.2 ms |

The last metric samples the most recent move before each changed draw. It
excludes display latency. These results cover simulated input on this machine.
Physical touchscreens and embedded browsers remain untested.
