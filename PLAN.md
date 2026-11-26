# Master plan: zero-budget AI micro-drama (status 2026-11-13)
Estimates are guesses unless marked "measured". Anything not verified is marked.

## Where we are
- Pipeline on the Mac works: stills/clips/placeholders + Kokoro voices + captions (open font) + film grain + -14 LUFS loudness + AI label. QA checks exist.
- Measured on a shared 24 GB NVIDIA GPU: still 7 s each (FLUX schnell, 4-bit); clip 5.8 s/step at 576x1024 and 9 s/step at 704x1280 (about 3.5 and 5 min per 3 s clip); 704x1280 fits only with VAE tiling + `expandable_segments`. Model downloads: about 70 GB, took over an hour on a bad network day.
- Problems still open: little visible motion (s05_hr), no lip-sync, flat voices, character drift between shots, licences only partly verified.
- Not cleaned yet: the second GPU session's folders on the shared machine and the Hugging Face token.

## Phase A - close the GPU session (this week, 20 min)
1. Run the cleanup commands (new `gen-` folders only), check leftovers, revoke the Hugging Face token.
2. Save `timing.json` if wanted. Update notes.
Done when: home folder on the GPU machine matches its original listing; token revoked.

## Phase B - visual and audio quality pass (one GPU session, about 4-5 h, needs the admins' OK)
Goal: decide if these free tools can reach "watchable" quality.
1. Stronger motion prompts in `shots.json` (explicit, visible movement; one clear action per shot).
2. All 9 clips at 704x1280 in the background (about 45-60 min). Watch each; re-roll weak ones with other seeds.
3. Voice test: CosyVoice, Dia, Chatterbox vs Kokoro on 2 lines with delivery notes; owner ranks by ear. Read each weights licence first.
4. Lip-sync test: MuseTalk then LatentSync on one close-up clip, separate venvs. Risk: Python 3.14 / Blackwell vs repos built for Python 3.10; a second Python would be a new download (ask first).
5. Decide A (hide mouths, no lip-sync) or B (show faces + lip-sync) from the results.
6. Rebuild the demo, rerun QA (format, loudness, frozen/black frames, frame review), update `TEST_REPORT.md`.
Go/no-go (proposed): at least 70% of clips usable on first take, no face that looks like a real person, characters recognisable across shots, voice acceptable to the owner, lip-sync or hidden-mouth approach accepted, licences verified for every tool used.
If no-go: options are smaller scope (stills with motion + voiceover, "motion comic" style), a different model, or paid tools (needs owner approval).

## Phase C - story engine (no GPU, can start now)
Goal: turn an idea into a ready `shots.json` reliably.
1. Choose genre, country, language, audience age. (Owner decision.)
2. Series bible template: 2-3 characters (look text identical in every prompt), 1-2 locations, secrets timeline, tone rules.
3. Episode template: 60-90 s, 20-30 shots of 2-3 s; hook in the first 3 s; an escalating problem; a reversal; last shot is a cliffhanger. Season arc: 10-30 episodes; the free episodes end on the strongest cliffhanger before the paywall.
4. Prompt style guide: shot types that work (profile, silhouette, over-shoulder, hands/objects, back views), shots to avoid (front close-ups, hands in action, text, crowds).
5. Generator: idea -> logline -> outline -> episode script -> shots with `image_prompt`, `motion_prompt`, `dialogue`, `delivery`, `caption`. Who writes: (a) Claude in sessions (no extra cost, manual), (b) a local open model on the GPU machine (free, automatic, weaker; licence and VRAM to verify), (c) a paid API (only with owner approval).
6. Script QA checklist: hook clarity, dialogue length (about 7-12 words per line), consistent facts, no real people or brands, shot count budget.
Done when: one 5-episode outline and the first episode's `shots.json` exist and read well to a human.

