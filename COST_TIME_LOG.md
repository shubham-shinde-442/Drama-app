# Cost and time log (zero-budget; money spent: $0)
Updated 2026-11-15. Times are measured unless marked "estimate". GPU = shared RTX PRO 4000 Blackwell, 24 GB.

| Item | Time | Cost | Notes |
|---|---|---|---|
| Still, FLUX.1-schnell 4-bit, 768x1344 | about 7 s each | $0 | measured, 27 stills in about 3.5 min |
| Clip, Wan 2.2 5B, 576x1024, 73 frames | about 3.5 min each | $0 | measured |
| Clip, Wan 2.2 5B, 704x1280, 73 frames | about 5.7 min each (sampling 4.5 min) | $0 | measured, needs VAE tiling + expandable_segments |
| Model downloads (one-off, per fresh session) | 5 min to over 1 hour | $0 | FLUX ~34 GB, Wan ~33 GB; network-dependent |
| Episode 1 build on the Mac (27 shots, voices cached, sound design) | about 71 s | $0 | measured |
| Voices (Kokoro, CPU) | about 1-2 s per line | $0 | measured |
| New stills FLUX.2 klein 4B / Z-Image Turbo | not yet run | $0 | estimate: a few minutes per model |
| Best-of-N clips (planned) | N x 5.7 min per key shot | $0 | estimate |
| Human time (owner) | each GPU session 2-4 h hands-on | n/a | mostly waiting on downloads and SSH drops |
Per-episode GPU time with the mixed method (about 20 stills, 4-7 clips): roughly 30-60 min (estimate). All-clip episodes: about 2.5-3 h.
| Demo rebuild on the Mac from v3 clips (9 shots, voices cached, sound, grade) | about 20 s | $0 | measured 2026-11-26 |
| Clip motion measurement, 20 clips (`scripts/clip_motion.py`) | a few seconds | $0 | measured |
| v3 all-clip run, 704x1280 | not logged | $0 | done 2026-11-14/16; at about 5.7 min per clip the estimate is about 55 min |
