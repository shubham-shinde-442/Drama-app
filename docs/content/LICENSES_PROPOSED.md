# Proposed addition to LICENSES.md (licence verifier, 2026-12-06)

Do not merge without the manager/owner. Same conventions as LICENSES.md:
- "Read" means I read the licence file or the card's licence section on 2026-12-06.
- "Tag" means HF metadata only, which is not a verification.
- Revisions are the HF commit shas in `studio/models.json`.
- This is not legal advice.

## Studio models: commercial-use check, 2026-12-06

| Model (stage) | Licence | Commercial use | Evidence | Conditions / open points |
|---|---|---|---|---|
| Z-Image-Turbo (refs) | Apache-2.0 | Yes | Read GitHub Tongyi-MAI/Z-Image LICENSE; HF tag | none |
| Qwen-Image-2512 / Qwen-Image-Edit-2511 (refs, keyframes) | Apache-2.0 | Yes | Read GitHub QwenLM/Qwen-Image LICENSE; 2511 card: "Qwen-Image is licensed under Apache 2.0." | Not Qwen-Image-2.1 (research only) |
| FLUX.2 [klein] 4B (backup) | Apache-2.0 | Yes | Read HF LICENSE.md; card: "Open weights available for commercial use under the Apache 2.0 license" | klein 9B / dev are non-commercial |
| Ming-Image-0.2-Design (try) | MIT | Yes | Read HF LICENSE | 80 GB validated; fit unproven |
| Wan2.2-I2V-A14B, S2V-14B, Wan2.1-FLF2V (motion, talk) | Apache-2.0 | Yes | Read GitHub Wan2.2 LICENSE.txt; card: "We claim no rights over the your generated contents" | Card lists content restrictions outside the licence |
| lightx2v Wan2.2 4-step LoRAs (motion) | Apache-2.0 (tag) | Unverified | Tag/badge only, no LICENSE file in repo | Read before publishing |
| LTX-2.5 (motion backup, video-to-audio) | LTX-2.x Community License (amended 2026-11-11) | Yes, conditional | Read GitHub Lightricks/LTX-2 LICENSE-2_x, s2.1 and s6 | Paid licence at annual revenue >= $10,000,000 (incl. affiliates). Keep all watermark/provenance/disclosure features. Comply with EU AI Act + California AI Transparency Act. Reasonable efforts to use the latest version. Licence revocable if disclosures are removed. |
| Kandinsky 6.0 (video, VSR 2.0) | MIT | Yes | Read GitHub kandinskylab/kandinsky-6 LICENSE; HF tag MIT | Pro repo gated (auto) |
| LongCat-Video, LongCat-Video-Avatar 1.6 (talk) | MIT | Yes | Read LICENSE; card: "The model weights are released under the MIT License." | No trademark/patent grant |
| InfiniteTalk (talk backup) | Apache-2.0 | Yes | Read GitHub LICENSE.txt + card | wav2vec2 audio encoder licence not read |
| HuMo (talk backup) | Apache-2.0 | Yes | Read HF LICENSE | none |
| MuseTalk (lip-fix) | MIT | Yes | Read LICENSE.txt; card: "available for any purpose, even commercially" | whisper/dwpose/S3FD dependencies not read |
| Qwen3-TTS 1.7B VoiceDesign + Base (voices) | Apache-2.0 | Yes | Read GitHub QwenLM/Qwen3-TTS LICENSE | Base clones only our own approved designed voices |
| ZONOS3-Mini (voices backup) | Apache-2.0 weights, MIT code | Yes | Card: weights "under Apache 2.0"; read GitHub Zonos3 LICENSE (MIT) | Codec/teacher components not read |
| Chatterbox (voices backup) | MIT | Yes | Read GitHub LICENSE | Perth watermark on by default: keep |
| Dramabox (voices backup) | LTX-2 Community + Gemma Terms | Partly verified | Read LICENSE (free under $10M revenue) | Gemma 3 Terms of Use not read |
| IndexTTS-2.5 | bilibili Model Use License | Yes, with caps | Read LICENSE | Separate licence above 100M MAU or RMB 1B revenue. Not to improve other AI models. |
| ACE-Step 1.5 (music) | MIT | Yes | Read GitHub ace-step/ACE-Step-1.5 LICENSE; card: "use the generated music for commercial purposes" | Training-data claim is the vendor's |
| SeedVR2 3B/7B (upscale) | Apache-2.0 | Yes | Read GitHub ByteDance-Seed/SeedVR LICENSE; card | none |
| FlashVSR v1.1 (upscale backup) | Apache-2.0 | Yes | Read GitHub LICENSE | none |
| Practical-RIFE 4.25 (interpolation) | MIT | Yes (repo) | Read LICENSE | Weights linked from README; no separate weight licence |
| FILM (interpolation backup) | Apache-2.0 | Yes | Read LICENSE | none |
| DINOv2 (qa) | Apache-2.0 | Yes | Read GitHub facebookresearch/dinov2 LICENSE | Replaces InsightFace for identity scores |
| RAFT (qa) | BSD-3-Clause | Yes | Read LICENSE | none |
| SigLIP2, audiobox-aesthetics, SyncNet weights, maya1, OmniGen2, HiDream-O1, LatentSync 1.6 | Apache / CC-BY / MIT / OpenRAIL++ by tag | Unverified | Tag or card line only | Read before publishing |
| Stable Audio 3 small-music / small-sfx | Stability AI Community License | Unverified (gated) | Read the public community licence page only (free under USD 1M revenue, registration, "Powered by Stability AI") | Owner must accept the gate and read LICENSE.md + LICENSE_GEMMA.md |
| FLUX 3 Image Klein | FLUX Kommunity License | Unverified (gated) | Model page only: commercial output for "Qualifying Users with less than US$5M" | Owner must read LICENSE.md |

