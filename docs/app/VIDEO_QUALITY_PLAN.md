# Video quality plan (PLAN ONLY, 2026-11-15)
**OWNER DECISION 2026-11-15: monthly budget = ZERO, free tools only.** Track C (paid/human) is PARKED, not deleted: do Tracks A and B only. Revisit Track C only if the owner changes the budget. The decision gate on day 8 becomes: choose between Track A (photoreal-ish, free) and Track B (style change) for episodes 1-3, or pause.

Owner: the video pipeline session produces the videos; the app session only plays them. This plan is a proposal. Nothing here has been run, bought or signed up for. Prices, model names and limits below are NOT researched: each "check" item must be verified on official pages before any decision.

## 1. Problem (verified facts)
- Our demo = FLUX.1-schnell 4-bit stills + Wan 2.2 5B clips (576x1024, ~3 s each, 1 take per shot, seed 42), Kokoro-82M voices, no lip-sync, faces/mouths hidden by prompt design, consistency 2-4/5, episodes 2 and 3 still contain "PLACEHOLDER" cards (TEST_REPORT.md; app screenshots).
- Leading apps' own store pages (DramaBox, ReelShort) present photographic LIVE-ACTION footage with human actors and "hundreds of new episodes a month" (MARKET_UI_RESEARCH.md section 7). We did not watch their episodes.
- So the gap is mostly production method and budget, not one setting. No free tweak will fully close it; the plan below separates what is worth doing for free from what needs a decision.

## 2. Goal and how we will judge it
Goal for "good enough to test with strangers": a 60-90 s episode where (a) the main character looks like the same person in >= 80% of shots, (b) the voice does not break immersion, (c) there are no on-screen placeholders/artifacts in the first 10 s, (d) a stranger watches to the end and says whether they would watch the next one.
Rubric (score each 1-5, by the owner and 5 outsiders, not by Claude): face consistency, motion naturalness, voice naturalness, emotional impact, "would pay to continue". Record in a sheet; keep the cheapest option that reaches an average >= 3.5.

## 3. Track A: free improvements (do first, zero cost)
1. Finish the story: replace all placeholder shots for episodes 2-3 with real generated shots (content before polish).
2. More takes per shot: generate 4-8 seeds per shot, pick the best (cost: GPU time only). Keep a best-of log.
3. Character consistency: one fixed reference image per character; use image-conditioned generation or a character LoRA/embedding if a free tool supports it for the chosen model (check current options); reuse the same still as the first frame for all shots of a character; keep clothing/hair in the prompt verbatim.
4. Higher quality settings where time allows: more denoising steps on the still model (schnell is distilled for 4 steps; evaluate a non-distilled FLUX.1-dev only after reading its licence: commercial use may be restricted - check), higher clip resolution/steps, upscale with a free upscaler (check licence).
5. Direction: shorter shots with a camera move and one clear beat; use over-the-shoulder, hands, silhouettes, reflections (what the model does well) and cut on action; add a punch-in or whip transition; avoid long dialogue close-ups.
6. Sound is half of the experience: add room tone, rain, footsteps, phone ring/vibration, a low music bed (use CC0/public-domain sources; record the licence per file), ducking under voice, -14 LUFS (pipeline already supports).
7. Voice: test free TTS alternatives to Kokoro and add light prosody control (pauses, emphasis markers), pitch/room reverb for phone-call voices (premise is an audio-first story: a phone call can legitimately sound filtered). Check licences of any voice model; no cloning of real people.
8. Edit/grade: consistent colour grade across shots, subtle film grain (exists), speed ramps, subtitles stay as VTT (already separate).
Exit check for Track A: run the rubric on one 60-90 s episode. If the average is >= 3.5, stop here and move to content volume.

## 4. Track B: change the style so the weaknesses stop mattering (still free)
- Audio-first suspense: the premise is a phone call. Use mostly phone screens, hands, doors, shadows, with the voices carrying the story; lip-sync is then unnecessary.
- Illustrated / motion-comic look: consistent graphic style hides identity drift and low clip quality; 2.5D parallax, slow pans, strong typography, cut to black on beats.
- Both lower the bar to "feels intentional". Test one short episode in each style and compare with Track A using the same rubric.

## 5. Track C: paid or human options (owner decisions, nothing started)
| Option | What it buys | Questions to answer first |
|---|---|---|
| Paid top-tier video model for hero shots only (opening hook, cliffhanger) | Better faces, motion, sometimes native audio/lip-sync | Which providers exist today, price per second, commercial-use terms, watermarks, whether outputs may be used in a paid app, monthly budget ceiling |
| Premium AI voice service (non-cloned, licensed voices) | Natural delivery for key lines | Price, licence for commercial use, language/accent options, whether voices may be used in an app that charges |
| Lip-sync tool | Allows dialogue close-ups | Price, licence, quality on stylised faces |
| Human voice actors (hired or licensed) | Real acting; AI visuals + human voice is a common compromise | Budget, contracts and release forms, whether CLAUDE.md's rule "no real people's faces/voices" is changed for hired, consenting, paid performers |
| Live-action with human actors | What the leading apps appear to do | Budget, crew, location/permissions, insurance, legal entity (company country still undecided) - a different business |
| Stock/licensed footage | Production value without a crew | Licence for derivative/paid use, relevance to story |
Rules that must hold for any option: no real person's likeness without written consent, no copyrighted characters, keep the AI-generated disclosure, keep watermarks, record every licence in LICENSES.md, and ask before any spend.

## 6. Proposed schedule (about 2 weeks, each step ends with the rubric)
1. Days 1-2: finish placeholder shots; best-of-N generation for one episode; sound pass. Rubric run 1 (owner + 5 outsiders).
2. Days 3-5: Track B test episode (audio-first or illustrated); rubric run 2; compare cost/time per episode.
3. Days 6-7: research the Track C table from official pages (prices, licences); report options with total cost per episode.
4. Day 8: owner decision gate: stay free (A or B), pay for hero shots, hire voice, or pause the video side.
5. Days 9-14: produce 3 episodes in the chosen method; test with 5-10 strangers; measure watch-through and "continue?" answers.
Cost per episode and time per episode are tracked from step 1 so the unit economics (critic finding C-ADV-1) are known before any scale-up.

## 7. Risks
- Free models may plateau; a decision to spend or change style may be unavoidable.
- Model licences (FLUX, Wan, Kokoro) were not fully read for commercial use (LICENSES.md open points); public release depends on this.
- AI-generated content may carry platform and legal disclosure rules (unresearched).
- Outsider tests with 5-10 people are directional only.

## 8. What I need from the owner
Budget ceiling per month (zero or a number), whether hired voice actors are acceptable (rule change), whether to try the audio-first or illustrated style, and who runs the tests (owner + volunteers). Hand-over: the pipeline session owns generation; this document is the shared plan.
