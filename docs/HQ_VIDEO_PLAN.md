# High-quality 1080x1920 video with Wan 2.2 (plan v2, 2026-12-08)
Decision: Wan 2.2 (Apache-2.0) is the motion model. LTX 2.5 and MiniMax H3 are not used (see LICENSES.md).
Status: **nothing here has been run.** Built from six research passes (official repo/configs, ComfyUI workflow files, GitHub issues, HF discussions, blogs). Reddit/Civitai were mostly unreachable, so community side-by-sides are missing. Tags: [official] = repo/docs/model card, [anecdote] = forum/blog, [guess] = our inference. Every number marked anecdote or guess is a starting point to A/B, not a proven setting. Full notes: scratchpad `research_*.md` (session-local).

## 1. Keyframe stills
- **Cast the face** on Z-Image-Turbo (or Z-Image Base for more variety; Turbo gives nearly the same face across seeds). Turbo [official]: 9 steps, CFG 0, no negative prompt, bf16. Base [official]: 28-50 steps, CFG 3-5.
- Prompt [consensus]: 80-250 words of prose: subject, environment, style (lens, light, film stock), composition. Skin words early: "visible pores, visible vellus hair, subsurface scattering, detailed skin texture". Name the light source and direction. Practical/mixed-colour light, asymmetry and small blemishes counter AI tells.
- Size [anecdote]: about 2 MP (e.g. 832x1472, two-stage latent upscale looked more natural than one pass).
- Face detailer [anecdote]: 8 steps, denoise 0.2-0.3 (0.1-0.3 for already-sharp faces), latent noise 0.05-0.1, 1024 crop, mask blur 8-16. Do not sharpen stills; no grain baked in (add it after the upscale).
- **Consistency:** reference sheet (front, 3/4, profile, expressions) of the cast face, then per-shot variants with FLUX.2 klein 4B (Apache; 4 steps, guidance 1) or Qwen-Image-Edit-2511 (Apache; 40 steps CFG 4, or 4 steps with Lightning LoRA; heavy on 24 GB). For the lead, train a character LoRA on 15-30 *synthetic* images (AI Toolkit on Z-Image Base: rank 32, lr 1e-4, ~3000 steps, compare checkpoints) [anecdote].
- **Skin LoRAs:** none documents synthetic-only training data. Safest: no third-party skin LoRA (or <= 0.6), and a look-LoRA trained on our own best stills. Avoid identity LoRAs. Check each card; "Apache on the card" is not proof about its data.
- Other candidates for a 20-prompt A/B: ERNIE-Image 8B (Apache), HiDream-O1-Image-Dev (MIT). Excluded: Qwen-Image-2.1 (research-only), FLUX.2 klein 9B (non-commercial), MiniMax H3-Image (territory). FLUX 3 Image Klein: free only under $5M revenue, licence unread.

