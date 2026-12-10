"""Shared loop for the ComfyUI-backed stages: queue each job, wait, download, write the manifest. No ML imports."""
from __future__ import annotations

import os
import sys
import time

from studio import core


def execute(episode_dir, stage: str, jobs: list, *, model: str, uploads=None, timeout: float = 1800) -> dict:
    """Run the jobs that are not marked skip. `uploads(job)` returns {'@Title.input': local file path} for files that
    must be uploaded to ComfyUI's input folder first. A failing job is recorded and the next one still runs."""
    todo = [j for j in jobs if not j.skip]
    done, failed = [], []
    if todo:
        client = core.ComfyClient(core.comfy_url())
        ep = core.episode_paths(episode_dir)
        for j in todo:
            t0 = time.monotonic()
            try:
                values = dict(j.params["substitute"])
                for key, path in (uploads(j) if uploads else {}).items():
                    if not os.path.isfile(path):
                        raise core.StudioError(f"input file {path} does not exist: run the earlier stage first")
                    values[key] = client.upload_image(path)
                wf = core.substitute(core.load_workflow(j.workflow), values)
                pid = core.job_prompt_id(ep.series_id, stage, j.shot, j.outputs[0], j.seed)
                client.run(wf, ep.work(stage), prompt_id=pid, names=j.outputs, timeout=timeout)
            except (core.StudioError, TimeoutError) as e:
                failed.append({"file": j.outputs[0], "error": str(e)})
                print(f"FAILED {j.outputs[0]}: {e}", file=sys.stderr, flush=True)
                continue
            took = time.monotonic() - t0
            core.add_manifest_entry(episode_dir, stage, j.shot or "-", core.manifest_entry(
                j.outputs[0], model, j.seed, {k: v for k, v in j.params.items() if k != "substitute"}, took_s=took, host=j.host,
                **{k: v for k, v in j.inputs.items() if k in ("refs", "keyframe", "clip", "auto_picked")}))
            done.append(j.outputs[0])
            print(f"{stage} {j.outputs[0]} done in {took:.0f}s", flush=True)
    return {"done": done, "failed": failed, "skipped": [j.outputs[0] for j in jobs if j.skip]}
