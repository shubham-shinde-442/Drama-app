"""Shared studio helpers (contract: docs/content/STUDIO_CONTRACT.md). Stdlib only.

Stage modules import these and never redefine them:
  paths         episode_paths(), EpisodePaths
  load/validate load_episode(), load_bible(), ValidationError, select_shots()
  files         atomic_write_json(), read_json()
  manifest      read_manifest(), write_manifest(), add_manifest_entry(), output_done()
  picks         read_picks(), write_picks(), get_pick(), set_pick()
  dry-run jobs  GPUJob
  ComfyUI       ComfyClient, load_workflow(), substitute(), comfy_url(), job_prompt_id()
"""
from __future__ import annotations

import copy
import json
import os
import socket
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid
from dataclasses import asdict, dataclass, field
from pathlib import Path

from studio.schema import Report, validate_bible, validate_episode

STUDIO_DIR = Path(__file__).resolve().parent
REPO_ROOT = STUDIO_DIR.parent
WORKFLOWS_DIR = STUDIO_DIR / "workflows"

# Stage order from the contract. Module path per stage (assemble/qa live outside stages/).
STAGES = ("refs", "keyframes", "voices", "motion", "talk", "upscale", "interpolate", "music", "sfx", "assemble", "qa")
STAGE_MODULES = {s: f"studio.stages.{s}" for s in STAGES}
STAGE_MODULES.update(assemble="studio.assemble", qa="studio.qa")
STAGE_HOST = {"refs": "gpu", "keyframes": "n6", "voices": "n6", "motion": "n7", "talk": "n6",
              "upscale": "n7", "interpolate": "n7", "music": "gpu", "sfx": "gpu", "assemble": "local", "qa": "local"}
HOSTS = ("n6", "n7", "local")


class StudioError(Exception):
    """Base error for the studio core."""


class ValidationError(StudioError):
    """A JSON file failed validation. `.errors` lists every problem with its JSON path."""

    def __init__(self, source: str, errors: list[str]):
        self.source, self.errors = source, list(errors)
        lines = "\n  - ".join(self.errors)
        super().__init__(f"{source} is invalid ({len(self.errors)} problem(s)):\n  - {lines}")


# ---------------------------------------------------------------- files
def read_json(path: Path, default=None):
    """Read JSON; return `default` if the file does not exist (raise StudioError on bad JSON)."""
    path = Path(path)
    if not path.exists():
        if default is not None:
            return copy.deepcopy(default)
        raise StudioError(f"{path}: file not found")
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as e:
        raise StudioError(f"{path}: not valid JSON (line {e.lineno}, column {e.colno}: {e.msg})") from None


def atomic_write_json(path: Path, data) -> Path:
    """Write JSON via a temp file in the same folder + fsync + os.replace (never a half-written file)."""
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp = tempfile.mkstemp(prefix=f".{path.name}.", suffix=".tmp", dir=path.parent)
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            json.dump(data, f, indent=2, ensure_ascii=False)
            f.write("\n")
            f.flush()
            os.fsync(f.fileno())
        os.replace(tmp, path)
    except BaseException:
        try:
            os.unlink(tmp)
        except FileNotFoundError:
            pass
        raise
    return path


# ---------------------------------------------------------------- paths
@dataclass(frozen=True)
class EpisodePaths:
    """All contract paths for one episode dir `episodes/<series>/<ep>/`."""
    root: Path            # repo root (parent of episodes/ and series/)
    episode_dir: Path
    series_id: str

    @property
    def episode_json(self) -> Path: return self.episode_dir / "episode.json"
    @property
    def picks(self) -> Path: return self.episode_dir / "picks.json"
    @property
    def out(self) -> Path: return self.episode_dir / "out"
    @property
    def series_dir(self) -> Path: return self.root / "series" / self.series_id
    @property
    def bible(self) -> Path: return self.series_dir / "bible.json"
    @property
    def refs(self) -> Path: return self.series_dir / "refs"

    def work(self, stage: str) -> Path:
        _check_stage(stage)
        return self.episode_dir / "work" / stage

    def manifest(self, stage: str) -> Path:
        return self.work(stage) / "manifest.json"


def _check_stage(stage: str) -> None:
    if stage not in STAGES:
        raise StudioError(f"unknown stage '{stage}' (known: {', '.join(STAGES)})")


def episode_paths(episode_dir) -> EpisodePaths:
    """Paths for `episodes/<series>/<ep>`. The repo root is two levels above the series folder."""
    ep = Path(episode_dir).expanduser().resolve()
    if ep.parent.parent.name != "episodes":
        raise StudioError(f"{ep}: expected a folder like episodes/<series>/<ep>/")
    return EpisodePaths(root=ep.parent.parent.parent, episode_dir=ep, series_id=ep.parent.name)