## 2. Clip (Wan 2.2 I2V-A14B, GPU)
- **Official defaults [official]:** 40 steps, shift 5.0, CFG 3.5 (both experts), boundary 0.9 (switch to the low-noise expert), 81 frames at 16 fps, unipc. Vertical sizes: 480x832 and 720x1280 only. Official A14B command needs 80 GB; our 24 GB route is fp8/GGUF + offload (community).
- **ComfyUI templates differ:** with the Lightning LoRA: 4 steps, CFG 1, euler/simple, shift 5, split about half and half; without: 20 steps, CFG 4, shift 8 (FLF2V file). At CFG 1 negative prompts do nothing.
- **Prompt [official]:** I2V = motion + camera only, <= ~100 words, never re-describe the image. One continuous shot, one or two micro-motions (blink, breath, glance), physical cues ("eyes crinkle") not mood labels, name one camera move or "fixed camera", "preserve face and framing". Avoid rapid cuts, long action, legible text, exact lip-sync. Write "deep blue sky" to avoid overexposure.
- **Variants to A/B on the same seed and still:** (A) official-style quality reference: no LoRA, 40 steps (or 20), CFG 3.5, shift 5, boundary 0.9; (B) high-noise no LoRA CFG ~3, low-noise 4-step LoRA 1.0 CFG 1; (C) all-LoRA with high-noise strength lowered to 0.6-0.8; (D) B plus Slow-Mo-Fix LoRAs; (E) TI2V-5B baseline. Try 720x1280 vs 480x832 (slow motion is reported worse at 480p). Batch 8+ seeds per shot, pick by face permanence.
- **Known issues:** slow motion with the 4-step LoRA (lowering high-noise LoRA strength or raising resolution helped some users; the 3-sampler recipe is mixed); unwanted mouth movement in I2V (GitHub #77, open): add "talking, speaking, lips parting" to the negative prompt and use CFG ~3.5 on the high-noise pass, which the LoRA path cannot do; contrast/colour creep (Kijai #1541, open, unverified).
- **Camera/guided motion:** Wan 2.2 Fun Camera Control (Apache-2.0; presets pan/zoom/static; works with the 4-step LoRAs). Wan Animate only with a driving video that is not a real person's face.
- **Do not chain clips.** Fresh keyframe per shot, cut between. If chaining, 2-3 links max, never identical first/last frame (it suppresses motion in FLF2V).

## 3. Dialogue
- Default: hide mouths (backs, over-shoulder, reactions, hands, voice-over). Silent I2V keeps the best skin.
- Must-see talking close-ups of 3-8 s: bake off **InfiniteTalk** (Apache; Wan 2.1 base, 25 fps, softens skin in fast mode) vs **LongCat-Video-Avatar 1.6** (MIT; int8 ~15 GB; ~162 s for 10 s speech on a 4090 at 768x512) vs **Wan 2.2 S2V-14B** (Apache; same look as our stills; 16 fps, long clips collapse). Same still and same audio; audio CFG 3-5; full steps for finals; one or two windows per shot. Skip HuMo, MuseTalk; Wan Animate is not audio-driven.
- Mouth-only lip-fix patches (LatentSync 1.6, TaoMate-FVSR) are polish at best (seams, soft patch). TaoMate weights licence unverified.
- LTX 2.3 not used (conflicting licence reports).

## 4. Upscale and smooth (GPU)
- **SeedVR2 3B** to 1080x1920 (native ComfyUI >= 0.28.0; template: 3B INT8, 512 px tiles, 128 overlap). Batch size 4n+1, 21 or 81 for consistency; `color_correction=lab`; **input/latent noise 0** for skin (0.02/0.05 gave a beauty-filter look). Watch hair flicker (bigger batch, temporal overlap, external deflicker). 7B vs 3B skin: no comparison found, test both.
- FlashVSR v1.1 is faster (~41 s per 10 s) but has open face/teeth/flicker issues: SeedVR2 first for faces. Avoid per-frame CodeFormer/GFPGAN.
- **Optional low-noise detailer pass** [anecdote, one blog]: Wan low-noise expert as V2V, denoise 0.22-0.32 (0.15-0.24 conservative), 81-frame windows, 8-16 frames overlap, CFG 1-1.5 [guess]. Higher denoise = texture crawl/face drift.
- **RIFE x2** (16 to 32 fps) then resample to 24/30 with FFmpeg [guess]; FILM only where RIFE smears. Encoder fps must equal source fps x multiplier.

## 5. Mac finish (FFmpeg 8.1.2, tested on a synthetic clip)
- Order: upscale, neutral correction, grade, soften and chromatic aberration, bloom, vignette, **grain last**, tag.
- Colour-match every clip to one fixed reference still (not its own frame statistics). Skin-patch method: `crop=...,signalstats,metadata=print` then `eq`/`colorbalance` per clip.
- Works on this build: `lut3d` (use `interp=tetrahedral`), `curves`, `colorbalance`, `eq`, `colorchannelmixer`, `vibrance`, `colortemperature`, `vignette`, `noise`, `unsharp`, `rgbashift`, `deband`, `colorspace`. No `zscale`. Do bloom in RGB (`format=gbrp` chain), never on YUV planes (corrupted chroma in test).
- **Tag colour properly:** `-colorspace/-color_primaries/-color_trc` options alone left primaries/trc `unknown`. Use `setparams=colorspace=bt709:color_primaries=bt709:color_trc=bt709:range=tv` (or x264 `colorprim/transfer/colormatrix`), set `scale=out_color_matrix=bt709:out_range=tv` for RGB to YUV, and verify with `ffprobe -show_entries stream=color_range,color_space,color_transfer,color_primaries`.
- Grain: add after the upscale at 1080x1920; use slightly coarse grain (fine grain vanished at 1.5 Mbps in the test); deband dark gradients. Project default CRF 23 will likely erase it: test CRF 17-18 for the platform master, one clean high-bitrate H.264 file, then a private phone upload to see what survives. Platform bitrate figures conflict and none are official.
- LUTs: build the look from `curves`/`colorbalance` (no licence), or a LUT whose page states commercial use (e.g. FreeVisuals 35mm: free commercial, no resale). Record in LICENSES.md.

## First GPU test session
**Voices first (on nst-n7, about an hour, 8 GB-class job): `GPU_RUNBOOK_VOICES.md`.** The animatic voices are flat Kokoro placeholders, so Qwen3-TTS (designed voices with emotion instructions) is tested before the video tests, and the animatics are rebuilt with the winner before gate G3 is approved.

**One command, first real picture-and-video test: `setup/gpu/n7.sh videotest`** (3 pilot shots: s01 close-up face, s11 wide with motion, s20 dark; 3 Z-Image keyframe variants each, then Wan 2.2 I2V-A14B at 480x832 with the 4-step LoRA and without it on the same seed; ComfyUI is started and stopped by the script; results open in `episodes/room-12/e01/review/index.html`). Not tested yet; character references are not used, so identity across shots is not tested.

Original plan: three shots: close-up face, wide shot with motion (s07), dark scene. One variable at a time: clip variants A-E; 480 vs 720; then SeedVR2 3B vs 7B vs FlashVSR vs Lanczos; with/without detailer pass, RIFE, grain; frame-0 colour delta vs the still; VAE round trip colour check; lip-sync bake-off on one talking close-up. Record time and VRAM; judge 100% crops on a phone and after a private upload. Owner judges quality; Claude cannot see video.

## First measured run (2026-12-10, nst-n7, RTX PRO 4000 Blackwell 24 GB; `setup/gpu/n7.sh videotest`)
Pilot shots s01, s11, s20: 9 Z-Image keyframes (832x1472), 6 Wan 2.2 I2V-A14B fp8 clips (480x832, 81 frames, 16 fps), no failures, ComfyUI v0.46.0 accepted all three workflows unchanged.
- **Time:** keyframe about 9 s each (first one 15 s); `lora4` clip 72-75 s; `nolora` clip 645-704 s (about 9-10x slower). One full set of 3 shots took about 40 minutes.
- **Claude's look at 3 frames per clip (owner judges motion, skin in motion and taste):** photoreal skin texture in the keyframe; the same face, coat and scarf at start, middle and end of every clip checked (s01); teeth and fingers intact at this size; the Mara scar from the prompt is not visible; expression runs much stronger than "cold fury, jaw tight" (grimace in lora4, snarl in nolora); the face may resemble a real person (reverse-image check needed).
- **Not covered:** character references, identity across shots, motion quality, upscaling to 1080x1920, lip-sync.
- **Owner verdict (2026-12-10, after watching the review page):** `lora4` looks fine; `nolora` is more reactive. **Decision:** explore and draft every shot with `lora4` (about 75 s per clip: many seeds are affordable); re-render the emotional hero shots (reaction, confrontation, cliffhanger) with `nolora` using the seed that won (about 11 min each). A faster middle path (raw high-noise expert for the first steps, LoRA for the rest, per the Lightning discussions) is untested and is the next A/B if `nolora` for all hero shots costs too much. Because `nolora` reacts strongly, write calmer motion prompts where the acting should stay restrained ("lips barely move", "jaw tight, no snarl").
- **Budget check:** one episode of about 18 shots at 8 `lora4` seeds each is about 3 h of GPU time; 5-6 hero shots re-rendered with `nolora` add about 1 h. Fits the 13-24 GPU-hour estimate with room to spare, but it needs a booked GPU slot.

## Still unverified
Weights' HF/ModelScope pages for Wan; licences of the lightx2v and Slow-Mo-Fix LoRAs, SVI weights, SeedVR2/RIFE weights, camera LoRAs, TaoMate, several quantised repacks; whether a 4-step LoRA measurably costs skin pores; Z-Image Base vs Turbo skin; best detailer denoise; how much grain survives each platform; -14 LUFS target.
