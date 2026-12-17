# 15 Puzzle local modules

## Behavior

Load the event emitter and the tile animation easing function from
[local modules](../../15-puzzle/vendor/) so a failed UNPKG request cannot
prevent 15 Puzzle from starting. Keep the browser's native module loading, the
input event arguments and the 100 ms tile animation unchanged.

Use the two files served by UNPKG from `event-based-framework@0.0.0`. Record
their paths and license notices with the files. Import them directly in
[Input](../../15-puzzle/index/input.js) and
[Tile](../../15-puzzle/index/puzzle/tile.js). Load the same code in the Node
[input tests](../../15-puzzle/__tests__/input.test.mjs) by removing the module
substitutions.

## Verification

- Compare the browser responses with the verified npm package and compare the
  local modules after formatting.
- Run all Node tests, including the position of a moving tile before it settles.
- Block UNPKG in Chromium. Confirm that starting and reloading the game send no
  requests to UNPKG. Compare tile positions with the original version and check
  keyboard, mouse and simulated touch input, restart cancellation and Scores.

## Verification results

The original Chromium responses matched the corresponding files in the
SHA-512-verified npm archive for `event-based-framework@0.0.0` byte for byte.
The checked-in copies match those files after Prettier formatting. See the
[source and license notices](../../15-puzzle/vendor/LICENSE).

All 31 Node tests passed. The new test failed with the former linear easing
substitute and passed with the real curve. Prettier and `git diff --check`
passed.

In Chromium 153 the original game sent two UNPKG requests and followed two
redirects per load. With UNPKG blocked, the updated game made zero UNPKG
requests at startup and on reload. The number tile and space had identical
positions before and after the change at 0, 10, 25, 50, 75, 90, 99, 100 and 120
ms after a keyboard move on a fixed board.

Keyboard, mouse click and drag, simulated tap and swipe completed the same
seven-step game. Cancelling restart preserved the attempt. Scores showed one
seven-step Single after reload. A separate local server under
`/games/15-puzzle/` served all 16 game scripts with external requests blocked.
The site's shared `/cm.js` was unavailable on the local server before and after
the change. The board rendered and Scores opened in both cases.
