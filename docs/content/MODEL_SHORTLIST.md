# Model shortlist (licence verifier, 2026-12-06)

Hardware: two RTX PRO 4000 Blackwell, 24 GB VRAM each, 59 GB RAM. Machine-readable version: `studio/models.json` (66 entries, licence fields verified 2026-12-06).

How this was checked: Hugging Face API (licence tag, gating, revision, file sizes) for about 90 repos, then I read the licence file itself (HF `LICENSE`, GitHub `LICENSE`) or, when there is no file, the licence section of the official model card. "Read" below means I read that text. "Tag" means only the HF metadata, which is **not** a verification. VRAM figures are estimates from cards and ComfyUI repacks, not measured on n6/n7. This is not legal advice.

**Verdicts:** USE = winner; BACKUP = verified alternative; REJECT = licence or hardware rules it out. `commercial_ok: true` only where I read the licence text.

## Summary

| # | Stage (contract module) | Winner (USE) | Licence | Backup | Licence |
|---|---|---|---|---|---|
| 1 | Character/location stills (`refs`) | Z-Image-Turbo | Apache-2.0 (read) | Qwen-Image-2512; try Ming-Image-0.2-Design | Apache-2.0 (read); MIT (read) |
| 2 | Identity keyframes from refs (`keyframes`) | Qwen-Image-Edit-2511 | Apache-2.0 (read) | FLUX.2 [klein] 4B | Apache-2.0 (read) |
| 3 | Image-to-video + first/last frame (`motion`) | Wan2.2-I2V-A14B fp8 + lightx2v 4-step LoRA | Apache-2.0 (read; LoRA tag only) | LTX-2.5 (22B) | LTX-2.x Community: free under $10M revenue (read) |
| 4 | Talking / lip-sync (`talk`) | LongCat-Video-Avatar 1.6 | MIT (read) | InfiniteTalk (Wan2.1-14B) | Apache-2.0 (read) |
| 5 | Expressive TTS, designed voices (`voices`) | Qwen3-TTS 1.7B VoiceDesign (+ Base to keep the voice) | Apache-2.0 (read) | ZONOS3-Mini | Apache-2.0 weights / MIT code (read) |
| 6 | Music (`music`) | ACE-Step 1.5 (turbo; XL for quality) | MIT (read) | Stable Audio 3 small-music | Stability Community, gated, **unverified** |
| 7 | Sound effects (no contract stage yet) | FFmpeg synthesis (current) + LTX-2.5 video-to-audio | none needed / LTX-2.x (read) | Stable Audio 3 small-sfx | **unverified** (gated) |
| 8 | Upscale to 1080x1920 (`upscale`) | SeedVR2-3B (7B fp8 for A/B) | Apache-2.0 (read) | FlashVSR v1.1 | Apache-2.0 (read) |
| 9 | Frame interpolation (no contract stage yet) | RIFE 4.25 (Practical-RIFE) | MIT (read) | FILM | Apache-2.0 (read) |
| 10 | Automatic QA scores (`qa`) | DINOv2 (identity), RAFT (motion), SigLIP2 (prompt match) | Apache-2.0 (read), BSD-3 (read), Apache tag (unverified) | SyncNet (lip offset), LAION aesthetic v2 | MIT code / weights unverified |

