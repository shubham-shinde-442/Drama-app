# Series pipeline plan: trend to approved episode to release (2026-12-08)
Status: PROPOSAL, not approved by the owner. Builds on `docs/content/STUDIO_CONTRACT.md` (stages refs..qa, episode.json v3), `WRITING_GUIDE.md`, `series/room-12/`, `docs/HQ_VIDEO_PLAN.md` (Wan 2.2 recipe) and `studio/models.json`.
Evidence: six research passes on 2026-12-08 (market, story, pre-production, QA/automation, compliance, growth). Public data was thin: Reddit/Civitai mostly unreachable, many figures second-hand from search summaries, some reports paywalled. Tags: [reported] = third-party report, [anecdote] = forum/blog, [guess] = our estimate. Nothing here is legal advice. Nothing has been run on the GPU.
Rules that still hold (CLAUDE.md): zero cash cost, ask before any paid service/account/dependency, no real people's faces or voices, never remove watermarks, keep the AI label, owner judges quality.

## 1. What the research changes
- **Discovery, not production, is the bottleneck.** About 68% of US short-drama installs come from paid ads [reported]; we have no ad budget, so organic clips and testing carry everything. About 75% of new non-China titles are AI-made, but AI earns a small share of revenue [reported]. Production cost is no longer an edge.
- **India is big but hard to monetise** (market tripled to $322M, Kuku/Story TV subscriptions, Pocket TV shut in June 2026) [reported]. TikTok is banned there, so Instagram Reels and YouTube Shorts are the channels. 89% of Indian viewers find micro-dramas in social feeds; 57% watch while doing something else, so burned-in captions matter [Meta-commissioned].
- **Platforms now police unlabelled realistic AI.** Instagram (from 2026-12-02) removes recommendations for undisclosed realistic AI; YouTube wants "AI use = Yes"; YouTube's July 2026 rule targets templated/repetitive content, so episodes must vary [reported/official]. We label on screen, in captions and via the platform toggle.
- **Story-quality data does not exist publicly.** No per-episode conversion curves, no hook benchmarks. Our own posted clips are the only evidence, so the plan is built around cheap tests and kill rules.
- **Model limits shape the writing:** at most 3 on-screen characters, few locations, no physical contact between characters, no readable moving text, no exact object-state tracking (snapped key, cracked phone), 3-5 s shots [reported/anecdote].
- **Wan 2.2 recipe** is in `docs/HQ_VIDEO_PLAN.md` (stills, I2V-A14B, SeedVR2, RIFE, FFmpeg finish). Dialogue: hide mouths by default; audio-driven models (InfiniteTalk, LongCat-Avatar, Wan S2V) only for must-see talking close-ups.

## 2. The pipeline: gates G0 to G9
Each gate has an owner, an artifact, pass criteria and an approval record in `approvals.jsonl` (append-only: gate, version, sha256, reviewer, date, reasons). A later stage refuses to run if its input hash differs from the approved one, unless the run is labelled DRAFT.

| Gate | Stage | Who does the work | Artifact | Pass criteria (owner decides) |
|---|---|---|---|---|
| G0 | Trend and idea | Claude + owner | `ideas/signals.csv`, idea cards | Scored >= 70/100 and production-fit item >= 3 (hard reject below) |
| G1 | Season spine | Claude drafts, owner approves | season outline, setup/payoff table | Setup/payoff audit clean; 20+ distinct reveal facts; cliffhanger types rotated |
| G2 | Script | Claude drafts, <= 3 critic rounds, owner edits | `script.md` | Lint passes (word budgets, shot count, banned shots); owner signs |
| G3 | Animatic | Mac, zero GPU | `animatic_vN.mp4` (cards + temp voices/sfx/captions, later real stills) | Owner watches cold: "do I want episode 2?"; duration within 3 s of target |
| G4 | Refs and keyframes | GPU | character/location refs, keyframes, 8 variants per shot | Same person, real skin at 100%, light and colour match the style bible |
| G5 | Clips | GPU | Wan 2.2 takes `sNN_vK` | Owner checklist (below), automated gates pass |
| G6 | Talk shots | GPU | bake-off takes | Only for flagged shots; owner picks or rewrites the shot to hide the mouth |
| G7 | Upscale, grade, assemble | GPU + Mac | 1080x1920 cut | Phone playback feels good; skin, flicker, colour-match OK |
| G8 | Compliance and sign | Mac | labelled, C2PA-signed file | Labels burned in; IPTC/XMP added, C2PA signed last and verified; records saved |
| G9 | Private test upload, then release | Owner | post URLs, screenshots | Platform labels on; compression check; then post. `--publishable` only now, with licences verified |