## Phase D - production pipeline (after Phase B passes)
1. Folder per episode (`episodes/e01/`): `shots.json`, stills, clips, audio, build, QA report, provenance file (prompts, seeds, model versions, licence versions).
2. GPU batch script with resume; run only inside a session: setup, run in the background, copy results, cleanup (manifest of everything created).
3. Compute budget: all-clips episode (30 clips x 5 min) is about 2.5 GPU hours; mixed episode (6 key clips + 24 stills with camera motion) is about 35 min. Mixed is the recommended default. A 10-episode series is then about 6 GPU hours (estimate).
4. Compute access is the real constraint: shared machine means asking for time, re-downloading 70 GB each session, and cleaning up each time. If you will produce regularly, you need regular GPU access (own card, or a free/community option to be investigated; none verified).
5. Automated gates: loudness -14 LUFS, no frozen or black frames, duration 60-90 s, caption safe area, AI label present. Human gate: watch each episode with sound.
6. Add ambience/music (only sounds you may use commercially) and a consistent colour grade.

## Phase E - pilot and audience test (the most important phase)
1. Produce 3-5 episodes (about 5-7 min total).
2. Cut 5-10 vertical clips (15-40 s) ending on cliffhangers; post organically on TikTok/Reels/Shorts with the platforms' AI-content label.
3. Measure: 3-second hold, completion rate, comments asking "next part", clicks to the next episode.
4. Iterate on hooks, pacing, and which genres work. Decide whether the app is worth building.
Cost: $0. Check each platform's current AI-content and monetisation rules first (not verified).

## Phase F - the app (only after Phase E shows interest)
MVP scope: vertical player (HLS or MP4), series and episode list, first N free episodes, paywall (weekly pass or coins), accounts, simple admin to upload episodes and set free/paid.
Notes:
- Hosting video costs bandwidth. Free tiers of storage/CDN and their limits are NOT verified; list each with the trigger for charges before choosing (COSTS.md).
- Payments always have fees and need provider terms and identity checks. Owner must approve any provider; I will not set one up.
- Needed pages: terms, privacy policy, refund policy, AI-content disclosure. Age rating and local law to check with a professional.
- Keep generation tools (GPL pieces such as espeak/phonemizer and FFmpeg) out of the distributed app: the app only plays MP4s.
Done when: a viewer can open the site on a phone, watch free episodes, hit the paywall and (in test mode) pay.

## Phase G - growth and operations
Posting schedule from the same episodes; analytics; comment-driven story tweaks; backups of episodes and provenance; renewal check of licences before each new tool.

## Licences and rights checklist (carried through all phases)
Done: FLUX schnell, Wan 2.2, Kokoro code/weights Apache-2.0 (read); captions use an OFL font.
Open: weights pages for voice and lip-sync tools; gated FLUX terms text (owner to read and save); remaining package licences (diffusers, bitsandbytes, others from memory); platform rules; copyright status of AI-only output in the owner's country (ask a lawyer); lookalike faces (owner reviews every face); music and sound effects; scripts model terms; payment and hosting terms.
Rules: no real people's faces or voices, no copyrighted characters, never remove watermarks, keep the AI label, TEST ONLY label stays until the checklist is complete.

## Risks
| Risk | Effect | Mitigation |
|---|---|---|
| GPU access and time | Cannot produce episodes regularly | Mixed episodes, short episodes, regular access plan, ask admins early |
| Quality below viewers' tolerance | No retention | Phase E test before the app; hide mouths; strong hooks |
| Character drift | Story feels fake | Few characters, back/profile/silhouette framing, several candidates per shot |
| Licences | Cannot monetise | Verify before use; keep records |
| Platform rules | Reach or monetisation blocked | Label AI content, read rules first |
| Network/SSH instability on the shared machine | Lost time | `nohup`, resumable scripts, small steps |
| Shared machine privacy | Others (admins) can see files | No private data there, private folders, tokens only in memory, clean up |

## Decisions needed from the owner
1. Genre, country, language, audience.
2. Who writes scripts: Claude in sessions, a local model, or a paid API.
3. Regular GPU access: ask the admins; or plan another source.
4. Voice and lip-sync: accept A (hidden mouths) or try B (lip-sync) after the test.
5. Any paid item (hosting, payments, music, GPU): only with explicit approval.

## Next actions
1. Finish Phase A cleanup and revoke the token.
2. Start Phase C (story engine) now: pick genre/language; I draft the series bible and episode 1.
3. Schedule Phase B when the admins agree.
