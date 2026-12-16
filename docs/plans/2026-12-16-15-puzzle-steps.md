# 15 Puzzle step count

## Behavior

Display the current count followed by a fixed Steps label at the right edge of
the board. Keep the existing number size and right-align the digits so longer
counts extend to the left. Use the same smaller type as the score labels.
Reserve the right half of the header for this display.

Only change [Stepper rendering](../../15-puzzle/index/puzzle/stepper.js). Keep
the [move count](2026-12-16-15-puzzle-pointer.md), timer, restart and
[stored scores](2026-11-25-15-puzzle-scores.md) unchanged.

## Verification

- Run the Node tests and verify that the number and label keep separate, fixed
  right edges at different digit counts.
- Check desktop and mobile layouts in Chromium. Compare the rendered label
  across counts, check separation from the timer and verify the count after a
  solve and a restart.

## Verification results

All 28 Node tests passed, including the new step count rendering test. Prettier
and `git diff --check` passed.

In Chromium 153, screenshots at 1280 × 800, 390 × 844 and 320 × 568 showed
identical pixels in the Steps label area within each viewport for 0, 42 and 128
steps. The label also stayed fixed as the count changed from 9 to 10 and from 99
to 100. A separate canvas check with 123 minutes and a ten-digit count showed no
overlap between the timer, count and label.

After 128 keyboard moves, a simulated tap moved three cells. The displayed count
and saved Single both showed 131 steps. R reset the display to zero and Scores
still showed 131 steps after reload. Physical phones were not tested.
