# Prompt guide (research notes, 2026-11-14)
**Reliability:** nearly all sources are vendor/marketing blogs found by web search, not official documentation or independent studies. Treat as community advice. The official Wan prompt guide was not found. Market figures vary a lot between sources.

## What the market looks like (indicative)
- Main apps named by sources: ReelShort, DramaBox, ShortMax, GoodShort, FlexTV, DramaWave. Creators often test on TikTok/Reels/Shorts first and port proven episodes to apps (one guide).
- AI share (reported, unverified): one source says AI-generated titles were 38% of a January 2026 top-100 micro-drama chart (7% a year earlier); another says 95% of faces in Q1 2026 Chinese micro-dramas were AI; another says over 10,000 AI titles a month in China. Revenue figures conflict ($750M in-app in Q1 2026 vs a $14B 2026 projection; $16.5B for China). Sensor Tower revenue mostly covers live-action shows.
- Studio workflows (vendor claims): end-to-end AI episodes, or AI for layers such as storyboards, locations, costume swaps, dubbing; Chinese models for cost/language, Runway/Veo for fidelity.
- Open question to check directly with each app: whether they accept AI-generated series.

## Story rules that sources agree on
- Hook inside 3 seconds: open on a strong emotion or shock line already in motion, no establishing shot.
- "3-7-21" pacing (CapCut): hook by 3 s, setup by 7 s, twist by 21 s.
- Structure: hook -> escalate -> reveal -> cliffhanger, repeat. Film Threat timing: about 10-15 s setup, 1-2 min development, 10-15 s cliffhanger.
- Episode length: about 1-3 minutes (ranges; 60-90 s suggested by one source).
- Paywall placement: no firm rule found. One source says viewers not hooked before the first payment screen are lost. Needs a dedicated check.
- Our demo vs the rules: hook line at 0-3 s, setup by about 7 s, reveal at about 19-22 s, cliffhanger last shot. It already follows this shape.

## Image-to-video prompts for Wan 2.2 (what the guides say)
1. The image already defines subject, place and look. Prompt only what moves and what the camera does. Do not re-describe the scene.
2. Template: [one main action], [one camera move], [environment effects], [speed]. Use concrete verbs.
3. One main action and one camera move per clip (clips are about 3-5 s). Several events produce rushed or smeared motion.
4. Say what should stay stable (for example "face stays the same", "tag text stays readable").
5. Missing motion words give static clips; contradictory camera commands break the clip.
6. Start with a fixed camera or one slow push and check the framing.
7. Use a negative prompt against artifacts (we now include "static image, frozen, no motion").
8. Test cheaply first (one clip, lower fps/steps) before full runs.

## Still-image prompts (FLUX schnell), from our own test
- Skin and framing: profile, silhouette, over-shoulder, hands/objects look natural; front close-ups look waxy.
- Avoid scenes with neon/signage text: it comes out garbled.
- Keep the character description text identical in every prompt.
- Generate 3 variants per shot and pick (done).

## What changed in our files
- `shots.json` (v3): only the motion prompts were rewritten to the rules above (one action, one camera move, what stays stable). The previous version is `shots_v2.json`; the first is `shots_v1.json`.
- `scripts/gen_visuals.py`: stronger negative prompt.

## Sources
- https://morphic.com/resources/list/top-ai-microdrama-studios
- https://beginnersinai.org/ai-short-drama-market-map/
- https://invideo.io/blog/ai-micro-drama-platforms/
- https://shhots.ai/blog/ai-microdramas/
- https://www.veed.io/learn/wan-2-2-prompting-guide
- https://help.scenario.com/en/articles/wan-2-2-models-the-essentials/
- https://blog.segmind.com/wan-i2v-prompts-tips-guide/
- https://unifically.com/blogs/wan-2.2-image-to-video-prompt-guide
- https://invideo.io/blog/ai-micro-drama-hooks-cliffhangers/
- https://www.capcut.com/create/short-form-video-storytelling-60-second-arc
- https://www.kapwing.com/resources/how-to-create-a-high-quality-micro-drama/
- https://filmthreat.com/features/what-are-the-characteristics-of-vertical-micro-dramas-key-insights-on-length-and-format/
- https://genra.ai/blog/ai-short-drama-script-formula-hooks-cliffhangers
- https://labthoughts.substack.com/p/two-minute-titans-the-business-model
