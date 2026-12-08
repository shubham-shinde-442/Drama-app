"""Approval gates and take locks (docs/SERIES_PIPELINE_PLAN.md, section 3). Stdlib only.

  approvals.jsonl  append-only, one JSON object per line: who approved which gate, and the
                   sha256 of the files the approval covers.
  locks.json       {"<stage>": {"<shot>": {"file", "sha256", "date", "reason"}}}: the approved take.
                   A locked file is never overwritten; unlocking is logged in approvals.jsonl.

Claude cannot judge video, so approvals are always recorded on the owner's say-so (`reviewer`).
"""
from __future__ import annotations

import hashlib
import json
import os
import stat
from datetime import date
from pathlib import Path

from studio import core
from studio.core import StudioError

GATES = ("idea", "spine", "script", "animatic", "refs", "keyframes", "clips", "talk",
         "upscale", "final", "compliance", "release")


def sha256_file(path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def _log_path(episode_dir) -> Path:
    return core.episode_paths(episode_dir).episode_dir / "approvals.jsonl"


def _locks_path(episode_dir) -> Path:
    return core.episode_paths(episode_dir).episode_dir / "locks.json"


def _check_gate(gate: str) -> None:
    if gate not in GATES:
        raise StudioError(f"unknown gate '{gate}' (known: {', '.join(GATES)})")


def read_log(episode_dir) -> list[dict]:
    p = _log_path(episode_dir)
    if not p.exists():
        return []
    rows = []
    for n, line in enumerate(p.read_text(encoding="utf-8").splitlines(), 1):
        if line.strip():
            try:
                rows.append(json.loads(line))
            except json.JSONDecodeError as e:
                raise StudioError(f"{p}: line {n} is not valid JSON ({e.msg})") from None
    return rows


def _append(episode_dir, row: dict) -> dict:
    p = _log_path(episode_dir)
    p.parent.mkdir(parents=True, exist_ok=True)
    with open(p, "a", encoding="utf-8") as f:
        f.write(json.dumps(row, ensure_ascii=False) + "\n")
        f.flush()
        os.fsync(f.fileno())
    return row


def episode_hash(episode_dir) -> str:
    return sha256_file(core.episode_paths(episode_dir).episode_json)


def approve(episode_dir, gate: str, reviewer: str, *, reasons: list[str] | None = None,
            checklist: dict | None = None, today: str | None = None) -> dict:
    """Record that `reviewer` approved `gate` for the current episode.json. Returns the log row."""
    _check_gate(gate)
    if not reviewer.strip():
        raise StudioError("approve: reviewer must name the person who approved")
    return _append(episode_dir, {
        "event": "approve", "gate": gate, "reviewer": reviewer, "date": today or date.today().isoformat(),
        "episode_sha256": episode_hash(episode_dir), "reasons": reasons or [], "checklist": checklist or {}})


def revoke(episode_dir, gate: str, reviewer: str, reason: str, *, today: str | None = None) -> dict:
    _check_gate(gate)
    return _append(episode_dir, {"event": "revoke", "gate": gate, "reviewer": reviewer, "reason": reason,
                                 "date": today or date.today().isoformat()})


def approval_status(episode_dir, gate: str) -> str:
    """'approved' | 'stale' (episode.json changed since the approval) | 'missing' (never, or revoked)."""
    _check_gate(gate)
    last = None
    for row in read_log(episode_dir):
        if row.get("gate") == gate and row.get("event") in ("approve", "revoke"):
            last = row
    if last is None or last["event"] == "revoke":
        return "missing"
    return "approved" if last["episode_sha256"] == episode_hash(episode_dir) else "stale"


def require_approval(episode_dir, gate: str, *, unlocked: bool = False) -> str:
    """Gate check for a stage that spends GPU time. With unlocked=True the run proceeds but must be
    labelled DRAFT by the caller. Returns 'approved' or 'draft'; raises StudioError otherwise."""
    status = approval_status(episode_dir, gate)
    if status == "approved":
        return "approved"
    if unlocked:
        return "draft"
    why = {"missing": "has not been approved", "stale": "was approved for an older episode.json"}[status]
    raise StudioError(f"gate '{gate}' {why}: the owner must approve it first (or run with --unlocked for a DRAFT)")


# ---------------------------------------------------------------- locks
def read_locks(episode_dir) -> dict:
    return core.read_json(_locks_path(episode_dir), default={})


def lock_take(episode_dir, stage: str, shot: str, filename: str, reason: str, *, reviewer: str,
              today: str | None = None) -> dict:
    """Lock the approved take: record its hash, make the file read-only, log the event."""
    f = core.episode_paths(episode_dir).work(stage) / filename
    if not f.is_file():
        raise StudioError(f"cannot lock {f}: file does not exist")
    locks = read_locks(episode_dir)
    cur = locks.get(stage, {}).get(shot)
    if cur and cur["file"] != filename:
        raise StudioError(f"{stage}/{shot} is already locked to {cur['file']}: unlock it first")
    entry = {"file": filename, "sha256": sha256_file(f), "date": today or date.today().isoformat(), "reason": reason}
    locks.setdefault(stage, {})[shot] = entry
    core.atomic_write_json(_locks_path(episode_dir), locks)
    f.chmod(f.stat().st_mode & ~(stat.S_IWUSR | stat.S_IWGRP | stat.S_IWOTH))
    _append(episode_dir, {"event": "lock", "stage": stage, "shot": shot, "file": filename,
                          "sha256": entry["sha256"], "reviewer": reviewer, "reason": reason, "date": entry["date"]})
    return entry


def unlock_take(episode_dir, stage: str, shot: str, reason: str, *, reviewer: str, today: str | None = None) -> dict:
    """Remove a lock (logged). The file is kept, only made writable again."""
    locks = read_locks(episode_dir)
    cur = locks.get(stage, {}).pop(shot, None)
    if cur is None:
        raise StudioError(f"{stage}/{shot} is not locked")
    if not locks[stage]:
        del locks[stage]
    core.atomic_write_json(_locks_path(episode_dir), locks)
    f = core.episode_paths(episode_dir).work(stage) / cur["file"]
    if f.exists():
        f.chmod(f.stat().st_mode | stat.S_IWUSR)
    _append(episode_dir, {"event": "unlock", "stage": stage, "shot": shot, "file": cur["file"],
                          "reviewer": reviewer, "reason": reason, "date": today or date.today().isoformat()})
    return cur


def is_locked(episode_dir, stage: str, shot: str) -> bool:
    return shot in read_locks(episode_dir).get(stage, {})


def verify_locks(episode_dir) -> list[str]:
    """Problems with locked takes: missing file or changed hash. Empty list = all intact."""
    problems = []
    for stage, rows in read_locks(episode_dir).items():
        for shot, e in rows.items():
            f = core.episode_paths(episode_dir).work(stage) / e["file"]
            if not f.is_file():
                problems.append(f"{stage}/{shot}: locked file {e['file']} is missing")
            elif sha256_file(f) != e["sha256"]:
                problems.append(f"{stage}/{shot}: {e['file']} changed since it was locked")
    return problems


def next_version(episode_dir, stage: str, shot: str) -> str:
    """Next free `<shot>_vK` stem for write-once outputs (never reuses or overwrites a name)."""
    d = core.episode_paths(episode_dir).work(stage)
    taken = {p.name.split(".")[0] for p in d.glob(f"{shot}_v*")} if d.exists() else set()
    k = 1
    while f"{shot}_v{k}" in taken:
        k += 1
    return f"{shot}_v{k}"


def main(argv=None) -> int:
    """CLI: `python -m studio.approvals approve|revoke|status|log <episode> ...` (owner records approvals)."""
    import argparse
    import sys
    ap = argparse.ArgumentParser(prog="python -m studio.approvals", description=__doc__.splitlines()[0])
    sub = ap.add_subparsers(dest="cmd", required=True)
    p = sub.add_parser("approve", help="record that the owner approved a gate")
    p.add_argument("episode"); p.add_argument("gate", choices=GATES)
    p.add_argument("--reviewer", required=True, help="who approved (the owner)")
    p.add_argument("--reason", action="append", default=[], help="why (repeatable)")
    p = sub.add_parser("revoke", help="withdraw an approval")
    p.add_argument("episode"); p.add_argument("gate", choices=GATES)
    p.add_argument("--reviewer", required=True); p.add_argument("--reason", required=True)
    p = sub.add_parser("status", help="approved / stale / missing for every gate")
    p.add_argument("episode")
    p = sub.add_parser("log", help="print the approval log")
    p.add_argument("episode")
    a = ap.parse_args(argv)
    try:
        if a.cmd == "approve":
            row = approve(a.episode, a.gate, a.reviewer, reasons=a.reason)
            print(f"approved {a.gate} for {row['episode_sha256'][:12]} by {a.reviewer}")
        elif a.cmd == "revoke":
            revoke(a.episode, a.gate, a.reviewer, a.reason)
            print(f"revoked {a.gate}")
        elif a.cmd == "status":
            for g in GATES:
                print(f"{g:<11} {approval_status(a.episode, g)}")
        else:
            for row in read_log(a.episode):
                print(json.dumps(row, ensure_ascii=False))
    except StudioError as e:
        print(f"error: {e}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    import sys
    sys.exit(main())
