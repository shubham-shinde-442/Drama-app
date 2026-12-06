"""Run studio stages for one episode.

    python -m studio.run --episode episodes/room-12/ep01 --stages keyframes,voices --host n6 [--dry-run]
    python -m studio.run --episode ... --stages all --dry-run

Stage modules are imported lazily; a stage whose module does not exist yet is reported as
"stage not built" and skipped. Exit codes: 0 ok, 1 a stage failed, 2 bad arguments/inputs.
"""
from __future__ import annotations

import argparse
import importlib
import inspect
import json
import os
import sys
import time
import traceback

from studio import core


def _load_stage(stage: str):
    mod_name = core.STAGE_MODULES[stage]
    try:
        return importlib.import_module(mod_name), None
    except ModuleNotFoundError as e:
        # Only "this module itself is missing" means not built; a missing dependency is a real error.
        if e.name and (mod_name == e.name or mod_name.startswith(e.name + ".")):
            return None, "stage not built"
        raise


def parse_stages(value: str) -> list[str]:
    if value.strip() == "all":
        return list(core.STAGES)
    stages = [s.strip() for s in value.split(",") if s.strip()]
    bad = [s for s in stages if s not in core.STAGES]
    if bad:
        raise core.StudioError(f"unknown stage(s): {', '.join(bad)} (known: {', '.join(core.STAGES)}, or 'all')")
    return sorted(stages, key=core.STAGES.index)  # always run in contract order


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(prog="python -m studio.run", description=__doc__.split("\n\n")[0])
    ap.add_argument("--episode", required=True, help="episodes/<series>/<ep> folder")
    ap.add_argument("--stages", required=True, help="comma list in any order, or 'all'")
    ap.add_argument("--host", choices=core.HOSTS, default="local",
                    help="where GPU work runs: n6/n7 = via SSH tunnel from the Mac, local = this machine")
    ap.add_argument("--shots", default=None, help="e.g. s01,s02 (default: all shots)")
    ap.add_argument("--variants", type=int, default=None, help="passed to stages that accept it")
    ap.add_argument("--force", action="store_true", help="redo outputs that already exist")
    ap.add_argument("--dry-run", action="store_true", help="validate + list jobs; no GPU, no model import")
    ap.add_argument("--json", action="store_true", help="print the summary as JSON")
    a = ap.parse_args(argv)

    os.environ["STUDIO_HOST"] = a.host
    try:
        stages = parse_stages(a.stages)
        episode = core.load_episode(a.episode)
        shots = core.parse_shots_arg(a.shots)
        core.select_shots(episode, shots)  # fail early on unknown shot ids
    except core.StudioError as e:
        print(f"error: {e}", file=sys.stderr)
        return 2
    for w in episode.get("_warnings", []):
        print(f"warning: {w}", file=sys.stderr)

    summary, rc = [], 0
    for stage in stages:
        row = {"stage": stage, "status": None}
        try:
            mod, why = _load_stage(stage)
        except Exception as e:  # import error inside a built stage
            row.update(status="failed", error=f"import failed: {e!r}")
            summary.append(row)
            rc = 1
            break
        if mod is None:
            row["status"] = why
            summary.append(row)
            print(f"{stage}: {why}", file=sys.stderr)
            continue
        if not hasattr(mod, "run"):
            row.update(status="failed", error="module has no run(episode_dir, shots, *, dry_run)")
            summary.append(row)
            rc = 1
            break
        kwargs = {"dry_run": a.dry_run}
        params = inspect.signature(mod.run).parameters
        if "force" in params:
            kwargs["force"] = a.force
        if a.variants is not None and "variants" in params:
            kwargs["variants"] = a.variants
        t0 = time.monotonic()
        try:
            result = mod.run(core.episode_paths(a.episode).episode_dir, shots, **kwargs) or {}
        except Exception as e:
            row.update(status="failed", error=f"{type(e).__name__}: {e}")
            traceback.print_exc()
            summary.append(row)
            rc = 1
            break  # later stages depend on this one
        row.update(status="dry-run" if a.dry_run else "done", took_s=round(time.monotonic() - t0, 1),
                   result=result)
        for job in result.get("jobs", []) if a.dry_run else []:
            try:
                desc = core.GPUJob(**job).describe() if isinstance(job, dict) else job.describe()
            except (TypeError, AttributeError, core.StudioError):
                desc = json.dumps(job, default=str)
            print("  " + desc)
        summary.append(row)

    if a.json:
        print(json.dumps(summary, indent=2, default=str))
    else:
        for row in summary:
            print(f"{row['stage']:<10} {row['status']}" + (f"  {row.get('error')}" if row.get("error") else ""))
    return rc


if __name__ == "__main__":
    sys.exit(main())
