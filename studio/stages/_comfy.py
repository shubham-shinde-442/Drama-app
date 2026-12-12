"""Shared loop for the ComfyUI-backed stages: queue each job, wait, download, write the manifest. No ML imports."""
from __future__ import annotations

import hashlib
import json
import os
import sys
import time
from pathlib import Path

from studio import core

INPUT_KEYS = ("refs", "keyframe", "clip", "audio")           # job.inputs entries that are files whose CONTENT feeds the job


def _sha(path) -> str:
    h = hashlib.sha256()
    try:
        with open(path, "rb") as f:
            for chunk in iter(lambda: f.read(1 << 20), b""):
                h.update(chunk)
    except OSError:
        return "missing"
    return h.hexdigest()


def fingerprint(job) -> str:
    """Hash of everything that decides a job's output: model, seed, workflow file, all substituted values, and the
    CONTENT of input files (reference portraits, keyframe, clip). A changed input changes the fingerprint."""
    h = hashlib.sha256()
    wf = core.WORKFLOWS_DIR / f"{job.workflow}.json" if job.workflow else None
    h.update(json.dumps({"model": job.model, "seed": job.seed, "workflow": job.workflow, "params": job.params,
                         "workflow_sha": _sha(wf) if wf else None}, sort_keys=True, default=str).encode())
    for key in INPUT_KEYS:
        val = job.inputs.get(key)
        for path in ([val] if isinstance(val, str) else val or []):
            h.update(f"|{key}:{_sha(path)}".encode())
    return h.hexdigest()[:16]


def mark_fresh(episode_dir, stage: str, job, *, force: bool = False) -> core.GPUJob:
    """Set job.skip: True only if the output exists AND its manifest entry was made from the same fingerprint, so an
    edited prompt or a replaced input is regenerated instead of silently reusing a stale file."""
    f = core.episode_paths(episode_dir).work(stage) / job.outputs[0]
    entry = next((e for e in core.read_manifest(episode_dir, stage).get(job.shot or "-", []) if e.get("file") == job.outputs[0]), None)
    job.skip = (not force) and f.is_file() and f.stat().st_size > 0 and bool(entry) and entry.get("fingerprint") == fingerprint(job)
    if not job.skip and f.is_file() and not force:
        job.note = (job.note + " " if job.note else "") + "output exists but its inputs changed: regenerating"
    return job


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
                fingerprint=fingerprint(j), **{k: v for k, v in j.inputs.items() if k in ("refs", "keyframe", "clip", "auto_picked")}))
            done.append(j.outputs[0])
            print(f"{stage} {j.outputs[0]} done in {took:.0f}s", flush=True)
    return {"done": done, "failed": failed, "skipped": [j.outputs[0] for j in jobs if j.skip]}