After G9 the hook A/B and retention loop (section 5) feeds the next idea cycle.

## 3. Stage detail

### G0-G1: trend mining and ideation (free tools only)
- **Signals, logged weekly** in `ideas/signals.csv` (date, source, region, trope, evidence link, velocity note): TikTok Creative Center (no login, global trends), Meta Ad Library (ads from ReelShort/DramaBox/Kuku that run for weeks are probably profitable), Google Trends by region, YouTube Shorts/Reels search suggestions, app-store top charts (India, US), Wattpad/Pratilipi rankings, Reddit story subs as inspiration only (never copy). The owner browses the top lists in ReelShort, DramaBox and Kuku by hand, because real per-trope data is gated.
- **Rank:** score signals on demand, velocity, low competition, AI-fit (few locations, hidden faces, no lookalikes) and hook strength; need >= 2 independent sources; top 10 become loglines.
- **Idea card** (20-word premise: wound plus secret): 20 loglines, shortlist 5, score twice (two model passes plus the owner). Rubric (0-5 each, weighted, 100 max): premise x4, 3-second hook x4, reveal runway (20+ facts) x3, one dominant emotion x3, differentiation x2, **production fit x4 (hard gate: < 3 rejects)**, clip and rewatch potential x1, clear paid desire x1.
- **Season spine:** setup/payoff table, reveal pacing by episode, rotate cliffhanger types, vary locations. Repeating one look or template risks YouTube's "repetitive content" rule.
- **Claude's job:** research, drafts, critic loops (one scene or beat at a time, version-logged), lint. **Owner's job:** taste. LLM judges favour fluent, generic output [reported], so they check rules; they do not pick winners.

### G2: scripting
- Human-edited script (also helps copyright and platform-originality arguments).
- Lint rules: dialogue at about 2.5 words per second (a 4.5 s talk shot fits 9-10 words, not 12); at most 3 characters on screen; 14-20 shots; 3-5 s per shot; a 5 s clip is 81 frames at 16 fps; banned-shot list; one twist time (21 s), one character-limit rule.
- Fix the existing guide first (section 6).

### G3: pre-production documents and animatic
- **Series level:** `bible.json`, `style_bible.md` (lens grammar, light recipes, palette, grade, forbidden looks), `characters/<id>/sheet.md` + refs, `locations/<id>/sheet.md` + plates, `continuity_ledger.json` (end-state row per episode: costume, injuries, props, who knows what), `prompt_glossary.md`.
- **Episode level:** `script.md`, `episode.json`, `board/`, `animatic/`, generated `shot_sheet.csv` and `risk_register.md`, `picks.json`, `locks.json`, `approvals.jsonl`, generated `CHANGELOG.md`, `out/qa.json`.
- **Per-shot spec (new fields, as `x_` fields until the contract is amended):** intent, status (draft/boarded/approved_still/approved_clip/locked); shot size, angle, lens feel, camera move and speed, blocking, screen direction; location, time, weather; character state (wardrobe, hair, injuries, props, emotion start/end); light (source, direction, colour), colour; motion beats (<= 2 micro-motions with timing); continuity (prev, next, carries); refs; seed policy; `gen{frames,fps}`; audio (line, delivery, sfx with time and level, music, ambience); risk with fallback; acceptance checklist.
- **Prompt composition:** compose the image prompt at run time from the character's identity tokens (<= 25 words), wardrobe, location setup and a per-shot delta (<= 120 words total). Store only the delta in `episode.json`; write the composed text to the manifest. Motion prompt: motion + camera only, <= ~60-100 words, one camera move.
- **Animatic:** A0 (Mac, no GPU): one card per shot, timed from `episode.json`, temp voices (Kokoro), FFmpeg sfx, captions. A1 (after G4): real stills with a slow pan/zoom that mimics `camera_move`. Preflight checks: duration, dialogue fit, prompt word budgets, refs exist, continuity carries, every talk shot has a voice, every risk has a fallback.

