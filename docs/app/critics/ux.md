# UX critique (independent) - ROOM 12 web app

Method: built-in browser, own tab, emulated 375x812 and 360x640 (430x932 NOT tested). Inputs: running app plus the brief only. Mouse events only (no real touch), so swipe/long-press claims are limited. Observations were made on a first pass, then the player, paywall and deep-link were re-checked after the coordinator reported fixes (around the second pass: centre play icon now hides while playing, title now sits on a dark pill). Everything else below was seen in both passes unless marked.

Severity: 3 major, 2 moderate, 1 minor.

## Findings

**C-UX-1 (3) No end-of-episode moment; autoplay rolls straight on.**
Saw: ep 1 reached 1:25/1:26 and then silently started ep 2 (page text showed "Now playing episode 2."). No cliffhanger card, no "Next in 3...", no cancel. Ep 2 to ep 3 is the opposite: Next opens the paywall at once.
Why: the cliffhanger is the emotional hook and the best moment to sell; it is skipped, and the user gets no beat to react or stop (H3, peak-end).
Change: 3-second end card ("Episode 2 ends. Next: The Key", cancel + play now). Only that card should lead into the paywall, with a teaser frame of the next episode behind it.

**C-UX-2 (3) Paywall states no price or coin cost.**
Saw (both passes): "Weekly pass - All episodes for 7 days" and "Coins - Unlocks episode 3 only." No amount, no coin balance, no "how many coins". "Choose a way to unlock more" is vague.
Why: a labelled demo still has to show how the real thing will feel; hidden cost is the main trust drain (goodwill, H1). Also the user cannot compare the options.
Change: show a placeholder price/cost on each option ("$X / week, renews? no", "N coins"), plus balance. Keep the Demo pill. The weekly pass is correctly the primary button and "Maybe later" is a fair, equally sized exit; keep both.

**C-UX-3 (3) The paywall has no hook.**
Saw: the sheet sits over a dimmed placeholder of the episode just finished (S22 / S01 text visible through the scrim). Nothing says what happens in ep 3.
Why: "The free episodes are over." is a statement of loss, not a reason to pay. Tempting without manipulation means showing the story.
Change: blurred first frame of ep 3 + one line of logline ("Ep 3 - The Key"); rewrite headline as "Episode 3: The Key".

**C-UX-4 (2) Gestures and controls: TikTok habits are not met; controls always on.**
Saw: a mouse drag up did nothing (touch unverified); a double click on the right side appeared to skip ahead but I could not separate it from elapsed time (unverified). Back/CC/mute/Next/seek stay on screen the whole time and a 72px pause button sits over the actor's face (first pass; the play icon now hides during play). The caption box sits on the hands/face area at low video heights.
Why: expected swipe-up-for-next is the strongest learned gesture (Jakob). Permanent chrome competes with a 9:16 picture and the captions.
Change: swipe up = next (with the paywall rules), tap = pause, auto-hide chrome after ~3 s with a thin progress line, and remove the first-paint caption (see C-UX-6). Next is reachable at bottom right, which is good thumb reach; the Back button at top left is the hard-to-reach one but standard.

**C-UX-5 (2) Toasts collide with controls.**
Saw: "Now playing episode 2." and "Episode 3 unlocked (demo, nothing was paid)." appeared as faint grey boxes over the seek bar; "Demo reset." overlapped the Terms/Privacy row at 360x640; "More episodes are coming soon." covered episode rows on the list.
Why: feedback over controls hides the control and the text is low contrast (H1, H8).
Change: put toasts below the top bar or above the controls, with solid contrast, or retire them where a state change is already obvious (unlock).

**C-UX-6 (2) Deep link / reload leaves a black, paused screen with a caption.**
Saw (second pass): loading #/watch/1 directly gives black frame, dim play icon and a caption line ("Eight years. You let me think it was an accident.") at 0:00 before play.
Why: a stray caption before anything starts reads as a bug; the first-paint poster should be the cover art.
Change: poster image while paused at 0:00; show captions only while playing.

**C-UX-7 (1) Home screen state labels are slightly stale and jargon leaks into Reset.**
Saw: after watching every episode the main button still said "Continue episode 2"; Reset dialog mentions "r12-shell-*" cache names; "Clear" has the same weight as Cancel.
Change: "Continue episode 3" or "Watch from the start", plain-language reset text, and a destructive-styled Clear.

**C-UX-8 (1) Dead end after the last episode.**
Saw: "That's the end, for now" with "Watch episode 1 again", "Back to episodes", a footer. No "tell me when episode 4 comes" or share action.
Change: add one notify/follow option (even a placeholder) so the best-intent moment is not wasted.

## Verified OK (no finding)
- Resume: progress at 68.6 s of 69 s restarted episode 2 from the start instead of the last second; "Continue episode N" on home.
- Unknown routes (#/watch/99, #/watch/4) fall back to the home list without errors.
- Locked/free/soon labels are clear on the list; thumbnails make the list scannable.
- 360x640 shows hero, title, tagline and primary button without scrolling; paywall fits on 360x640.
- "AI-generated" and the demo notice are always visible; copy tone is calm and plain.

## The 3 things that work best
1. Home first ten seconds: strong hero image, title, one-line premise ("Eight years ago she made one call. Tonight she hears who answered."), one red CTA ("Watch episode 1"), episode list one scroll away.
2. Paywall fairness: dismissible "Maybe later" of equal size, a "Demo - nothing is charged" label, honest scope ("7 days on this device", "episode 3 only"), no countdown or guilt copy, and "Maybe later" returns to the list with progress kept.
3. Player basics: 44px+ targets, bottom-reach Next, CC and mute toggles that persist (settings stored), seek bar with times, captions on by default.

## Verdict
A calm, honest, easy-to-understand shell with good first-run and a fair paywall, but it does not yet feel like a binge product: there is no cliffhanger beat, the paywall states no price and gives no hook, and the player lacks the swipe/auto-hide behaviour users bring from short-video apps. Fix C-UX-1 to C-UX-3 first; these are cheap (copy and one end-card) and change the conversion moment most. Untested: 430x932, real touch gestures, caption control beyond the CC toggle, offline/video-error states.
