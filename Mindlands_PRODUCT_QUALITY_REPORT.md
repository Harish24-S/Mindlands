# Mindlands: product quality report

29 December 2026. Covers the local `main` branch after the sound, engagement and mobile upgrades. Nothing has been deployed.

## Result

The audit found 22 issues: 1 critical, 5 high, 8 medium and 8 low. All 22 are fixed. The production build is clean, and all four games can be played from start to results on desktop and phone sizes.

All browser testing was in Chrome, with phones emulated. Safari, Firefox and physical phones have not been tested.

## Critical

### 1. Doing nothing cleared levels
- **What was wrong:** Focus Finder, Pattern Pulse and Switch Sprint counted a level as complete once it ended, whatever the player did.
- **Effect on the player:** Leaving Focus Finder or Switch Sprint untouched gave "Level complete", a star, 75 XP, a badge, a streak day and the next level. Progress meant nothing.
- **What changed:** These games now need at least 4 in 10 right to clear a level. Memory Matrix still uses lives. The rule is shown in each game's scoring list, on the results screen and in the guides. An untouched game earns no XP.
- **How it was tested:** Reproduced in the browser before the fix. New browser tests leave both timed games alone and play all four with wrong answers. A simulation checks that random guessing fails most runs on every level, and that an ordinary pace passes every Focus Finder level.

## High priority

### 2. Leaving an Endless run threw it away
- **What was wrong:** Endless saved only when a stage was failed or "Stop & save" was pressed between stages.
- **Effect on the player:** Quitting, going back, restarting or closing the page lost every stage already cleared.
- **What changed:** Cleared stages are saved however the run ends. The pause menu says "Save run and quit", and a notice confirms it.
- **How it was tested:** Reproduced, then a browser test clears a stage, quits during the next one and checks the save. Closing the tab uses the same code but has no test of its own.

### 3. Challenge codes failed for the friends they were meant for
- **What was wrong:** A code for level 7 showed "Level locked" to anyone who hadn't reached level 7. Personal difficulty tuning also changed the puzzle, although the page promised the same one.
- **Effect on the player:** Sharing a result usually led a new player to a dead end.
- **What changed:** Codes open any level at its standard settings. Playing one on a locked level counts as a play but doesn't unlock the next level or affect recommendations. If the sender played a tuned version, the results screen says so.
- **How it was tested:** Unit tests for progression, and a browser test where a new player enters a code.

### 4. A damaged or edited save could break pages for good
- **What was wrong:** Imported and stored saves were only partly checked.
- **Effect on the player:** One bad quest entry crashed the Quest page on every visit. Others showed "NaN%" and "Invalid Date", or pushed stars past 144.
- **What changed:** Every field is checked when a save is loaded or imported, and bad entries are dropped.
- **How it was tested:** A new test replaces every field of a real save with junk, one at a time. It fails on the old code and passes on the new. A healthy save passes through unchanged.

### 5. One page failing to download replaced the whole app
- **What was wrong:** A dropped connection while opening a page showed a full-screen technical error with no menu.
- **Effect on the player:** They were stuck until a reload worked.
- **What changed:** The header and menus stay, the message is in plain words, and opening another page clears it.
- **How it was tested:** A browser test blocks a page's file, checks the message and moves on.

### 6. Focus Finder ignored missed targets
- **What was wrong:** Targets left when time ran out didn't count against accuracy. The other games count a timeout as a miss.
- **Effect on the player:** Finding 1 of 7 with no wrong taps showed 100% accuracy, could earn "perfect round" rewards and made the game harder.
- **What changed:** Missed targets now count as incorrect. Results recorded earlier are not changed.
- **How it was tested:** Code review, and the browser runs that leave the game untouched or answer wrongly.

## Medium priority

