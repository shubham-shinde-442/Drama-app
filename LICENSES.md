# LICENSES.md
Checked 2026-11-13. "Read" = I read the licence/metadata itself. "Memory" = from my own knowledge, **not verified**. This is not legal advice.

## Models
| Component | Licence | Commercial use | Evidence | Open points |
|---|---|---|---|---|
| FLUX.1-schnell (stills) | Apache-2.0 | Yes. HF card: usable for "personal, scientific, and commercial purposes" | Read: HF card header + GitHub `model_licenses/LICENSE-FLUX1-schnell` (plain Apache-2.0) | HF page is gated; the click-through terms you accepted were not readable by me. Card has an "Out-of-Scope Use" policy (illegal use, harm to minors, harmful misinformation, harassment, non-consensual nudity, etc.). No output-ownership statement. |
| Wan 2.2 TI2V-5B (clips) | Apache-2.0 | Yes (nothing in the licence excludes it) | Read: GitHub `LICENSE.txt` (unmodified Apache-2.0) and README | README says authors "claim no rights" over generated content and you are accountable for your use; README lists content limits (illegal, harmful, misinformation, targeting vulnerable people) that are not in LICENSE.txt. I did not read the weights' own pages on Hugging Face/ModelScope. |
| Wan 2.2 I2V-A14B (chosen motion model, 2026-12-08) | Apache-2.0 | Yes. No territory, revenue or output-watermark terms | Read 2026-12-08: the owner pasted the full licence text, unmodified Apache License 2.0 (source repo/page not stated). Rest of the row is as for TI2V-5B | Same open points as TI2V-5B: README content limits and "no rights over outputs" are outside the licence text; weights' HF/ModelScope pages not read. Redistribution of weights needs a copy of the licence and change notices (§4); only making videos does not. Other parts of the chain have their own licences: umT5 text encoder, VAE, lightx2v 4-step LoRA (unverified), Slow-Mo-Fix LoRAs, SeedVR2, RIFE. Chosen over LTX 2.5 (provenance/watermark and revenue terms) and MiniMax H3 (territory limits). |
| Z-Image-Turbo, ComfyUI repack `Comfy-Org/z_image_turbo` (keyframes, 2026-12-10) | Apache-2.0 (HF card metadata on both the Tongyi and the Comfy-Org repos) | Yes per metadata | Read: HF API metadata for both repos; not the licence text | The Qwen3-4B text encoder (`qwen_3_4b.safetensors`) and the `ae.safetensors` VAE are bundled in that repo under its apache-2.0 tag; their upstream licences are NOT verified. |
| Wan 2.2 I2V-A14B fp8 repack `Comfy-Org/Wan_2.2_ComfyUI_Repackaged`, umt5-xxl fp8 text encoder, Wan 2.1 VAE, lightx2v 4-step LoRAs (motion test, 2026-12-10) | Apache-2.0 (HF card metadata; the ComfyUI docs say the Wan 2.2 series supports commercial use) | Yes per metadata | Read: model card metadata and ComfyUI docs page | The Comfy-Org 4-step LoRA files look like re-uploads of lightx2v/Wan2.2-Distill-Loras (Apache-2.0 tag) but this was not confirmed by checksum; licence text of Wan-AI/Wan2.2-I2V-A14B not opened. |
| Qwen-Image-Edit-2511 fp8 repack `Comfy-Org/Qwen-Image-Edit`, Qwen2.5-VL-7B fp8 text encoder + VAE from `Comfy-Org/Qwen-Image`, `lightx2v/Qwen-Image-Edit-2511-Lightning` 4-step LoRA (identity keyframes, 2026-12-10) | Apache-2.0 on all repos (HF tags); base `Qwen/Qwen-Image-Edit-2511` Apache-2.0 | Yes per tags | Read: HF API metadata only | Do NOT take the same text encoder from the Hunyuan-Video-1.5 repo (licence tag "other"). Upstream licences of the bundled Qwen2.5-VL encoder and VAE not opened. |
| SeedVR2 3B fp8 + VAE, `Comfy-Org/SeedVR2` (upscale, 2026-12-10) | Apache-2.0 (HF tag and ComfyUI docs); `ByteDance-Seed/SeedVR2-3B` Apache-2.0 | Yes per tags | Read: HF API metadata and docs page | Licence text not opened. |
| Kokoro-82M weights (voices) | Apache-2.0 | Yes ("deployed anywhere") | Read: HF card + GitHub | Card lists CC BY attributions for part of the training data (Koniwa tnc CC BY 3.0, SIWIS CC BY 4.0); whether credit is required for generated speech is unclear. |

