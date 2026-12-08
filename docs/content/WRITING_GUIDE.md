# DramaClips writing guide (studio rulebook)
Head writer, 2026-12-06. Applies to every series and every `episode.json` (schema v3, see `STUDIO_CONTRACT.md`). The contract wins if the two disagree. Worked example: `episodes/room-12/e01/episode.json` (Room 12 pilot).

**Evidence labels.** **FACT** = read on the source page today or in our own tests. **REPO** = from our earlier research (`docs/app/research/MARKET_AND_COMPETITOR_RESEARCH_2026-11-29.md`, `PROMPT_GUIDE.md`), not re-read today. **OPINION** = craft judgement (mine or a practitioner blog). Most micro-drama "rules" online come from tool vendors and screenwriting blogs, not from the apps, so they are practitioner advice, not platform data.

---

## 1. What the research says (short)
| # | Finding | Label | Source |
|---|---|---|---|
| 1 | Episodes run about 1–2 screenplay pages, "60 to 120 seconds"; seasons often 60–100 episodes; the paywall often falls "around episode 10". | FACT (practitioner) | https://www.studiobinder.com/blog/micro-drama-script/ |
| 2 | Typical apps give 7–10 free episodes (ReelShort, GoodShort, DramaBox ~9, ShortMax 10); advice is to end the free run at the strongest unresolved beat, not a fixed number. | REPO + search summary (vendor) | https://labthoughts.substack.com/p/two-minute-titans-the-business-model ; https://miracuves.com/blog/short-drama-free-episode-strategy/ ; https://geekvibesnation.com/cost-to-finish-short-drama/ |
| 3 | Hook by 3 s, setup by 7 s, twist by 21 s ("3-7-21"); structure hook → escalate → reveal → cliffhanger, repeated. | OPINION (vendor) | https://www.capcut.com/create/short-form-video-storytelling-60-second-arc ; https://invideo.io/blog/ai-micro-drama-hooks-cliffhangers/ |
| 4 | Good cliffhangers "create new problems rather than postponing existing ones"; cut any line that does not reveal something, shift power or raise stakes; favour close-ups and reactions, avoid big action and complex geography in 9:16. | FACT (practitioner) | https://www.studiobinder.com/blog/micro-drama-script/ |
| 5 | YouTube: microdramas passed 6.5 B views in H1 2026; 40 % of views came 30+ days after upload; its featured creators pull viewers "directly into the conflict within moments" with "fast-paced 60-second scenes". | FACT (YouTube blog) | https://blog.youtube/culture-and-trends/the-evolution-of-web-series-on-youtube-microdramas/ |
| 6 | Leading genres are high-emotion: romance, revenge, fantasy, family conflict, status reversal. Familiar setups: secret marriages, hidden heirs, revenge plots, enemies to lovers. | FACT (Sensor Tower description, not a ranking) | https://sensortower.com/blog/state-of-short-drama-apps-2026-report ; https://www.studiobinder.com/blog/micro-drama-script/ |
| 7 | Viewer complaints: pulpy, formulaic scripts; for AI, the uncanny valley undermines emotion. 99.9 % of AI series in China reach almost nobody: volume is not a strategy. | REPO (TechCrunch opinion; Xataka unverified) | https://techcrunch.com/2026/01/23/tiktok-like-microdramas-are-going-to-make-billions-this-year-even-though-they-kind-of-suck/ ; https://www.xataka.com/streaming/china-se-producen-470-series-hechas-ia-al-dia-99-9-ellas-no-llega-a-nadie |
| 8 | Short-drama apps convert fast but retain badly (6-month retention 1.8 % vs 8 % for other entertainment apps). Story quality, not tricks, is what keeps people. | REPO / FACT (RevenueCat estimate) | https://www.revenuecat.com/blog/growth/short-drama-mobile-acquisition-monetization |
| 9 | Wan image-to-video: the image fixes subject, scene and style, so the prompt should be "Motion + Camera movement"; text-to-video is "Subject + Scene + Motion" with shot size, angle, lens, movement and lighting vocabulary. | OPINION (community copy of the Wan guide; Alibaba's own page did not load today) | https://www.huggingface.co/blog/MonsterMMORPG/how-to-prompt-wan-models-full-tutorial-and-guide ; https://help.aliyun.com/en/model-studio/text-to-video-prompt (not reachable 2026-12-06) |
| 10 | Short-form hooks (paid-ad data, not organic: treat as a hint and test our own hooks, see section 12): TikTok's ad guide reports that over 63 % of the highest-CTR ads put the key message in the first 3 s; no peer-reviewed study on organic hooks was found. Qwen-Image prefers descriptive prose over keyword lists; later clauses get diluted. | FACT (search summary of TikTok guide) / OPINION | search summary of https://influencermarketinghub.com/viral-tiktok-hooks-examples/ ; https://www.promptzone.com/tara_salas/prompting-qwen-image-structure-text-and-quantization-3olm |
| 11 | Our own Phase 0 test: faces drift between shots (consistency ~3/5), front close-ups look waxy, hands and on-screen text are risky, dead air of 1–4 s between lines hurt the cut, clips are stable for about 3 s. | FACT (our test) | `TEST_REPORT.md` |

Not found (open): official ReelShort/DramaBox writing rules, real drop-off curves per second for micro-drama episodes, an official Wan 2.2 prompt guide from the Wan repo.

---

## 2. Series rules
1. **One-sentence premise** with a personal wound and a secret. If it needs a paragraph, sharpen it (StudioBinder).
2. **3 recurring characters + 1 voice** is our ceiling (AI consistency costs scale with cast). Each has a `want` (what they chase) and a `need` (what they must learn), and they conflict: one character's want blocks another's.
3. **Season = 20 episodes** for us (competitors run 60–100; we are a small studio). Four acts of five. Each act ends on a bigger turn.
4. **Binge point at episode 10:** the season's strongest twist. Competitors put the paywall there; we stay free, but it is the moment a viewer decides to finish the season.
5. **Reveal ladder:** one new fact per episode, one big reversal per act. Never answer a question without opening a bigger one.
6. **Setups and payoffs:** every prop or line that matters later (the key, the voicemail, the red coat) is shown in a calm moment first. Keep a setup/payoff table in the season outline.
7. **Hidden characters are a tool:** a silhouette or a voice (Jonah, Warden) gives mystery and hides AI weak spots. Write the reveal into the season plan.

---

## 3. Episode template (60–75 s, 14–20 shots)
| Time | Beat (`beat` field) | Job | Shot guidance |
|---|---|---|---|
| 0–3 s | `hook` | Conflict already in progress: an accusation, a threat, a shock line, or a strong prop pushed at the lens. No establishing shot, no names-and-places setup. The first line starts by 0.3 s. | Close-up, `talk`, face sharp |
| 3–7 s | `setup` | The other side answers; we learn who wants what. | Reverse close-up |
| 7–20 s | `setup` / `turn` | Escalate twice: each line raises stakes or shifts power. One insert shot (prop, hand, phone) as visual proof. | Alternate close-ups + 1 insert |
| 18–25 s (aim ~21 s) | `reveal` (the twist) | The fact the viewer did not expect. | Hold on a reaction |
| 25–50 s | `turn` / `reveal` | Consequence of the twist; a second, bigger reveal (an arrival, a voice, a memory). | Wide for an arrival, then close-ups |
| 50–60 s | `turn` | Emotional peak: the lead is hurt, cornered, or exposed. Give one beat of silence on a face. | Extreme close-up |
| last 5–8 s | `cliffhanger` | A new problem lands (new person, new voice, new threat, a decision). Cut on the question, never on the answer. Last line ends ≤ 2 s before the cut. | Insert + one strong final frame, cut to black |

Episode N+1 opens on the cliffhanger's consequence within 3 s (not a recap). A 2–3 s "previously" is allowed only as the hook itself.

---

## 4. Hook patterns (pick one per episode; rotate)
1. **Accusation with proof:** "You swore it was an accident. Then why keep this?" + prop to lens. (Room 12 E1)
2. **Impossible person/voice:** someone dead or absent speaks.
3. **Ultimatum:** "One condition. You go first."
4. **Confession mid-sentence:** start on the second half of a terrible admission.
5. **Answer to last episode's question**, delivered as a threat.
6. **Wrong-footing visual:** a calm image with an alarming sound (buzz, door, footsteps).
Never: a slow establishing wide, a title card, a character waking up, a recap longer than 3 s.

## 5. Cliffhanger patterns (state the type in your notes)
- **Arrival** (someone enters), **Voice** (a call, a recording), **Revelation** (one line rewrites the past), **Threat** (deadline or danger), **Decision** (a character must choose now), **Loss** (the key falls, the phone dies).
- Rule: it must create a **new** problem (StudioBinder). "Will she answer?" is weak; "the caller knows where she is" is strong.
- Rotate types: no two consecutive episodes end on the same type.

---

## 6. Dialogue rules
1. **≤ 12 words per line** (contract and lip-sync), but the fit rule in 2 usually bites first: in a 4.5 s talk shot a line that starts at 0.3 s fits about 9 words. Most lines 4–9 words. `python -m studio.preflight <episode dir>` checks this.
2. **Pace: plan 2.5 words per second** of speech (about 150 words per minute, OPINION; slower for emotional lines). A line needs `start` + words / 2.5 + 0.3 s tail ≤ shot `duration`.
3. **Density:** 90–130 spoken words per 70 s episode (the pilot has 98). More than that and shots become talking heads; less and the cut feels empty.
4. **One speaker per `talk` shot**, and the speaker is in `characters`. Reactions get their own shot.
5. **Subtext:** characters say less than they mean. Prefer questions, threats, and denials to explanations. Never explain the backstory the audience can infer ("As you know, eight years ago…").
6. **Every line does one of three things:** reveals a fact, shifts power, or raises stakes. Otherwise cut it.
7. **Names:** say a character's name once early in the pilot; after that, rarely.
8. **Hidden speakers** (silhouette, phone, voice-over) use `kind: "silent"` with `dialogue` (see contract note in section 10).
9. **No dead air:** never more than 3 s without a line, a sound effect event or a music change; up to 5.5 s is allowed only for an arrival or a cliffhanger, and only with sfx (Phase 0 lesson: 1–4 s silences hurt).
10. **Emotion field:** two or three words that a voice engine and an actor would both understand ("cold fury", "pleading, cracked"). Avoid vague words like "sad".

---

## 7. AI-friendly shot rules
1. **Duration 2–5 s per shot** (Wan clips are 3–5 s; ours were stable for about 3 s, then faces drift). Talk shots 2.5–4.5 s.
2. **1–2 characters per shot.** Never crowds. A third person only as a silhouette or a blurred shape.
3. **3–5 locations per series**, ideally 1–2 per episode. Reuse plates.
4. **Talk shots:** close-up or medium close-up, face frontal or three-quarter, mouth unobstructed (no scarf, hand or hair across it), steady camera or a slow push. Lip-sync models re-render the mouth at 256–512 px, so the face must be large in frame (`TESTS_NEXT_GPU.md`).
5. **Silent shots** carry the AI's strengths: silhouettes, backs, over-the-shoulder, hands holding one object, light changes, rain, doors.
6. **Avoid:** fast action, fights, running, hands doing fine work, eating, hugging, more than one moving person, mirrors, readable text (phone screens are glow only; the only text allowed is 1–3 characters on a prop, like "12"), fire itself (show glow/smoke), real brands.
7. **Wardrobe and markers are fixed** per character (bible `wardrobe`, plus one distinctive mark such as Mara's eyebrow scar). Repeat them verbatim in every `image_prompt`.
8. **One action and one camera move per shot.** Camera vocabulary: close-up / medium close-up / medium / wide; eye-level / low angle / over-the-shoulder / profile; static, slow push-in, slow pull-back, pan, handheld sway.
9. **Inserts** (props, phones, pockets) every 3–5 shots: cheap, consistent, and they carry voice-over lines.
10. **Flashbacks** get their own location and grade (desaturated, warmer, heavier grain), 2–3 s each.

---

## 8. Prompt rules
**`image_prompt` (keyframe, Qwen-Image / FLUX style).** Write descriptive prose, most important first (the model weights the start; later clauses get diluted):
`[shot size + angle] of [character tag from bible, verbatim] [doing one thing], [location in one clause], [light], [mood], [film look].` For talk shots add "Face fully visible and sharp, mouth unobstructed." Keep it under about 120 words. Put negatives in the bible `negative`, not in the prompt.

**`motion_prompt` (Wan 2.2 image-to-video).** The image already sets who, where and style. Describe only **what moves, in time order, plus one camera move, plus what must stay the same**:
`[main action as a sequence of verbs] → [secondary motion: rain, hair, coat, light] → [camera move] → [stability: "Her face and red coat stay the same throughout."]`. Concrete verbs ("takes one slow step", "turns her head", "the glow pulses"), never adjectives alone. Phase 0 showed that a missing motion verb gives a static clip and that two events in 3 s smear.

**`end_frame_prompt`**: use only when the last frame matters (a door fully open, a fade to black). Otherwise `null`.

---

## 9. Growth clips (TikTok / Reels / Shorts)
- Cut each episode into one 15–30 s clip that starts on the hook line or the twist, never on an establishing shot. Burn-in captions for the clip only (the app uses the `.vtt`).
- End on the cliffhanger frame with no resolution, so the loop back to the start feels like a question.
- Disclose AI on every platform (see the market research file for labelling rules).

---

## 10. Owner checklist (tick before an episode goes to the studio)
**Story**
- [ ] Hook: conflict on screen and a line starting by 0.3 s; the viewer has a question by 3 s.
- [ ] Twist lands between 18 and 25 s.
- [ ] A second, bigger reveal before 50 s.
- [ ] Cliffhanger creates a new problem; type differs from the last episode.
- [ ] Lead's want and need are both visible in the episode.
- [ ] One setup for a later episode is planted.
- [ ] No backstory explained in dialogue.
**Dialogue**
- [ ] Every line ≤ 12 words; 90–130 words total.
- [ ] Each line fits its shot (start + words / 2.5 + 0.3 ≤ duration).
- [ ] No gap over 3 s without a line, sfx or music change (5.5 s max at an arrival or cliffhanger).
**Production**
- [ ] 14–20 shots, each 2–5 s; total within ±5 s of `target_seconds`.
- [ ] Every `talk` shot: one visible speaker, face large and mouth clear.
- [ ] Hidden characters (Jonah, Warden) never in a `talk` shot.
- [ ] ≤ 2 characters per shot; ≤ 2 locations per episode (flashback excepted).
- [ ] No fights, crowds, readable text, fire, real people or brands.
- [ ] Character tags in image prompts copied verbatim from the bible.
- [ ] Every motion prompt has an action verb, one camera move and a stability sentence.
**Ethics and rules**
- [ ] No real person's face or voice; voices are designed, not cloned.
- [ ] No copyrighted characters.
- [ ] TEST ONLY label stays until licences are verified.

---

## 11. Notes for the manager (contract gaps found while writing)
- Dialogue on `silent` shots (voice-over, phone voice, a hidden speaker) is used throughout Room 12 but is not stated in the contract. Proposed: allow it, and add an optional per-line `"delivery": "on_screen" | "off_screen" | "phone"` so the voices and assemble stages know to apply a phone filter and skip lip-sync.
- `sfx` and `music` have no fixed vocabulary. Words used in the pilot: sfx `rain, wind, door, footsteps, beep, buzz, ring, static`; music cues `tension_low, tension_rise, sting`. Proposed: list the allowed names in the contract.
- No `notes` field per shot (useful for the director's intent, e.g. "cliffhanger type: voice").

---

## 12. Process, scoring and tests (added 2026-12-08 from the series pipeline research)
Full gates G0-G9 are in `docs/SERIES_PIPELINE_PLAN.md`. What a writer needs:
- **Idea score (0-5 each, weighted, pass at 70/100):** premise = wound + secret in 20 words (x4); the 3-second hook stands alone (x4); reveal runway of 20+ distinct facts (x3); one dominant emotion repeated (x3); differs from clichés (x2); **production fit: at most 3 on-screen characters, 3-5 locations, no banned shots (x4, a score under 3 rejects the idea)**; clip and rewatch potential (x1); a clear thing the viewer pays to get (x1).
- **Story load:** four major beats in 70 s with about 98 spoken words and hidden mouths is heavy. List what each beat needs the *pictures* to carry, and cut a beat if a shot cannot show it.
- **Models cannot do (avoid in scripts):** physical contact between characters, readable text on moving objects, exact object-state tracking (a key that snaps, a cracked phone), fine hand work, a take that must repeat exactly.
- **Critic loop:** at most 3 rounds, one scene or beat at a time, versions logged. A model checks rules (word budgets, setup/payoff, banned shots); taste is the owner's call.
- **Tests before volume:** make episodes 1-3, post 3 hook variants of one 15-25 s cut, read 3-second hold, average percent viewed, replays and shares. Differences under about 2x on small views are noise. If a clip is in the bottom third of the account's own average-percent-viewed after 7 days, rework the hook before the story.
- **Paywall:** "episode 10" is vendor practice, untested for us. We are in free-launch mode; decide from our own continuation data (episode 1 to 2 to 3).
- **Labels:** every episode carries a burned-in "AI-generated" chip (kept after TEST ONLY is removed) and the platform AI toggle is on for every post.
