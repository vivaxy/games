# 15 Puzzle score backup and restore

## Behavior

Place Import and Export next to History in Scores. Export saves the settled
attempts in `15-puzzle-scores-YYYY-MM-DD.json` using the player's local date.
Include DNF and attempts kept in memory. Exclude the active attempt, derived
statistics and unrelated storage. The JSON object contains `game` set to
`15-puzzle`, `version` set to 1 and an `attempts` array. Each attempt preserves
its `key`, `timeMs`, `steps`, `endedAt` and `dnf`.

Validate the whole file before asking for confirmation. Reject an empty history,
duplicate keys within the file, invalid records and unsupported formats. Show
the local and backup counts and warn that replacement is irreversible. Focus
Cancel by default. Cancel and Escape leave history unchanged. Only explicit
confirmation replaces the entire history with the backup. If local scores change
during confirmation, ask the player to retry.

Keep the board, steps and running timer unchanged. Recompute Single, Ao5, Ao12
and Best using the [existing score rules](2026-11-25-15-puzzle-scores.md). Offer
no separate clear action.

Show the successful import next to History in smaller gray text. Keep History,
the message and both buttons on one line. On narrow screens, reduce button
padding and gaps, then show just “Imported” if the count does not fit. Keep
progress and errors below the row.

## Storage

Keep existing attempts readable without a migration. Write the entire restore in
one
[localStorage setItem](https://html.spec.whatwg.org/multipage/webstorage.html#dom-storage-setitem)
call before removing any old records. The restore includes a fresh identifier so
a reload can distinguish old records from games played after the restore. Keep
saving new attempts under independent keys for simultaneous tabs. Only discard
previous in-memory scores after a successful replacement.

A failed write leaves the previous history intact. The restore needs enough free
space to write the backup while the previous individual records still exist. If
cleanup is interrupted after the write, only the new history is active.

## Verification

- Run the Node tests for validation, replacement, failure handling, storage
  isolation, score ordering, new attempts and statistics.
- In Chromium, download a backup and import it over different local scores.
  Check both counts, default focus, Cancel, Escape, confirmation and reloading.
  Compare the history, statistics and re-exported IDs.
- Check a full storage quota, an interrupted cleanup, simultaneous tabs, a
  running game, keyboard input and small touch screens.
- Check that the row stays on one line from 320 px to desktop widths with and
  without a successful import. Check that the count returns when space is
  available and errors still appear below the row.

## Verification results

All 38 Node tests, Prettier and `git diff --check` passed. The tests cover
original and restored history, attempts held in memory and a new attempt whose
generated key matched a key just restored by another tab.

In Chromium 153, a desktop download with 14 attempts, including a DNF, replaced
three unrelated attempts in a touch-enabled browser context. The history,
re-exported IDs and data, Single, Ao5, Ao12 and Best matched after reload. The
board and steps stayed fixed and the timer continued. Finishing the game added
one attempt. Repeating the restore returned the count from 15 to 14.

Cancel, Enter on the default Cancel button and Escape preserved every stored
value. Invalid files, duplicate keys and empty histories were rejected before
confirmation. A full localStorage quota left both the previous record and its
statistics intact after reload. Retrying after freeing space restored all 14
attempts. A simulated write error preserved a previous backup plus a later DNF.
An interrupted cleanup left old keys invisible after reload.

A new score in a second tab invalidated an open confirmation. Retrying replaced
all 201 attempts with 14. Both tabs agreed after a further restore and
independent solves. The checks covered keyboard, mouse and simulated touch
input. Layouts were checked at 320 × 568, 390 × 844, 640 × 320, 844 × 390 and
1280 × 800. Physical phones were not tested.

The History row remained 44 px high without horizontal overflow at 14 viewport
widths from 320 to 1280 px in Chromium. At 320 px the message read “Imported”.
At 390 px the count appeared in “Imported 14.” Restoring 1,000 attempts also
kept the row on one line and resizing to desktop revealed the count. Errors
appeared below the row. A new import, an export or reopening Scores cleared the
previous success message.

The taller buttons use 16 px of the previous space above History. At 320 × 568,
the Close button matched its position before this change with 0, 1, 2 and 14
attempts. Both versions have an existing touch issue at that size. When Close
appears under the tap that opens Scores, the browser can also activate Close.
The History layout change leaves the input handling unchanged.