# ---------------------------------------------------------------- load + validate
def load_bible(path) -> dict:
    """Load and strictly validate a bible.json (raises ValidationError)."""
    data = read_json(path)
    rep = validate_bible(data)
    if not rep.ok:
        raise ValidationError(str(path), rep.errors)
    return data


def load_episode(episode_dir, *, with_bible: bool | None = None) -> dict:
    """Load + validate episode.json. Bible ids are checked when series/<id>/bible.json exists
    (with_bible=None), always (True: missing bible is an error) or never (False).
    Warnings are returned under the private key `_warnings` (not written back)."""
    p = episode_paths(episode_dir)
    data = read_json(p.episode_json)
    bible = None
    if with_bible or (with_bible is None and p.bible.exists()):
        bible = load_bible(p.bible)
    rep: Report = validate_episode(data, bible)
    if isinstance(data, dict) and data.get("series") not in (None, p.series_id):
        rep.err("episode.series", f"'{data.get('series')}' does not match the folder name '{p.series_id}'")
    if not rep.ok:
        raise ValidationError(str(p.episode_json), rep.errors)
    data["_warnings"] = rep.warnings
    return data


def select_shots(episode: dict, shots: list[str] | None = None, *, kind: str | None = None) -> list[dict]:
    """Shots in episode order, filtered by id list (None = all) and kind ('silent'/'talk')."""
    by_id = {s["id"]: s for s in episode["shots"]}
    if shots:
        unknown = [s for s in shots if s not in by_id]
        if unknown:
            raise StudioError(f"unknown shot id(s): {', '.join(unknown)} (episode has {', '.join(by_id)})")
    wanted = set(shots) if shots else None
    return [s for s in episode["shots"]
            if (wanted is None or s["id"] in wanted) and (kind is None or s["kind"] == kind)]


def parse_shots_arg(value: str | None) -> list[str] | None:
    """'s01, s02' -> ['s01', 's02']; '' / None -> None (all shots)."""
    if not value:
        return None
    return [x.strip() for x in value.split(",") if x.strip()] or None


# ---------------------------------------------------------------- manifest
def read_manifest(episode_dir, stage: str) -> dict:
    """`{shot: [entry, ...]}` for a stage; empty dict if none yet."""
    return read_json(episode_paths(episode_dir).manifest(stage), default={})


def write_manifest(episode_dir, stage: str, manifest: dict) -> Path:
    return atomic_write_json(episode_paths(episode_dir).manifest(stage), manifest)


def manifest_entry(file: str, model: str, seed: int | None, params: dict | None = None,
                   took_s: float | None = None, score: float | None = None, **extra) -> dict:
    """Build one manifest entry in the contract shape (extra keys allowed, e.g. host)."""
    e = {"file": file, "model": model, "seed": seed, "params": params or {},
         "took_s": None if took_s is None else round(float(took_s), 2), "score": score}
    e.update(extra)
    return e


def add_manifest_entry(episode_dir, stage: str, shot: str, entry: dict) -> dict:
    """Insert or replace (same `file`) one entry, write atomically, return the manifest.
    Not safe for two processes writing the same stage at once (one stage runs per host)."""
    if "file" not in entry:
        raise StudioError("manifest entry needs a 'file' key")
    m = read_manifest(episode_dir, stage)
    rows = [r for r in m.get(shot, []) if r.get("file") != entry["file"]]
    rows.append(entry)
    m[shot] = sorted(rows, key=lambda r: r["file"])
    write_manifest(episode_dir, stage, m)
    return m


def output_done(episode_dir, stage: str, filename: str, *, force: bool = False) -> bool:
    """True if work/<stage>/<filename> exists, is non-empty and force is off (resume = skip it)."""
    f = episode_paths(episode_dir).work(stage) / filename
    return (not force) and f.is_file() and f.stat().st_size > 0


# ---------------------------------------------------------------- picks
# picks.json: {"<stage>": {"<shot>": "<file in work/<stage>/>"}} -- the owner's choices.
def read_picks(episode_dir) -> dict:
    return read_json(episode_paths(episode_dir).picks, default={})


def write_picks(episode_dir, picks: dict) -> Path:
    for stage, rows in picks.items():
        _check_stage(stage)
        if not isinstance(rows, dict) or not all(isinstance(v, str) for v in rows.values()):
            raise StudioError(f"picks.{stage} must map shot id -> file name")
    return atomic_write_json(episode_paths(episode_dir).picks, picks)