| # | What was wrong | Effect on the player | What changed | How it was tested |
|---|---|---|---|---|
| 7 | XP chips didn't add up. Improving your stars listed the full amounts beside a smaller total, and a failed level showed "First clear +5". | XP looked wrong. | The parts now always equal the total, and weekly XP is named in the note. | Unit test over every mix of level, stars and accuracy |
| 8 | On phones the board was only dimmed while paused. | Stopping the clock gave free time to study it. | The board is hidden until you resume. | Browser test |
| 9 | Daily links could open the wrong game for a date, or a future date. | A result could be recorded for a puzzle nobody else gets. | Links go to that day's game, and future dates open today's. | Browser test |
| 10 | A failed level's share card said "Level complete". | It shared something untrue. | It now says "Level N attempt". | Code review |
| 11 | The Contact page showed a made-up address and a note for developers. | Messages would go nowhere. | It says no address is published yet, until `VITE_CONTACT_EMAIL` is set. Developer notes on the legal pages are hidden too. | Checked on screen |
| 12 | Memory Matrix built an extra round nobody played after each success. | The check against repeating a sequence compared with the wrong one. | The length now grows together with the round. | Code review and full playthroughs |
| 13 | Daily date links were announced only as "Previous day" and "Next day". | Voice control couldn't use the date on screen. | Labels start with the visible date. | Accessibility scan |
| 14 | The game rewrote the browser's history entry on start. | It could upset Back and Forward. No failure was seen. | The entry is kept. | Code review; Back and Forward were checked before the change |

## Low priority

| # | What was wrong | What changed | How it was tested |
|---|---|---|---|
| 15 | The "Reach level 5" badge unlocked 7 XP early, at level 4. | It uses the real level. | Unit test |
| 16 | Flying west across midnight reset a streak. | A date one day back no longer breaks it. | Unit test |
| 17 | The Memory Matrix guide said pausing was disabled during playback. It never was. | Text corrected. | Read on screen |
| 18 | The last tap and the timer could both end the same Focus Finder round. This was possible in the code but never seen. | Whichever comes first decides. | Code review |
| 19 | Titles on the Guides cards sat below their icons. | Aligned. | Checked on screen |
| 20 | Dates in the Daily history wrapped unevenly on phones. | Always month over day. | Checked on screen |
| 21 | "All achievements" on Worlds floated under the heading, and a lone Retry button was half width on phones. | Moved and widened. | Layout tests |
| 22 | Leftovers: an unused timer helper, a timer that outlived its screen and a build warning. | Removed. | Build and lint |

## What was tested

| Area | Result |
|---|---|
| Unit tests | 143 of 143 pass (16 new) |
| Browser tests, now in the project (`npm run test:e2e`) | 54 of 54 pass: 27 on desktop, 27 at phone size |
| Touch: two thumbs, sliding off, fast taps, rotation, notch | 23 of 23 |
| Session checks: focus, scrolling, keyboard, announcements | 50 of 50 and 20 of 20 |
| Audio: mute, volumes, each game's sounds, background sound, overlap limits, sleeping and waking, saved settings | 40 of 40 |
| All 48 levels at 320 to 430px, landscape, tablet and desktop | No scrolling or overflow in portrait. The 30 remaining notes are all tiles under 44px. |
| Accessibility scan (WCAG 2.1 A and AA) of 18 pages, new and returning player | No violations, with one rule switched off (see below) |
| Memory over 20 game sessions | Listener and element counts stayed flat, and memory levelled off |
| Unreadable, blocked and full storage; two tabs open | App opens and plays; tabs stay in step |
| TypeScript and production build | No errors or warnings |

The scan checks announcements and labels by rule. Nobody has listened to the app with a real screen reader. Sounds were measured, not judged by ear.

## Remaining limitations

1. **Safari, Firefox and real phones are untested.** Set `E2E_WEBKIT=1` to run the browser tests in Safari's engine after `npx playwright install webkit`. That is not a substitute for a real iPhone.
2. **Some tiles are under 44px.** Focus Finder levels 9 to 12 go down to 34.5px on a 320px phone, and to 25px on the smallest phones in landscape. Larger tiles would mean fewer of them, which changes the difficulty.
3. **The 4-in-10 rule comes from simulation**, not from watching people play. It is one number: `CLEAR_SHARE` in `src/lib/scoring.ts`.
4. **Existing saves keep what they have**, including any levels cleared while idle.
5. **One accessibility rule is switched off.** It wants every word on a game card inside its spoken label. The labels start with the visible title instead, and stay short.
6. **Lint shows advisory warnings**, mostly about updating state inside effects. None matched a fault found here.
7. **Progress lives in one browser.** Clearing site data removes it unless it was exported.
8. **Phones can close a background tab without warning.** An Endless run in progress is then lost.

## Before launch

- Set `VITE_CONTACT_EMAIL` and `VITE_SITE_URL`.
- Replace the example domain in `robots.txt` and `sitemap.xml`.
- Have the privacy and terms pages reviewed.
- Play each game once on an iPhone and an Android phone, with sound on.