### G4-G7: generation and quality
- Follow `docs/HQ_VIDEO_PLAN.md`. Draft at 480x832 with 8 seeds per shot, then finalists at 720x1280; second batch of 8 with a changed prompt; **cap 24 takes per shot, then redesign the shot** [guess: about 1.3-1.5 batches per shot on average].
- **Automated gates** (our own `qa.py`, on licensed models; every threshold is a proposal, to be calibrated on about 40 owner-labelled takes, keep metrics with AUROC > 0.7, store in `qa_thresholds.json`): frozen clip (RAFT median flow < ~0.15 px/frame), morphing (RAFT forward-backward error, DINOv2 patch drift), identity (face-crop DINOv2 cosine >= ~0.80 to frame 0 and ~0.60 to the reference), flicker (warp error relative to other takes), colour creep (delta E on a fixed patch), skin proxy (fine-detail energy >= ~0.6x the keyframe's), loudness and freezedetect (FFmpeg). Hands, teeth and anatomy stay human review.
- **Model-as-judge** (Claude reading contact sheets, or an open VLM): triage only. It can flag, never clear. Per take: a 4x2 grid of 8 labelled frames, 3 face crops at 100%, a frame-0 difference strip; pairwise comparisons with swapped order; defects first, then a score. Keep it only if its reject flags reach precision ~0.7 against owner labels.
- **Owner review page:** one row per take: muted phone-size loop, keyframe beside it, metric dots, 100% face loop, 0.25x slow-mo, synced 2-up. Keys: pick, reject (reason tag), reroll. **Checklist:** same person, no morphing, motion as prompted, skin real at 100%, natural gaze and no unwanted talking, no lighting pump. Overriding vote: feels good on a phone.
- **Never overwrite:** outputs are write-once `sNN_vK`; `--force` makes the next version; the approved take is a pointer in `locks.json` (file, sha256, date, reason); unlocking is logged. Manifest per take: workflow hash and saved workflow JSON, seed, model file hashes, ComfyUI and node versions, composed prompt, GPU, time, peak VRAM. Do not promise bit-exact reproduction across GPUs.
- **Change tracking:** a changed image prompt or ref invalidates keyframes and everything downstream; a motion prompt invalidates motion and downstream; duration or dialogue invalidates voices and assemble; notes invalidate nothing. Stale outputs are flagged, not deleted.
- **ComfyUI automation:** drive the API (`/prompt`, `/queue`, `/history`, `/interrupt`, `/free`, `/upload`); order jobs shot by shot so review overlaps rendering; on reconnect check history, queue, then the output file before resubmitting; OOM triggers `/free` plus one retry.
- **Throughput [guess]:** a 75 s episode (about 22 shots) is roughly 13-24 GPU-hours, or about 10-19 per finished minute. One GPU: about 1.5-2.5 episodes a week; two GPUs at night: about 3-5. Owner review (about 2-3 h per episode) becomes comparable to compute. Kaggle free (about 30 GPU-h per week, 16 GB cards) cannot run A14B; use it for stills, TTS, music and QA metrics. Any other free tier or credits need the owner's approval first. The first GPU session must log per-stage seconds and VRAM.

### G8: compliance and release packaging
- **Per episode:** human-written script; invented names, no real brands; no real-person reference images or "looks like" prompts; reverse-image-check the main faces; preset TTS voices only, no cloning; no minors in sexual or violent contexts; no forged documents; variation check against prior episodes.
- **Labels (proposed wording):** persistent corner chip "AI-generated" (Hindi option: "AI से बनाया गया") plus a larger lower-third for the first 3 s; end card "Fiction. Characters, faces and voices are AI-generated. Any resemblance to real people is coincidental."; caption on every platform "Fictional AI-generated drama. All characters, faces and voices are synthetic. Any resemblance to real people is coincidental. #AIgenerated #AIdrama"; optional spoken prefix before episode 1 of each series. Turn on the platform AI toggle for every post.
- **Provenance:** FFmpeg strips C2PA manifests (reported for 7.0.2; assume 8.1.2 does too, test it). Order: build with FFmpeg, add IPTC/XMP `trainedAlgorithmicMedia`, sign with c2patool or c2pa-python last, verify, upload that exact file. Metadata alone is not enough; keep the visible label and the toggle.
- **Records per episode:** prompts, seeds, workflow JSON, input images; model names, exact versions and licence snapshots; TTS voice id; music/sfx recipe; script edit history; likeness-check notes; C2PA details; file hash; platform toggles used; screenshots of labels and post URLs.
- **India rules [reported, gazette text not read]:** IT Rules SGI amendment in force 2026-02-20: realistic synthetic content must carry a "prominently visible" label, audio needs a disclosure, platforms must collect user declarations. Whether our own app counts as an intermediary or a curated-content publisher is a lawyer question. Label voluntarily regardless.
- **Needs a lawyer:** app-as-intermediary status; ownership and registration of AI-assisted episodes (India copyright treatment of AI output is untested; assume weak protection and document the human script, edit and arrangement); UPI recurring payments, GST and refunds; DPDP and age-gating (simplest: no minor accounts, no ads, minimal analytics, 18+ for paid features); EU exposure (AI Act Art. 50 from 2026-08-02, details conflict); personality-rights risk from lookalikes (Delhi High Court has granted many injunctions on AI voice, face and likeness).
- **Paid items that need your explicit approval first:** Google Play developer account ($25), Apple developer account ($99/yr), payment gateway, any analytics/link-page service, any ad spend. Play requires Play Billing for coins and subscriptions.

## 4. Roles
- **Owner:** approves every gate, judges quality, makes stills and runs the GPU sessions where Claude cannot, browses competitor charts, posts and reads analytics, decides anything that costs money.
- **Claude:** research, idea cards, scripts and critic loops, lint, schema/code (animatic, QA, manifests, labels, C2PA test, build changes), docs, contact sheets for triage. Claude cannot watch video or hear audio and cannot generate AI video.

## 5. Test, learn, approve loop (after release)
- **Hook A/B:** one 15-25 s cut, 3 hook variants. Instagram Trial Reels show a reel to non-followers first with insights in about 24 h (free A/B). YouTube Studio shows viewed vs swiped away. Read 3-second hold, average percent viewed, replays, sends/shares; count plot-question comments as positive, "AI/cringe" as negative. Differences under ~2x with small views are noise.
- **Kill rule:** if a clip lands in the bottom third of the account's own average-percent-viewed after 7 days, rework the hook before the story.
- **Produce in small batches:** episodes 1-3 first; read retention before scripting or generating episode 4 onward.
- **Free funnel:** episodes 1-3 free in full on Shorts and Reels; episode 4 onward in the app. 20-60 s cold-open hooks for discovery; cut at the peak question, "Ep N+1" end card. Number every episode, pin episode 1 plus a trailer and a "start here" post, one link in bio with a UTM tag per platform, pin a question in comments and reply fast. Start Hindi/Hinglish with English burned-in captions; Tamil, Telugu, Kannada versions later. Title format "Series | Ep N | Hindi".
- **Expectations [guess, unverified]:** a few hundred views per post for a new account; about 1 in 20-50 posts breaks out; 12 weeks at 5 posts a week per platform might reach 1,000-10,000 followers; 100,000 views probably yields tens to a few hundred site visits and tens of installs, and no revenue while the paywall is a demo.
- **Weekly metrics sheet:** views and viewed-vs-swiped, average percent viewed, sends/shares per reach, net followers, profile visits, link clicks, app sessions, continuation episode 1 to 2 to 3, paywall views, comments per 1,000 views, label warnings or strikes.

## 6. Fixes to make in the existing material first (found by the research)
**WRITING_GUIDE.md:** a 12-word line needs about 5 s but the talk-shot cap is 4.5 s (real cap 9-10 words); character limits are inconsistent (3 plus a voice, 1-2 per shot, 3 on screen); twist timing differs (20-25 s, 18-25 s, 21 s); four major beats in 70 s with about 98 words and hidden mouths is a heavy load, so add a "story carried by pictures" budget; the "63% of high-CTR ads" figure is paid-ad data applied to organic hooks; the episode-10 paywall logic is vendor opinion and the app is in free-launch mode; no idea scoring, hook A/B plan, kill criteria or critic process (this plan adds them); silent-shot dialogue is unresolved in the contract.
**SEASON_1.md (Room 12):** the episode-10 twist competes with bigger beats in episodes 12 and 15; about 8 of 20 cliffhangers are Voice/Call or Arrival/footsteps (rotate); rain-soaked roof and stairwell repeat heavily (visual sameness), and episode 9's car breaks the 3-5 location rule; the season question "Who is Warden?" ends with shoes only although Mara recognises him in episode 5 (payoff may feel withheld); the setup/payoff table is referenced but missing.
**episode.json (e01):** image prompts run 54-153 words and restate the character in every shot (compose at run time instead); no check of `duration` against frames/fps (81 frames at 16 fps = 5.06 s); no approval gate before the first GPU spend; `--force` can overwrite a take.

## 7. Phases
**Phase A (now, Mac only, zero cash, zero GPU):**
1. Fix `WRITING_GUIDE.md` and `SEASON_1.md` items above; add the setup/payoff table.
2. Schema v4 / `x_` fields, prompt composition, write-once outputs with `locks.json` and `approvals.jsonl`, `--force` safety.
3. `animatic` stage (A0) and preflight lint.
4. Burned-in AI label overlay (Pillow), caption text, `setparams` colour tagging, FFmpeg grade chain, CRF 17-18 master option, 1080x1920 target.
5. C2PA test: does FFmpeg 8.1.2 strip it, and can a free signer (c2patool / c2pa-python, licences to check) sign last?
6. `qa.py` skeleton (stdlib plus already-approved models) and the contact-sheet generator.
7. Trend sheet template and idea-card template; owner starts logging signals.
**Phase B (first GPU session):** the A/B in `docs/HQ_VIDEO_PLAN.md` (Wan variants, upscalers, grain, VAE and frame-0 colour checks), log per-stage seconds and VRAM, generate takes to label for QA calibration, lip-sync bake-off, Wan low-noise detailer test, then clean up (second GPU session cleanup and Hugging Face token revoke are still open in CLAUDE.md).
**Phase C (pilot):** one series idea through G0-G9 as episodes 1-3, private test upload, then post free on Reels and Shorts with hook A/B.
**Phase D (scale):** only after Phase C retention is read: remaining episodes in batches, weekly trend loop, second language, revisit paywall and payments (each paid item needs approval).

## 8. Decisions needed from the owner
1. Approve this plan as the direction (or change gates/phases).
2. Series choice: continue **Room 12** (needs the section 6 fixes) or run G0 on new ideas first?
3. Audience: India-only free reach first, or global? (Affects language, paywall, label wording.)
4. Is a free link-in-bio/analytics tool acceptable? Willing to use a YouTube Partner Program account if Shorts series needs one? (Nothing added.)
5. Labels: keep the on-screen "AI-generated" chip on every episode even after `--publishable`? (Recommended; also CLAUDE.md rule.)
6. GPU: confirm which machine(s) for the next session and whether a second GPU is available.
7. Lawyer review: before any paid launch.

## 9. Still unverified
Per-trope performance; real app-store prices; organic clip-to-install conversion; whether 60-75 s episodes retain like the 1-2 min norm; whether AI series earn; all QA thresholds; throughput; C2PA behaviour of FFmpeg 8.1.2 and of platform transcodes; primary texts of India's SGI rules, EU Art. 50, California AI Transparency Act and Play/Apple policies; GST/UPI rules; all licences listed as unverified in `docs/HQ_VIDEO_PLAN.md` and `LICENSES.md`.
