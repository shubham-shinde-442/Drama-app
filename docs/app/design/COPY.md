# ROOM 12 app copy (Stage 1)
Source of truth for strings: `copy.json` (flat map, snake_case keys, English). This file explains the rules and the choices. Status: DRAFT for owner review, 2026-11-14.

## Voice
- Plain and calm. Short sentences, about grade 6-8. Say what happens, then what to do.
- No fake urgency (no timers, "last chance", "only today"). No guilt on the dismiss button.
- Honest about the demo: say "Demo" and "Nothing is charged" wherever a plan or price-like thing appears.
- Buttons are verbs or clear labels. No emoji or arrow glyphs inside strings (icons are separate, `aria-hidden`).
- Use "episode", not "chapter". Use "unlock", not "buy" (nothing is bought in the demo).

## Placeholders
Replace at runtime with plain `String.replace`. All are plain text, never HTML (set with `textContent`).
| Token | Meaning | Example |
|---|---|---|
| `{n}` | episode number | `2` |
| `{title}` | episode title from catalog | `Say Your Side` |
| `{status}` | the row tag text (`ep_tag_*`) | `Free` |
| `{current}`, `{total}` | time as `m:ss` (or `h:mm:ss` over an hour) | `0:23`, `1:12` |

## Where each string is used
### Home
- Badge: `ai_badge_series` (catalog `series.aiLabel` may override). Always visible, cannot be dismissed.
- Primary button: `home_cta_watch` (no progress), `home_cta_continue` (saved episode > 1), `home_cta_again` (all entitled episodes finished, SPEC AC-3).
- Footer, in order: `ai_footer`, `age_note`, `demo_notice_footer`, links `home_footer_terms` and `home_footer_privacy`, then `home_reset_demo`.
- Reset uses a confirm dialog: `home_reset_confirm`, buttons `home_reset_confirm_yes` / `home_reset_confirm_no`; then toast `home_reset_done`.
- Empty catalog: `home_empty`.

### Episode rows
- Line 1 `ep_label`; line 2 episode title (coming soon rows: `ep_title_soon`). Placeholder videos add `ep_sample_video`.
- Tag, one per row, text not colour alone: `ep_tag_free`, `ep_tag_unlocked`, `ep_tag_locked`, `ep_tag_soon`. "Soon" stays short for the tag; the row title says "Coming soon" in full.
- Accessible name of a row button: `ep_row_aria_playable` / `_locked` / `_soon`. Soon rows use `aria-disabled` and still announce `toast_soon` on activation.

### Player
- Top bar: back button (`player_back_aria`, visible icon only), `ep_label_title`, always-on `ai_badge`.
- Play/pause: visible button text and `aria-label` both follow state (`player_pause` while playing, `player_play` while paused). The big tap area keeps `player_tap_area_aria`.
- Mute: `player_mute` / `player_unmute`, name changes with state.
- Captions button (CC): visible text "CC"; pressed state via `aria-pressed`. Use `player_captions_turn_off_aria` when on, `player_captions_turn_on_aria` when off. Toasts `toast_captions_on` / `_off` for screen readers. Default ON (decision D-1, pending owner).
- Next: `player_next` with `player_next_aria`. On the last episode, disable it and show `player_next_none` as visible text.
- Seek bar: `role="slider"`, `aria-label` = `player_seek_aria`, `aria-valuenow` = seconds, `aria-valuetext` = `player_seek_valuetext`, for example "0:23 of 1:12".
- Page title while watching: `page_title_player`.
- Auto-advance: update the label and announce `toast_episode_changed` (polite).

### Paywall (demo dialog)
- Heading `paywall_title`; body `paywall_body`; the demo line `paywall_demo_line` is visible text, never hidden behind a tap, and sits above the plan buttons.
- Plan buttons: title + description. "Weekly pass" = 7 days from the device clock. "Coins" = the requested episode only (`{n}` is that episode). No prices are shown, because nothing is charged.
- A `demo_badge` chip next to each plan title.
- Dismiss: `paywall_close` ("Maybe later"). Neutral, same weight as a normal secondary button. Esc and backdrop tap close it too.
- Footer links `paywall_terms_link`, `paywall_privacy_link`. The AI badge stays visible.
- Do not add countdowns, "best value" tags, or "most people choose" claims.

### Toasts
Live region (`role="status"`), text swapped, not toggled. Keep each under about 60 characters. Keep them on screen at least 5 s or make them dismissible (SPEC AC-43).
- Unlock: `toast_unlocked_week` or `toast_unlocked_coins`. Expiry: `toast_pass_expired`.
- Navigation: `toast_soon`, `toast_more_soon`, `toast_end_of_series`.
- Storage: `toast_storage_blocked`, once per session. Network: `toast_back_online`.

### Errors
Every error has: what happened, what to do, and a button. Never blame the viewer. Keep the AI badge and footer links on screen.
- Video failed: `error_video_title`, `error_video_body`, buttons `error_retry` (focus here) and `error_back_to_episodes`. When offline add `error_video_offline` instead of the body.
- Catalog failed: `error_catalog_title`, `error_catalog_body`, button `error_retry`.
- Offline page (service worker): `error_offline_title`, `error_offline_body`, `error_retry`.
- Storage blocked, if shown as a banner instead of a toast: `error_storage_blocked`.

### End of series
Shown when the last catalog episode ends: heading `end_title`, text `end_body`, buttons `end_watch_again` (primary) and `end_home`. Also announce `toast_end_of_series`. When the next episode is not made yet, go home and use `toast_more_soon` instead.

### AI disclosure
- Always visible label: `ai_badge` on every player frame, `ai_badge_series` on home and paywall.
- Footer sentence: `ai_footer`. `meta_description` and the manifest description must contain "AI-generated" (SPEC AC-60).
- This is a label for viewers. It is not a statement about law; rules by country are unchecked (SPEC Q9).

### 16+ note
`age_note` in the home footer and at the top of Terms. It is information only. Stage 1 has no age check; do not imply one exists.

### Demo and test build notice
- `demo_notice_footer` on home; `build_notice_title` + `build_notice_body` for the first-run or About view if the app adds one.
- `paywall_demo_line` on the paywall. Remove all of these only when the owner has approved a real launch.

### Terms and Privacy placeholder pages
- Both pages start with `legal_placeholder_banner` in a visible, high-contrast box. Then the short body, then the "owner must supply" list (`terms_owner_todo`, `privacy_owner_todo`), then `legal_back`.
- Split each `*_owner_todo` string on ". " to render a bulleted list.
- These are not legal advice. A qualified lawyer must review the final text before any public launch.
- Owner must supply, Terms: service owner name and contact; usage rules; payment, pass, coin and refund rules; content and AI-use rules; age rule and how it is enforced; governing law; last-updated date.
- Owner must supply, Privacy: data controller name and contact; what is collected once accounts, payments or analytics exist; legal basis and retention; who receives data; viewer rights; rules for children; cookie or storage notice if needed.
- The Privacy body above is true only for Stage 1 (no accounts, no network calls beyond own files, local storage only). Update it the moment that changes.

## Open points for the owner
1. "Maybe later" vs "Not now" for the dismiss button: both are neutral. Chosen: "Maybe later" (matches v0).
2. Coins wording: "Coins" with no balance, per approved Q2. If a balance is added later, rewrite `paywall_coins_*`.
3. Captions default ON is an unconfirmed assumption (D-1).
4. Strings are English only; keep keys stable so other languages can be added later.
5. Reading level and length were checked by eye, not with a tool.