## Software we run
| Component | Licence | Evidence | Note |
|---|---|---|---|
| kokoro, misaki | Apache-2.0 | Read (installed package metadata) | |
| **phonemizer-fork** (pulled in by Kokoro) | **GPL-3.0-or-later** | Read (installed package metadata) | Correction to my earlier note: espeak-ng is not only a separate program; a GPL Python library is imported by the TTS code. |
| espeakng-loader / espeak-ng | espeak-ng is GPL-3.0 (memory); loader's own licence field is blank | Not read | See GPL note below. |
| torch | Apache-2.0 / BSD-style mix | Read (metadata, truncated) | |
| transformers, huggingface-hub | Apache-2.0 | Read | |
| Pillow | MIT-CMU | Read | |
| numpy | BSD-3-Clause and others | Read | |
| soundfile | BSD-3-Clause | Read | |
| diffusers, accelerate, sentencepiece, ftfy | Apache-2.0 | Memory | Not installed on the Mac, so not checked. |
| bitsandbytes | MIT | Memory | Not installed on the Mac, so not checked. |
| FFmpeg (Homebrew build) | **GPL-3.0** build (`--enable-gpl --enable-version3`, libx264, libx265) | Read (build flags) | Running it is fine. Do not redistribute the binary or ship it inside the app without complying with the GPL. |
| Liberation Sans Bold (captions, `assets/fonts/`) | SIL Open Font License 1.1 | Read (licence file shipped with the font; copy kept in `assets/fonts/LICENSE_LIBERATION_OFL.txt`) | Replaced Arial on 2026-11-13. OFL allows use and embedding in videos; the font may not be sold by itself. |

## What the GPL pieces mean here (general, not legal advice)
- Using GPL tools to create files (audio, video) does not normally make the files GPL.
- The risk is distribution: if you ship the TTS pipeline, FFmpeg, or code that bundles them (for example inside an app or a downloadable tool), GPL obligations apply. Your plan has the app only playing MP4s, so keep the generation pipeline private and on your own machines.