## Rejected for commercial use (read unless noted)
| Model | Reason |
|---|---|
| Qwen-Image-2.1 (+Turbo, PE) | Qwen Research License: "FOR NON-COMMERCIAL PURPOSES ONLY" |
| FLUX.2 dev, FLUX.2 klein 9B | FLUX Non-Commercial License (tag; gated) |
| MiniMax H3, H3-Image, Pika-H3-Flex, hyperflow-h3-flash | Excluded Territories: EU, UK, Republic of Korea, USA. Outputs may not be displayed outside the territory. Extra conditions: revenue cap $20M and "MiniMax H3" shown in the UI. |
| Tencent Hunyuan (HunyuanVideo 1.5, HunyuanImage 3, HunyuanVideo-Foley, HunyuanVideo-Avatar) | "DOES NOT APPLY IN THE EUROPEAN UNION, UNITED KINGDOM AND SOUTH KOREA"; outputs bound to the territory. Avatar repo itself not fetched. |
| InfiniteYou | CC-BY-NC-4.0, "for academic research purposes only" |
| InstantID, PuLID, IP-Adapter FaceID | Need InsightFace antelopev2/ArcFace weights (non-commercial) |
| MMAudio | "checkpoints are licensed under CC BY-NC 4.0" |
| ThinkSound | GitHub README: "Commercial use is NOT permitted" (conflicts with HF Apache tag; stricter text wins) |
| PrismAudio | Card: "Commercial use is not permitted without explicit authorization" |
| YuE2-3B | CC BY-NC 4.0 |
| Higgs TTS 3 | Research/non-commercial. The Creator Use Grant (credit required) excludes embedding in products: ask the owner. |
| VibeVoice | Card: "limited to research purpose use" |
| GIMM-VFI, DOVER, Q-Align | S-Lab License 1.0 (non-commercial). DOVER/Q-Align HF tags say MIT; the LICENSE files win. |

## Notes for the owner
- AI-disclosure duties now appear in licence text (LTX-2.x s6), not only platform rules. Keep the AI-GENERATED label and every watermark (Perth audio watermark, LTX latent disclosures).
- Revenue thresholds to watch: Stability $1M (if adopted), FLUX 3 Klein $5M (if adopted), LTX-2.x $10M, MiniMax $20M (rejected anyway).
- Save a copy of each licence at the revision used (shas in `studio/models.json`) when a model is first used for published output.