def get_pick(episode_dir, stage: str, shot: str, *, required: bool = False) -> Path | None:
    """Absolute path of the picked file for (stage, shot), or None (StudioError if required)."""
    name = read_picks(episode_dir).get(stage, {}).get(shot)
    if name is None:
        if required:
            raise StudioError(f"no pick for {stage}/{shot} in picks.json: the owner must choose one first")
        return None
    return episode_paths(episode_dir).work(stage) / name


def set_pick(episode_dir, stage: str, shot: str, filename: str) -> dict:
    picks = read_picks(episode_dir)
    f = episode_paths(episode_dir).work(stage) / filename
    if not f.is_file():
        raise StudioError(f"cannot pick {f}: file does not exist")
    picks.setdefault(stage, {})[shot] = filename
    write_picks(episode_dir, picks)
    return picks


# ---------------------------------------------------------------- dry-run job description
@dataclass
class GPUJob:
    """One unit of work a stage would run. Stages return these (as dicts) from a dry run.

    outputs are file names inside work/<stage>/; inputs are repo-relative or absolute paths;
    workflow is a studio/workflows/<name>.json name when the job uses ComfyUI, else None."""
    stage: str
    shot: str | None
    outputs: list[str]
    host: str = "local"
    model: str | None = None              # "<repo>@<revision>" (models.json id or HF repo)
    seed: int | None = None
    workflow: str | None = None
    inputs: dict = field(default_factory=dict)
    params: dict = field(default_factory=dict)
    est_vram_gb: float | None = None
    skip: bool = False                    # True: outputs already exist (resume)
    note: str = ""

    def __post_init__(self):
        _check_stage(self.stage)

    def to_dict(self) -> dict:
        return asdict(self)

    def describe(self) -> str:
        tag = "SKIP (exists)" if self.skip else "RUN"
        bits = [f"[{tag}] {self.stage}", self.shot or "-", f"host={self.host}",
                f"-> {', '.join(self.outputs)}"]
        if self.model:
            bits.append(f"model={self.model}")
        if self.workflow:
            bits.append(f"workflow={self.workflow}")
        if self.seed is not None:
            bits.append(f"seed={self.seed}")
        return " ".join(bits) + (f"  # {self.note}" if self.note else "")


def current_host() -> str:
    """Host chosen by `studio.run --host` (env STUDIO_HOST), default 'local'."""
    return os.environ.get("STUDIO_HOST", "local")


# ---------------------------------------------------------------- ComfyUI
class ComfyError(StudioError):
    pass


def comfy_url(host: str | None = None) -> str:
    """ComfyUI base URL for a host. ComfyUI listens on 127.0.0.1:8188 on each GPU box.
    On the GPU box itself use host 'local'. From the Mac, open an SSH tunnel first
    (setup/gpu/sync.sh tunnel n6 -> localhost:8186, n7 -> localhost:8187).
    Override with env STUDIO_COMFY_URL_<HOST> (e.g. STUDIO_COMFY_URL_N6=http://127.0.0.1:9000)."""
    host = host or current_host()
    env = os.environ.get(f"STUDIO_COMFY_URL_{host.upper()}")
    if env:
        return env.rstrip("/")
    return {"local": "http://127.0.0.1:8188", "n6": "http://127.0.0.1:8186",
            "n7": "http://127.0.0.1:8187"}.get(host) or _bad_host(host)


def _bad_host(host: str):
    raise StudioError(f"unknown host '{host}' (known: {', '.join(HOSTS)})")


def load_workflow(name: str) -> dict:
    """Load studio/workflows/<name>.json (ComfyUI *API format*: {node_id: {class_type, inputs}})."""
    wf = read_json(WORKFLOWS_DIR / f"{name}.json")
    if not isinstance(wf, dict) or not all(isinstance(n, dict) and "class_type" in n for n in wf.values()):
        raise StudioError(f"workflow '{name}' is not in ComfyUI API format (export with 'Save (API)')")
    return wf