## Beyond software licences (things the licences don't answer)
- **Copyright in the videos:** in some places (the US is the usual example), purely AI-generated material may not be protected by copyright, so others could copy it. Human work (script, editing, selection) strengthens your position. Unverified for your country; ask a lawyer before relying on it.
- **Likeness:** a generated face can resemble a real person, and no tool here can check that. Review faces yourself; keep characters clearly fictional.
- **Platform rules:** TikTok, YouTube, Instagram and app stores have rules about labelling realistic AI content and about monetising it. I haven't checked the current text. The "AI-GENERATED" label stays in.
- **Music and sound effects:** anything you add needs its own licence that allows commercial use.
- **Scripts:** if a language model writes them, its licence or terms apply (a local open model, or an API's terms).
- **Payments and hosting:** each provider has its own terms and fees.

## Before removing the TEST ONLY label (`--publishable`)
1. ~~Replace Arial with an OFL font.~~ Done (Liberation Sans Bold, OFL).
2. Read the FLUX terms you accepted on Hugging Face yourself, and save a copy. Also read the Wan weights' licence page.
3. Keep the TTS and FFmpeg pipeline private (no redistribution).
4. Check your target platforms' current AI-content rules.
5. Look at every face for lookalikes, and keep a record of prompts, seeds and licence versions.
6. Keep the "AI-GENERATED" label even after TEST ONLY is removed.

## Native app dependencies (native/, added 2026-11-14)
Read = licence field read from `native/node_modules/<pkg>/package.json` after install (not the full licence text). Versions as installed by `npx expo install` for Expo SDK 58. All free, no account needed.

| Package | Version | Licence | Evidence | Role |
|---|---|---|---|---|
| expo | 58.0.25 | MIT | Read package.json | SDK runtime |
| expo-router | 58.0.31 | MIT | Read | entry/navigation (single route) |
| expo-asset | 58.0.21 | MIT | Read | load .vtt captions from bundled assets |
| expo-constants, expo-linking, expo-splash-screen, expo-status-bar, expo-system-ui | 58.0.16 / .17 / .14 / .5 / .7 | MIT | Read | template/router requirements |
| expo-video | 58.0.14 | MIT | Read | video player |
| @react-native-async-storage/async-storage | 2.2.0 | MIT | Read | local progress/entitlement storage |
| react | 19.3.0 | MIT | Read | UI |
| react-native | 0.88.1 | MIT | Read | UI runtime |
| react-native-gesture-handler, react-native-reanimated, react-native-safe-area-context, react-native-screens, react-native-worklets | 3.3.0 / 4.7.1 / 5.11.1 / 4.30.1 / 0.13.0 | MIT | Read | expo-router peer dependencies |
| jest, jest-expo, @types/jest, @types/react (dev) | 30.5.2 / 58.0.14 / 30.0.0 / 19.3.0 | MIT | Read | tests, types |
| typescript (dev) | 6.0.3 | Apache-2.0 | Read | type checking |

Transitive scan (licence fields of all packages in node_modules, 1,000+): almost all MIT/ISC/BSD/Apache/0BSD. Items to be aware of (all build-time tooling, none is a direct dependency, none edited by us): `lightningcss` MPL-2.0 (file-level copyleft; unmodified use is fine, review before shipping), `caniuse-lite` CC-BY-4.0 (browser data), `node-forge` (BSD-3-Clause OR GPL-2.0, BSD chosen), `argparse` Python-2.0. No non-permissive direct dependency. Not a legal review.

## Native UI additions (2026-11-14, read from node_modules/<pkg>/package.json)
| Package | Version | Licence | Use |
|---|---|---|---|
| expo-blur | 58.0.6 | MIT | glass blur surfaces |
| expo-linear-gradient | 58.0.4 | MIT | glass highlights/gradients |
| expo-haptics | 58.0.8 | MIT | tactile feedback |
| react-native-svg | 15.16.0 | MIT | logo and icons |
| @react-native/jest-preset (dev) | 0.88.1 | MIT | peer of jest-expo, re-added explicitly |
Note: `npx expo install` failed with an npm ERESOLVE peer conflict (react-dom 19.3.1 vs react 19.3.0); installed with `--legacy-peer-deps`. Re-run with the same flag.

## Native app media and project files (added 2026-11-15, from review NX-8/NX-9)
| Item | Licence / status | Note |
|---|---|---|
| native/assets/media/ep1-3.mp4, .vtt, posters | Owner-generated AI test media (FLUX.1-schnell, Wan 2.2 5B, Kokoro-82M: see the Models section above; commercial-use terms NOT fully read) | Test only; keeps the burned-in 'AI-GENERATED - TEST ONLY' label |
| native/LICENSE | Expo template MIT text naming 650 Industries | Placeholder from create-expo-app; replace with the project's own licence decision before any release (owner decision) |
| Bundle id com.example.room12.dev | Placeholder | Replace when the owner chooses a real identifier |

## Sound design (added 2026-11-15)
Rain, room tone, low drone, phone buzz/ring/beep, click and static are synthesized by FFmpeg filters inside `pipeline/build.py` (no third-party samples, no downloads), so no external audio licence applies. Any music bed from an outside source would need its own licence recorded here first.

## Hugging Face check of candidate models, 2026-11-17 (HF API tags + licence texts where noted)
"Tag" = the licence tag on the HF model page; "read" = I read the licence file itself. Tags are NOT a legal review; weights pages of TTS models still unread. VRAM fit and Blackwell support NOT checked.
| Model | Created / last modified | Licence | Commercial use |
|---|---|---|---|
| Wan2.2 (TI2V-5B, I2V-A14B, S2V-14B, Animate) | 2025-07..2025-08 (Animate-2: 2026-07/08) | Apache-2.0 (tag) | Yes per tag; newest open Wan in the Wan-AI org is Wan2.2 Animate-2 / Wan-Dancer (2026-07/08), no Wan 2.5+ open weights found |
| LTX-2.5 (also 2.3, 2.0) | 2026-07-23 / 2026-10-11 | LTX-2.x Community License (read s2.1) | Free for entities with annual revenue < $10M; paid licence at >= $10M; restrictions in Attachment A (not fully read). Does audio+video (audio-to-video) |
| MiniMax-H3 (video) and H3-Image | 2026-07/08, 2026-11 | MiniMax Community License (read) | NOT usable in the EU, UK, South Korea, USA ("Excluded Territories") |
| Qwen-Image-2.1 | 2026-09-14 | Qwen RESEARCH License (read) | NO: non-commercial only |
| Qwen-Image-2512 | 2025-12-30 | Apache-2.0 (tag) | Yes per tag (older than 2.1) |
| Z-Image-Turbo | 2025-11-25 / 2026-01-30 | Apache-2.0 (tag) | Yes per tag |
| FLUX.2 klein 4B | 2026-01-14 | Apache-2.0 (tag); dev/9B need a BFL licence | Yes for 4B per tag |
| HunyuanVideo-1.5 | 2025-11-18 | "other" (not read) | Unknown |
| Chatterbox | 2025-04 / 2026-06-10 | MIT (tag) | Yes per tag; README says retired (earlier note) |
| Fun-CosyVoice3-0.5B-2512 | 2025-12-11 | Apache-2.0 (tag) | Weights page not read |
| Dia-1.6B-0626 | 2025-06 | Apache-2.0 (tag) | README wording "research" (earlier note) |
| ZONOS3-Mini (Zyphra) | 2026-11-09 / 2026-11-14 | Apache-2.0 (tag; README read: "Model weights are released under Apache 2.0") | Yes per README. GitHub repo LICENSE, codec/teacher (Wav2Vec2-BERT) and default-voice terms NOT read. 800M params (100M active), 27 built-in voices, runs on NVIDIA, Apple Silicon (MLX) and CPU |
| Kokoro-82M | 2024-12 | Apache-2.0 (tag) | see earlier row |
| MuseTalk | modified 2026-09-22 | MIT (tag) | Yes per tag |
| LatentSync-1.6 | 2025-06-11 | OpenRAIL++ (tag) | Not read |
| InfiniteTalk | 2025-08-18 | Apache-2.0 (tag) | Yes per tag |

## App fonts (added 2026-12-05; details and hashes in `docs/app/research/FONTS.md`)
Read = sha256 of each bundled file matched the file downloaded from the official repo at the pinned commit; the same commits are named in `google/fonts` METADATA.pb. Not legal advice.

| Font | Files | Licence | Source (repo @ commit) | Evidence |
|---|---|---|---|---|
| Outfit (headings 600/700/800) | `app/fonts/Outfit-Variable.woff2`; `native/assets/fonts/Outfit-SemiBold/Bold/ExtraBold.ttf` | SIL OFL 1.1, no Reserved Font Name | github.com/Outfitio/Outfit-Fonts @ 902773808eb3 | Read: OFL.txt identical to upstream and google/fonts; sha256 match |
| DM Sans (body 400/500/600/700) | `app/fonts/DMSans-Variable.woff2`; `native/assets/fonts/DMSans-Regular/Medium/SemiBold/Bold.ttf` | SIL OFL 1.1, no Reserved Font Name | github.com/googlefonts/dm-fonts @ d0520ba03bd7 | Read: OFL.txt identical to upstream and google/fonts; sha256 match |

The licence texts ship next to the fonts (`OFL-Outfit.txt`, `OFL-DMSans.txt` in both folders). OFL allows bundling in an app; the fonts may not be sold by themselves. Self-hosted: no Google Fonts requests at runtime.