## Quality evidence (independent where possible)
- Artificial Analysis Image-to-Video, open weights (AA-Video-I2V v2.1, read 2026-12-06, https://artificialanalysis.ai/video/leaderboard/image-to-video/open-weights): MiniMax H3 1135, Hyperflow H3 1121, Pika H3 Flex 1116, **LTX-2.5 Fast 916 / Pro 912**, LTX-2.3 828-836. The top three are all MiniMax-H3 licence (REJECT, see below), so LTX-2.5 is the best-ranked commercially usable open model on that board. Wan 2.2, Kandinsky 6, LongCat and HunyuanVideo 1.5 are not listed there, so I have no independent head-to-head for Wan vs LTX-2.5: the owner must A/B on our own shots.
- Artificial Analysis Text-to-Image, open weights (AA-Image-T2I v2.1, https://artificialanalysis.ai/image/leaderboard/text-to-image/open-weights): Ming-Image-0.2-Design 1093, MiniMax H3-Image 1065, Qwen-Image-2.1 1047, FLUX 3 Image Klein 1039, HiDream-O1-Image 978, **Z-Image Turbo 936**, FLUX.2 klein 9B 931, Qwen Image (Aug 2025) 911, FLUX.2 klein 4B 838, OmniGen V2 701. Above Z-Image, every model is non-commercial, territory-restricted, gated-unread or (Ming) not shown to fit 24 GB.
- Talking avatar: no independent leaderboard found. LongCat-Video-Avatar 1.6 card reports a vendor-run arena (33,051 votes, Elo 1068.1, 2nd of 6, behind OmniHuman-2.0, ahead of Kling Avatar 2.0 and HeyGen). Treat as a vendor claim.
- TTS: no independent arena result found for Qwen3-TTS/ZONOS3 in this pass; ZONOS3 card cites its own ZTTS2-Eval.

**Source conflicts:**
- HiDream-O1's card says "#8 in the Artificial Analysis Text to Image Arena" and a search snippet said Elo 1187. The live AA page shows HiDream-O1-Image at 978 (rank 12-18). I trust the live AA page because it is the primary source and current.
- DOVER and Q-Align: the HF tags say MIT, but the GitHub LICENSE files are S-Lab License 1.0 (non-commercial). I trust the LICENSE file.
- ThinkSound: HF LICENSE.md is Apache-2.0, but the GitHub README says "Commercial use is NOT permitted." I trust the stricter README.
- LICENSES.md (2026-11-17) listed Chatterbox as "retired". The card (modified 2026-06-10) still offers it under MIT, and newer Chatterbox variants exist. That does not change the verdict (BACKUP).

## Stage details

### 1. Character/location design stills (`refs`)
- **USE: Z-Image-Turbo** (`Tongyi-MAI/Z-Image-Turbo`, https://huggingface.co/Tongyi-MAI/Z-Image-Turbo). Apache-2.0: I read GitHub `Tongyi-MAI/Z-Image/LICENSE`. 6B, 8 steps, bf16 fits 24 GB (~16 GB est.), ComfyUI native. AA Elo 936. Strong photoreal skin texture, matching CLAUDE.md prompt v2.
- **BACKUP: Qwen-Image-2512** (Apache-2.0: read the GitHub Qwen-Image LICENSE). It shares its encoder and VAE with the keyframe winner. 20B: needs fp8 or GGUF on 24 GB.
- **TRY: Ming-Image-0.2-Design** (MIT, read). Ranked #1 open (1093), but it is a design-focused model and the card validates only "one CUDA GPU with 80 GiB VRAM". Test only with a GGUF or Comfy-Org repack.
- BACKUP-2: HiDream-O1-Image (card says MIT, but it needs Gemma weights under the Gemma Terms, which I did not read). FLUX.2 [klein] 4B (Apache, read; card: "Open weights available for commercial use under the Apache 2.0 license").
- **REJECT:**
  - Qwen-Image-2.1 / 2.1-Turbo / PE: Qwen Research License "FOR NON-COMMERCIAL PURPOSES ONLY" (read).
  - FLUX.2 dev and FLUX.2 klein 9B: FLUX Non-Commercial (tag).
  - MiniMax H3-Image: territory exclusions (read).
  - HunyuanImage 3.0: Tencent territory licence (read); 168 GB.
  - FLUX 3 Image Klein: gated, licence text unread. The model page says commercial output is allowed only for "Qualifying Users with less than US$5M" revenue. Peak memory is 25-31 GB at 1024px. Not used until the owner reads it.

### 2. Identity-consistent keyframes (`keyframes`)
- **USE: Qwen-Image-Edit-2511** (https://huggingface.co/Qwen/Qwen-Image-Edit-2511). Card: "Qwen-Image is licensed under Apache 2.0." Multi-image input (character sheet + location plate + pose). On 24 GB: fp8 transformer (~20 GB) with the 7B VL encoder offloaded, or unsloth GGUF Q8. Lightning 4/8-step LoRA from lightx2v (Apache tag, not read).
- **BACKUP: FLUX.2 [klein] 4B** (multi-reference editing, Apache, read, small).
- **REJECT (identity adapters):**
  - InfiniteYou: CC-BY-NC, "for academic research purposes only".
  - InstantID and PuLID: Apache code, but they need InsightFace antelopev2/ArcFace face models, which are non-commercial. PuLID-FLUX also uses FLUX.1-dev (non-commercial).
  - IP-Adapter FaceID variants: same InsightFace dependency.
  - Identity therefore comes from reference-image editing plus LoRA training on our own generated (fictional) character sheets, scored by DINOv2 (stage 10).

### 3. Image-to-video, first/last frame (`motion`)
- **USE: Wan2.2-I2V-A14B** in ComfyUI. Card: "We claim no rights over the your generated contents"; GitHub LICENSE.txt is plain Apache-2.0 (read).
  - Setup: fp8 high+low noise experts (~14 GB each, loaded one at a time), umt5 fp8, block swap. Official bf16 needs 80 GB.
  - Speed: the lightx2v 4-step LoRAs (`lightx2v/Wan2.2-Distill-Loras`, ~0.6 GB each, Apache by tag) cut generation about 5-10x, at some cost in motion (CLAUDE.md already notes weak motion in s07/s09: A/B with and without them).
  - First/last frame: Wan2.2 FLF in ComfyUI, or Wan2.1-FLF2V-14B-720P (Apache).
- **BACKUP: LTX-2.5** (https://huggingface.co/Lightricks/LTX-2.5, 22B). Highest AA score among usable licences. NVFP4/int8 ComfyUI checkpoints suit Blackwell 24 GB (unmeasured). It also does audio-to-video and video-to-audio. Licence read (LTX-2.x Community, amended 2026-11-11):
  - Free while annual revenue (incl. affiliates) is under $10,000,000.
  - We must keep watermark, provenance and latent-disclosure features, and comply with the EU AI Act and the California AI Transparency Act.
  - "reasonable efforts to use the latest version".
  - The licensor may restrict use remotely, and revoke the licence if disclosures are removed.
- BACKUP-2: Kandinsky 6.0 Pro 29B / Lite 3B (MIT, read). Image-to-audio-video with lip-sync, 5 s clips. 24 GB needs community int8/GGUF. BACKUP-3: LongCat-Video (MIT, read).
- **REJECT:**
  - MiniMax H3 and its derivatives Pika-H3-Flex and hyperflow-h3-flash: the licence (read) excludes "the European Union, the United Kingdom, the Republic of Korea and the United States of America" and bars displaying Outputs outside the territory. Our clips go to TikTok/Reels/Shorts worldwide.
  - HunyuanVideo-1.5: Tencent licence "DOES NOT APPLY IN THE EUROPEAN UNION, UNITED KINGDOM AND SOUTH KOREA" (read).
  - MAGI-2-preview: Apache, but a 228 GB transformer plus a 27B encoder, with no 24 GB path.
  - SkyReels-V3: binding licence is a PDF I did not read (unverified).

### 4. Talking / lip-sync video (`talk`)
- **USE: LongCat-Video-Avatar 1.6** (https://huggingface.co/meituan-longcat/LongCat-Video-Avatar-1.6). Card: "The model weights are released under the MIT License." GitHub LICENSE read.
  - Takes image + audio, for single or multi-person shots, and stays stable on long clips.
  - Comfy-Org repack: int8 DiT 16 GB + umt5 int8 5.7 GB + whisper encoder + DMD LoRA, about 24.6 GB of downloads. Fits one 24 GB card (est.).
- **BACKUP: InfiniteTalk** (Apache, read; Kijai WanVideoWrapper fp8 + block swap). BACKUP-2: Wan2.2-S2V-14B (Apache) and HuMo (Apache, read).
- Lip-fix pass only: MuseTalk (card: "available for any purpose, even commercially"; depends on whisper/dwpose/S3FD, not read). LatentSync 1.6 (OpenRAIL++ by tag, unverified).
- **Not used:**
  - daVinci-MagiHuman: generates its own speech, so we lose our TTS control. Card says Apache; the GitHub LICENSE returned 404.
  - HunyuanVideo-Avatar: same Tencent territory exclusion.

### 5. Expressive TTS with designed voices (`voices`)
- **USE: Qwen3-TTS-12Hz-1.7B-VoiceDesign** (https://huggingface.co/Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign). GitHub LICENSE Apache-2.0, read.
  - Creates a voice from a text description and takes natural-language emotion and prosody instructions. About 8 GB VRAM (est.).
  - Approve one sample per character, then use `Qwen3-TTS-12Hz-1.7B-Base` (Apache) with that sample so the voice stays the same across episodes. This clones our own designed voice, never a real person's.
- **BACKUP: ZONOS3-Mini.** Card: weights "under Apache 2.0"; code MIT (read). Shapes age, accent and texture, and steers emotion and pace. BACKUP-2: maya1 (description voices, 20+ emotions; Apache by metadata only, card hedges, so unverified).
- BACKUP-3: Chatterbox (MIT, read; emotion exaggeration; needs a reference clip). BACKUP-4: Dramabox (very expressive; LTX-2 Community under $10M, read; Gemma Terms unread). Both apply the Perth watermark by default: keep it on.
- Fallback: Kokoro (current).
- **REJECT:**
  - VibeVoice: card "limited to research purpose use".
  - Higgs TTS 3: research/non-commercial. The Creator Use Grant allows monetised posts with a visible "Boson AI Higgs Audio" credit, but excludes integration in an end-user product. Our streaming app is borderline, so the owner decides.
  - IndexTTS-2.5: bilibili licence allows commercial use under caps (100M MAU / RMB 1B), but it only clones voices. Not preferred.

### 6. Music (`music`)
- **USE: ACE-Step 1.5** (https://huggingface.co/ACE-Music/Ace-Step1.5). GitHub LICENSE MIT, read.
  - Card: "You can strictly use the generated music for commercial purposes" and "Professionally licensed music tracks" (vendor claim about training data).
  - Comfy-Org turbo AIO is 10 GB. XL turbo (20 GB) wants about 20 GB VRAM without offload.
- **BACKUP: Stable Audio 3 small-music** (0.6B). Gated; the community licence page says free under USD 1M revenue, with registration and a "Powered by Stability AI" credit. Unverified until the owner reads the gated LICENSE.md.
- **REJECT:** YuE2-3B ("Creative Commons Attribution-NonCommercial", read). MusicGen (CC-BY-NC, from memory, not re-read).

### 7. Sound effects / foley (not a contract stage yet)
- **USE now:** FFmpeg-synthesised SFX already in `pipeline/build.py` (no licence needed). For clip-matched foley, use LTX-2.5 video-to-audio under the LTX conditions above. Its foley quality is untested.
- **Candidate winner after the owner reads the gated licence:** Stable Audio 3 small-sfx (0.6B). Training data: AudioSparx licensed + Freesound CC0/CC-BY/CC-Sampling+.
- **REJECT:**
  - MMAudio: "checkpoints are licensed under CC BY-NC 4.0".
  - HunyuanVideo-Foley: Tencent territory licence.
  - ThinkSound: "Commercial use is NOT permitted".
  - PrismAudio: "Commercial use is not permitted".

### 8. Upscaling to 1080x1920 (`upscale`)
- **USE: SeedVR2-3B** (https://huggingface.co/ByteDance-Seed/SeedVR2-3B). Card: "SeedVR and SeedVR2 are licensed under the Apache 2.0"; GitHub LICENSE read. Native ComfyUI (Comfy-Org/SeedVR2: fp16 6.8 GB, nvfp4 2.0 GB, 7B fp8 8.2 GB). Use tiling at 1080x1920.
- **BACKUP: FlashVSR v1.1** (Apache, read; much faster). Its card warns that ports without LCSA sparse attention lose quality. BACKUP-2: Kandinsky VSR 2.0 (MIT, read; 1.4B, 2 steps; released 2026-11-23, little field evidence).

### 9. Frame interpolation (not a contract stage yet)
- **USE: RIFE 4.25** (hzwer/Practical-RIFE, MIT, read; weights linked from the README, no separate weight licence found). Used if the 24 fps Wan output must become the 30 fps of `format.fps`.
- **BACKUP: FILM** (Apache, read).
- **REJECT: GIMM-VFI** (S-Lab "non-commercial purpose", read).

### 10. Automatic quality scoring (`qa`)
- **USE:**
  - Identity: DINOv2-base (Apache, read). Cosine similarity of the character crop in each keyframe against the approved refs.
  - Prompt match: SigLIP2-so400m (Apache by tag, unverified until read).
  - Motion: RAFT optical flow (BSD-3, read) for mean flow, frozen clips and jitter.
  - Audio: audiobox-aesthetics (CC-BY-4.0 by card, needs credit).
- **BACKUP:**
  - SyncNet (MIT code; weights' licence not stated) for lip offset.
  - LAION improved aesthetic predictor v2 (Apache, read). It runs on OpenAI CLIP L/14, whose card puts "Any deployed use case" out of scope, so use it for internal ranking only.
- **REJECT:**
  - InsightFace/ArcFace (non-commercial).
  - DOVER and Q-Align (S-Lab non-commercial).
  - DINOv3 (gated custom licence, unread; not needed).

## Fit, downloads, placement
Estimates, not measured on n6/n7.
- **Winners download, about 145 GB:**
  - Z-Image-Turbo ~21 GB
  - Qwen-Image-Edit-2511 fp8 set ~30 GB
  - Wan2.2-I2V fp8 set ~36 GB + LoRAs 1.3 GB
  - LongCat-Avatar Comfy set ~25 GB
  - Qwen3-TTS VoiceDesign + Base 9 GB
  - ACE-Step 1.5 turbo 10 GB
  - SeedVR2-3B 7.3 GB
  - QA models ~6 GB
  - RIFE 0.1 GB
- **With the main backups, about 210 GB:** add LTX-2.5 ~40 GB and InfiniteTalk ~25 GB.
- **One per card at a time (each takes a whole 24 GB card):** Wan2.2-A14B fp8, LongCat-Avatar, Qwen-Image-Edit, LTX-2.5.
- **Fit together on one 24 GB card:**
  - Qwen3-TTS (~8 GB) + ACE-Step turbo (~10-12 GB)
  - SeedVR2-3B (~10-16 GB with tiling) + RIFE (~2 GB) + DINOv2/SigLIP2/RAFT (~6 GB), if SeedVR2 tiles are small
  - Z-Image-Turbo (~16 GB) + DINOv2 scoring
- **Suggested placement (matches the contract):** n6 runs refs → keyframes → voices → talk. n7 runs motion → upscale → interpolation, with music/SFX in idle time.

## Top risks
1. All VRAM and speed numbers are unmeasured on Blackwell (sm_120). fp8/NVFP4 kernels need a recent PyTorch/CUDA, and some repos pin torch 2.6/cu124 (LongCat), which may not support Blackwell.
2. Character consistency without face-ID adapters depends on reference editing plus our own LoRAs. This is unproven for this project.
3. The LTX-2.x licence is conditional (revenue cap, disclosure, update and remote-restriction clauses). It is fine at the current size, but it needs re-checking if revenue grows.
4. Gated licences (FLUX 3 Klein, Stable Audio 3, DINOv3) could not be read without the owner's login.
5. "Licensed training data" claims (ACE-Step, Stable Audio) are vendor statements. No licence protects against a generated face or melody resembling real work: owner review stays in the loop.
6. Several licences carry AI-disclosure duties (LTX, Stability, Perth watermark). Keep the AI-GENERATED label and never strip watermarks.