def substitute(workflow: dict, values: dict) -> dict:
    """Return a copy of an API-format workflow with inputs replaced.

    Keys are '<node_id>.<input>' or '@<node title>.<input>' (title = _meta.title set in the
    ComfyUI editor, which survives re-exports better than node ids; the input may itself contain dots). Every key must match
    exactly one existing input, otherwise ComfyError (a typo must not silently do nothing)."""
    wf = copy.deepcopy(workflow)
    for key, value in values.items():
        target, _, inp = key.partition(".")      # first dot: node titles have no dots, input names may (e.g. resize_type.width)
        if not target or not inp:
            raise ComfyError(f"substitute key '{key}' must look like '<node>.<input>'")
        if target.startswith("@"):
            title = target[1:]
            ids = [nid for nid, n in wf.items() if n.get("_meta", {}).get("title") == title]
            if len(ids) != 1:
                raise ComfyError(f"node title '{title}' matches {len(ids)} nodes (need exactly 1)")
            nid = ids[0]
        else:
            nid = target
        node = wf.get(nid)
        if node is None:
            raise ComfyError(f"workflow has no node '{nid}'")
        if inp not in node.get("inputs", {}):
            raise ComfyError(f"node '{nid}' ({node['class_type']}) has no input '{inp}' "
                             f"(has: {', '.join(node.get('inputs', {}))})")
        node["inputs"][inp] = value
    return wf


def job_prompt_id(*parts) -> str:
    """Deterministic UUID for a job (e.g. episode, stage, shot, variant, seed). ComfyUI accepts a
    client-chosen prompt_id, so re-running the same job finds it in /history instead of re-queuing."""
    return str(uuid.uuid5(uuid.NAMESPACE_URL, "studio:" + "/".join(map(str, parts))))


