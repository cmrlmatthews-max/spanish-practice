# Changes for the shared UI library (pilot)

This file lists the changes that adopt `/shared-ui/` (tokens, base rules, shell script) in Spanish practice.
The audit of commit 6ff16fc found the problems. The look stays the same: paper, ink, rosa, marigold, cobalt,
Anton display type, hard shadows, square corners.

## New and changed files

| File | Change | Audit problem |
|---|---|---|
| `index.html` | Loads `/shared-ui/tokens.css`, `/shared-ui/base.css`, `css/theme.css`, then `css/styles.css`. Loads `/shared-ui/shell.js` before the app scripts. Sets `data-scheme="light"` on `<html>`. Adds two empty slots for the hub link. | Shared tokens; hub link |
| `css/theme.css` (new) | Maps the palette to every color role of the theme contract (light scheme only). Holds the module colors, the display font, and the progress track color. | Shared tokens; contrast |
| `css/styles.css` | Spacing, type sizes, 44 px targets, and border width use tokens. Colors move to `theme.css`. Fixes below. | See below |
| `js/app.js` | `SharedUI.init`, hub links, page title, focus move, scroll to top on a route change, and a hash parser that accepts `?ex=n`. | Problems 10, 13; hub link |
| `js/runner.js` | Saves and restores the exercise position. Writes `#lesson/<id>?ex=<n>`. Writes the hub resume record. Adds the Resume button. | Problem 13; hub resume |
| `js/storage.js` | Adds `getPosition`, `setPosition`, `clearPosition`. They use one new storage name per profile: `spanish-position-<profile>`. | Problem 13 |
| `js/ex-listen-choose.js` | The accessible name of a picture choice holds the lesson `label`: "Picture 1: airplane". | Problem 9 |

## Fixes

1. Error text color (problem 3). `.status.error`, `.sv-error`, and the listening Record label use `--danger-text` (#C0281F).
2. Green chip (problem 4). The green fill is #1A7F37, so white text on it passes. The verdict band, the pass border, and the green score number use the same green.
3. White on rosa. Rosa moves from #E4007C to #DC0076. The shift is small and keeps the look. White on rosa goes from 4.58 to 4.88.
4. Yellow score number (problem 5). The number sits on an ink plate. The yellow stays as the accent. The green and red numbers need no plate.
5. Progress track (problem 11). The track is ink. The rosa fill is 3.57 to 1 against the track.
6. Small buttons (problem 1). Back, Settings, and Exercises use `min-height: var(--hit-min)` (44 px on touch screens).
7. Smallest text (problem 2). `.run-jump-type` is 12 px (`--text-xs`).
8. Focus ring (problem 6). The ring is the two-tone ring of `base.css`: ink outline, white inner line. The old cobalt ring is gone. `styles.css` adds the white line to the buttons that draw their own shadow.
9. `vh` (problem 8). The profile block height has a `dvh` line after a `vh` fallback line.
10. Picture choices (problem 9). See the table above. The English label is the same information that a sighted user gets from the picture.
11. Route change (problem 10). On a real route change the page scrolls to the top, focus moves to the screen heading (`SharedUI.focusTo`), and `document.title` becomes "<screen> · <app name>". A redraw of the same route keeps focus and scroll.
12. Position in a lesson (problem 13). Each exercise saves its index. The hash shows `#lesson/<id>?ex=<n>`, with n from 1. The Start view shows "Resume at exercise n" when a saved index above 0 exists. The saved index (or the `?ex=` hint if nothing is saved) is used. Finishing the lesson clears it.
13. Hub record. `SharedUI.init` runs at startup. `SharedUI.resume.set` runs when a lesson opens and when the exercise changes. The label is "<lesson title>, exercise n". At the end of a lesson the record says "<lesson title>, done" and points at the lesson list.
14. Hub link. The profile screen and the lesson list show `SharedUI.hubLink()`, styled as a small outlined button (44 px high). The tool does not load `shell.css`. It styles `.ui-hublink` itself in `styles.css`.

## Contrast numbers (WCAG relative luminance, computed with a script)

| Pair | Old | New | Required |
|---|---|---|---|
| Error text (.status.error, .sv-error, listening Record label): red on paper | 4.24 | 5.24 | 4.5 |
| Good-word chip and pass verdict band: white on green | 4.21 | 5.08 | 4.5 |
| White on rosa (lesson meta 12 px, rosa bars) | 4.58 | 4.88 | 4.5 |
| Yellow score number (72 px): old yellow on paper, new yellow on ink plate | 1.63 | 9.50 | 3.0 |
| Progress track against paper (non-text) | 1.35 | 15.47 | 3.0 |
| Progress fill vs track (rosa vs track) | 3.01 | 3.57 | 3.0 |
| Green on paper (pass border, check, green score number) | 3.74 | 4.51 | 3.0 |
| Rosa on paper (non-text: outline, bar) | 4.07 | 4.34 | 3.0 |
| White on red (fail band, red chip) unchanged | 4.77 | 4.77 | 4.5 |
| Ink on yellow chip unchanged | 9.29 | 9.29 | 4.5 |
| Focus ring ink on paper (new) vs cobalt on paper (old) | 7.75 | 15.47 | 3.0 |
| Focus inner line white vs ink border (new) | 1.00 | 17.40 | 3.0 |

The theme contract check passes: `node /home/claude/build/shared-ui/check/contrast.mjs /home/claude/build/shared-ui/tokens.css css/theme.css`.

## What is not changed, and why

- Lesson content, Azure logic, scoring, and all existing storage names and formats. The only new name is `spanish-position-<profile>`. The progress backup does not include positions.
- The `0.8rem` kicker and button size (12.8 px) and the `0.95rem` button size (15.2 px) stay. No token is within 1 px, and a change would alter the look. Both are above the 12 px floor.
- Display sizes (the masthead, the 64 px profile names, 2 rem to 4.5 rem headings) stay because they are part of the look. Odd spacing values (6, 10, 14, 18, 28 px) stay for the same reason.
- No `transition` exists in the tool, so no duration token is used. The spinner turns at 0.9 s. It is a loading indicator, and the existing reduced-motion rule stops it.
- The papel picado strip still has polygons for 658 px (problem 7, no width breakpoints). This is outside the pilot list.
- No service worker and no maskable icon (problem 14). The pilot excludes them.
- Lesson list grouping and search (problem 15), script loading order (problem 16), and structure-based button selectors (problem 17) stay as they are.
- Rem now tracks Dynamic Type. On iOS the root size is the reader's text size (17 px by default), so rem-based sizes grow about 6% there. Desktop and Android keep 16 px.
- `document.title` uses the localized app name (for example "Lecciones · Práctica de español" for a Spanish profile).
