# 15 Puzzle drag origin

## Behavior

Decide once on pointer down whether a drag can move the board. Use the entire
drawn grid, including the space, gaps and inner padding. A drag that starts
there continues anywhere on the page, including outside the canvas and back.
Starting outside leaves the board, steps and timer unchanged.

Keep the [click tolerance](2026-12-16-15-puzzle-pointer.md). A short press that
crosses the grid boundary cannot click a tile or a control on release. Keep
Scramble, Scores, the copyright link and keyboard controls working.

## Verification

- Run the Node input and score tests. Cover all four edges, gaps, crossing the
  boundary within the click tolerance and dragging away from a button and back.
- Check mouse and simulated touch in Chromium on a fixed board. Verify the
  displayed steps, timer, space and stored results before and during play.
- Compare repeated touch drags with `10a8c25`. Count canvas bounds reads, steps
  and time from pointer movement to drawing the space.

## Verification results

All 21 Node tests passed, including four new cases. Before the fix, three of
those cases reproduced unintended moves. The fourth confirmed that the grid
padding and gaps already allowed dragging.

In Chromium 153, mouse input at 1280 × 800 and simulated touch at 390 × 844
could leave the canvas and return during a drag. Starting outside the grid did
not move the space or start the timer. This included sliding 6 CSS pixels from
just outside the grid onto a playable tile, which previously counted three
steps. Dragging from a button and back did not activate it. Clicks, taps, the
copyright link request and keyboard controls worked. Reloading preserved the
four expected DNFs with 6, 2, 1 and 7 steps.

Compared with `10a8c25`, both versions produced the same results in four runs
each in headless Chromium. Each run sent 124 touch moves over four vertical
round trips, counted 16 steps and read the canvas bounds once. The median
interval between draws was 16.7 ms and the 95th percentile was 17.5 ms. The 95th
percentile from pointer movement to drawing the changed space was 0.3 ms across
496 samples per version. These measurements exclude display latency. Physical
touchscreens and embedded browsers remain untested.