class ComfyClient:
    """Minimal ComfyUI HTTP client (POST /prompt, GET /history/<id>, GET /view, POST /upload/image).

    Polls /history instead of using the websocket so it stays stdlib-only.
        c = ComfyClient(comfy_url("local"))
        name = c.upload_image(still_png)                       # -> 'studio/s01.png' for LoadImage
        wf = substitute(load_workflow("wan_i2v"), {"@Load start.image": name, "@Seed.seed": 7})
        files = c.run(wf, dest_dir, prompt_id=job_prompt_id(ep, "motion", "s01", 1))
    """

    OUTPUT_KEYS = ("images", "gifs", "videos", "audio", "video", "files")

    def __init__(self, base_url: str | None = None, *, timeout: float = 60.0, retries: int = 3,
                 backoff: float = 2.0):
        self.base = (base_url or comfy_url()).rstrip("/")
        self.timeout, self.retries, self.backoff = timeout, retries, backoff
        self.client_id = uuid.uuid4().hex

    # -- transport
    def _request(self, method: str, path: str, *, data: bytes | None = None,
                 headers: dict | None = None, raw: bool = False):
        url = self.base + path
        last: Exception | None = None
        for attempt in range(self.retries + 1):
            req = urllib.request.Request(url, data=data, method=method, headers=headers or {})
            try:
                with urllib.request.urlopen(req, timeout=self.timeout) as r:
                    body = r.read()
                    return body if raw else (json.loads(body) if body else None)
            except urllib.error.HTTPError as e:
                body = e.read().decode("utf-8", "replace")
                if e.code < 500:  # 4xx is our fault: never retry
                    raise ComfyError(f"{method} {path} -> HTTP {e.code}: {body[:2000]}") from None
                last = ComfyError(f"{method} {path} -> HTTP {e.code}: {body[:500]}")
            except (urllib.error.URLError, socket.timeout, ConnectionError, TimeoutError) as e:
                last = ComfyError(f"{method} {path}: cannot reach ComfyUI at {self.base} ({e}); "
                                  "is it running, and is the SSH tunnel open?")
            if attempt < self.retries:
                time.sleep(self.backoff * (2 ** attempt))
        raise last  # type: ignore[misc]

    def _json(self, method: str, path: str, payload) -> dict:
        return self._request(method, path, data=json.dumps(payload).encode(),
                             headers={"Content-Type": "application/json"})

    # -- API
    def system_stats(self) -> dict:
        return self._request("GET", "/system_stats")

    def queue(self, workflow: dict, *, prompt_id: str | None = None) -> str:
        """Queue an API-format workflow; returns the prompt_id. Raises ComfyError with ComfyUI's
        node_errors if the workflow is invalid (missing model file, bad input, ...)."""
        payload = {"prompt": workflow, "client_id": self.client_id}
        if prompt_id:
            payload["prompt_id"] = prompt_id
        r = self._json("POST", "/prompt", payload)
        if r.get("node_errors"):
            raise ComfyError(f"workflow rejected: {json.dumps(r['node_errors'])[:2000]}")
        return r["prompt_id"]

    def history(self, prompt_id: str) -> dict | None:
        """History entry {prompt, outputs, status} or None while queued/running/unknown."""
        return (self._request("GET", f"/history/{prompt_id}") or {}).get(prompt_id)

    def queue_state(self) -> dict:
        return self._request("GET", "/queue")

    def is_queued(self, prompt_id: str) -> bool:
        q = self.queue_state()
        return any(len(item) > 1 and item[1] == prompt_id
                   for item in q.get("queue_running", []) + q.get("queue_pending", []))

    def wait(self, prompt_id: str, *, timeout: float = 3600.0, poll: float = 3.0) -> dict:
        """Block until the prompt finishes; return its history entry. ComfyError on an
        execution error, TimeoutError after `timeout` seconds (the job keeps running)."""
        deadline = time.monotonic() + timeout
        while True:
            h = self.history(prompt_id)
            if h is not None:
                st = h.get("status") or {}
                if st.get("status_str") == "error":
                    msgs = [m for m in st.get("messages", []) if m and m[0] == "execution_error"]
                    raise ComfyError(f"prompt {prompt_id} failed: {json.dumps(msgs)[:2000]}")
                if st.get("completed", True):
                    return h
            if time.monotonic() > deadline:
                raise TimeoutError(f"prompt {prompt_id} not finished after {timeout:.0f}s "
                                   "(still running on the server; re-run to pick it up)")
            time.sleep(poll)

    def upload_image(self, path, *, subfolder: str = "studio", overwrite: bool = True) -> str:
        """Upload a local image to ComfyUI's input folder; returns the name LoadImage expects."""
        path = Path(path)
        fields = {"type": "input", "subfolder": subfolder, "overwrite": "true" if overwrite else "false"}
        body, ctype = _multipart(fields, "image", path.name, path.read_bytes())
        r = self._request("POST", "/upload/image", data=body, headers={"Content-Type": ctype})
        return f"{r['subfolder']}/{r['name']}" if r.get("subfolder") else r["name"]

    @classmethod
    def output_files(cls, entry: dict) -> list[dict]:
        """All {filename, subfolder, type} records from a history entry (type 'output' only)."""
        out = []
        for node_out in (entry.get("outputs") or {}).values():
            for key in cls.OUTPUT_KEYS:
                for f in node_out.get(key, []) or []:
                    if isinstance(f, dict) and "filename" in f and f.get("type", "output") == "output":
                        out.append(f)
        return out

    def download(self, file: dict, dest: Path) -> Path:
        """Fetch one output file via /view and write it atomically to dest."""
        q = urllib.parse.urlencode({"filename": file["filename"], "subfolder": file.get("subfolder", ""),
                                    "type": file.get("type", "output")})
        data = self._request("GET", f"/view?{q}", raw=True)
        dest = Path(dest)
        dest.parent.mkdir(parents=True, exist_ok=True)
        tmp = dest.with_name(f".{dest.name}.part")
        tmp.write_bytes(data)
        os.replace(tmp, dest)
        return dest

    def run(self, workflow: dict, dest_dir, *, prompt_id: str | None = None, names: list[str] | None = None,
            timeout: float = 3600.0) -> list[Path]:
        """Queue (unless prompt_id is already known to the server), wait, download every output to
        dest_dir. `names` renames outputs in order (e.g. ['s01_v1.png']). Returns local paths."""
        known = prompt_id and (self.history(prompt_id) is not None or self.is_queued(prompt_id))
        pid = prompt_id if known else self.queue(workflow, prompt_id=prompt_id)
        entry = self.wait(pid, timeout=timeout)
        files = self.output_files(entry)
        if names is not None and len(names) != len(files):
            raise ComfyError(f"expected {len(names)} output file(s), ComfyUI produced {len(files)}")
        dest_dir = Path(dest_dir)
        return [self.download(f, dest_dir / (names[i] if names else f["filename"]))
                for i, f in enumerate(files)]

    def interrupt(self) -> None:
        self._json("POST", "/interrupt", {})

    def free(self, *, unload_models: bool = True) -> None:
        self._json("POST", "/free", {"unload_models": unload_models, "free_memory": True})


def _multipart(fields: dict, file_field: str, filename: str, content: bytes) -> tuple[bytes, str]:
    boundary = "----studio" + uuid.uuid4().hex
    parts = []
    for k, v in fields.items():
        parts.append(f'--{boundary}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n'.encode())
    ctype = "image/png" if filename.lower().endswith(".png") else "application/octet-stream"
    parts.append(f'--{boundary}\r\nContent-Disposition: form-data; name="{file_field}"; '
                 f'filename="{filename}"\r\nContent-Type: {ctype}\r\n\r\n'.encode() + content + b"\r\n")
    parts.append(f"--{boundary}--\r\n".encode())
    return b"".join(parts), f"multipart/form-data; boundary={boundary}"
