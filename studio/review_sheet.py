"""Owner review page for generated keyframes and clips (Mac, no GPU). Stdlib only.

  python -m studio.review_sheet episodes/room-12/e01        # writes episodes/room-12/e01/review/index.html, then: open it

One block per shot: the keyframe variants (images), then the clips (muted looping video, phone-sized) with their
sampler path, seed, time taken and the prompt that drove them. Files are linked, not copied. Judge skin texture,
motion and face consistency on this page, then record picks with studio.core.set_pick / picks.json.
"""
from __future__ import annotations

import argparse
import html
import sys
from pathlib import Path

from studio import core

CSS = ("body{font-family:system-ui,sans-serif;background:#140a14;color:#f4e9f1;margin:16px}h1{font-size:20px}"
       "h2{border-top:1px solid #5a3b57;padding-top:14px;margin-top:28px}.row{display:flex;flex-wrap:wrap;gap:12px}"
       ".card{width:270px;font-size:12px}img,video{width:270px;border-radius:6px;background:#000}"
       ".meta{opacity:.75;margin:4px 0 10px}code{color:#ff8fb8}p{max-width:900px;line-height:1.4}")


def _meta(manifest: dict, shot: str, file: str) -> str:
    for e in manifest.get(shot, []):
        if e.get("file") == file:
            p = e.get("params", {})
            bits = [f"seed {e.get('seed')}", f"{e.get('took_s')}s" if e.get("took_s") is not None else "", p.get("path", ""),
                    f"{p.get('steps')} steps cfg {p.get('cfg')}" if p.get("steps") else ""]
            return " · ".join(b for b in bits if b)
    return ""


def build(episode_dir) -> Path:
    paths = core.episode_paths(episode_dir)
    episode = core.load_episode(episode_dir)
    kf_dir, mo_dir = paths.work("keyframes"), paths.work("motion")
    kf_man, mo_man = core.read_manifest(episode_dir, "keyframes"), core.read_manifest(episode_dir, "motion")
    out = paths.episode_dir / "review"
    out.mkdir(exist_ok=True)
    rel = lambda p: "../" + str(p.relative_to(paths.episode_dir))      # noqa: E731
    parts = [f"<!doctype html><meta charset=utf-8><meta name=viewport content='width=device-width,initial-scale=1'>"
             f"<title>Review {html.escape(paths.series_id)} ep {episode['episode']}</title><style>{CSS}</style>",
             f"<h1>{html.escape(episode['title'])} — keyframes and clips (not approved until you pick)</h1>"]
    shown = 0
    for s in episode["shots"]:
        kfs = sorted(kf_dir.glob(f"{s['id']}_v*.png")) if kf_dir.exists() else []
        clips = sorted(mo_dir.glob(f"{s['id']}_*.mp4")) if mo_dir.exists() else []
        if not kfs and not clips:
            continue
        shown += 1
        parts.append(f"<h2>{s['id']} · {s['kind']} · {s['beat']} · {s['duration']}s</h2><p>{html.escape(s['action'])}</p>"
                     f"<p><b>Motion prompt:</b> <code>{html.escape(s['motion_prompt'])}</code></p><div class=row>")
        for f in kfs:
            parts.append(f"<div class=card><img src='{rel(f)}' loading=lazy><div class=meta>{f.name} · "
                         f"{html.escape(_meta(kf_man, s['id'], f.name))}</div></div>")
        for f in clips:
            parts.append(f"<div class=card><video src='{rel(f)}' controls loop muted playsinline preload=metadata></video>"
                         f"<div class=meta>{f.name} · {html.escape(_meta(mo_man, s['id'], f.name))}</div></div>")
        parts.append("</div>")
    if not shown:
        parts.append("<p>No keyframes or clips yet.</p>")
    (out / "index.html").write_text("\n".join(parts), encoding="utf-8")
    return out / "index.html"


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(prog="python -m studio.review_sheet", description=__doc__.splitlines()[0])
    ap.add_argument("episode")
    a = ap.parse_args(argv)
    try:
        print(build(a.episode))
    except core.StudioError as e:
        print(f"error: {e}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
