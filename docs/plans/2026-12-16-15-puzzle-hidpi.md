# 15 Puzzle high DPI canvas

## Behavior

Keep the board, text and buttons at their current display sizes and positions.
Size the [canvas](../../15-puzzle/index/canvas.js) backing buffer to its CSS
width and height multiplied by the device pixel ratio, rounded to whole pixels.
Adapt to window resizing and rotation. Keep drawing in 800 × 1200 coordinates by
setting the context transform when the buffer changes.

Map [pointer input](../../15-puzzle/index/input.js) from the displayed bounds to
the same 800 × 1200 coordinates. Keep the existing bounds cache, swipe threshold
and click tolerance.

## Verification

- Run the Node tests, including checks for the canvas dimensions, transform and
  pointer coordinates at different resolutions.
- Compare Chromium screenshots at 1×, 2× and 3×. Check the layout, button and
  tile targets, swipes and keyboard controls after resizing or rotation.
- Compare frame intervals and bounds reads during mouse and simulated touch
  drags before deciding whether to limit the buffer size.

## Verification results

All 30 Node tests passed. Prettier and `git diff --check` passed.

Chromium 153 screenshots showed sharper text and tile edges at 2× and 3×. The
display bounds stayed the same at all three sizes.

| Viewport and pixel ratio | CSS size  | Buffer before | Buffer after |
| ------------------------ | --------- | ------------- | ------------ |
| 1440 × 900 at 1×         | 600 × 900 | 800 × 1200    | 600 × 900    |
| 1440 × 900 at 2×         | 600 × 900 | 800 × 1200    | 1200 × 1800  |
| 390 × 844 at 3×          | 390 × 585 | 800 × 1200    | 1170 × 1755  |

At 2× on desktop and 3× on the simulated phone, each run used three drags of 100
pointer moves. Each drag counted eight steps and read the canvas bounds once.
Median intervals between draws stayed at 16.7 ms. The 95th percentile changed
from 17.6 to 16.9 ms for mouse input and from 17.4 to 17.2 ms for touch input.
These measurements cover drawing in headless Chromium. They exclude physical
screen latency. No resolution cap was needed in these tests.

Changing the pixel ratio alone between 2×, 1.25× and 1× updated the buffer.
Resizing during a drag ended the gesture. A drag starting outside the board did
not move a tile. After resizing to 971 × 761 at 1.25× or rotating to 844 × 390
at 3×, keyboard input, tile selection, Scramble and Scores worked. Both solves
saved three steps. Rotating back during the fireworks preserved the result, and
Scores showed the saved attempt after reload. Physical phones were not tested.
