"""Strict validators for episode.json (schema v3) and bible.json. Stdlib only.

Each validator returns a `Report` (errors + warnings). Errors name the exact JSON path, e.g.
`shots[2].kind: must be one of 'silent', 'talk' (got 'speak')`. `studio.core.load_episode`
and `load_bible` raise `ValidationError` when a report has errors.
"""
from __future__ import annotations

import re
from dataclasses import dataclass, field

SCHEMA_VERSION = 3
SHOT_ID_RE = re.compile(r"^s\d{2}[a-z]?$")
SLUG_RE = re.compile(r"^[a-z0-9][a-z0-9-]*$")          # series ids
NAME_ID_RE = re.compile(r"^[a-z][a-z0-9_-]*$")          # character / location / cue ids
KINDS = ("silent", "talk")

EPISODE_KEYS = {"schema", "series", "episode", "title", "format", "target_seconds", "shots"}
EPISODE_OPTIONAL = {"notes", "logline"}
FORMAT_KEYS = {"width", "height", "fps", "gen_width", "gen_height"}
SHOT_REQUIRED = {"id", "kind", "duration", "beat", "characters", "location", "camera",
                 "action", "image_prompt", "motion_prompt"}
SHOT_OPTIONAL = {"end_frame_prompt", "dialogue", "sfx", "music", "notes"}
LINE_REQUIRED = {"speaker", "line", "start"}
LINE_OPTIONAL = {"emotion", "notes", "delivery"}
DELIVERY = ("onscreen", "offscreen", "phone")

BIBLE_REQUIRED = {"characters", "locations", "style", "negative", "palette"}
BIBLE_OPTIONAL = {"schema", "series", "title", "notes"}
CHAR_REQUIRED = {"id", "name", "look", "age_range", "wardrobe", "voice", "refs"}
CHAR_OPTIONAL = {"notes"}
VOICE_REQUIRED = {"engine", "voice_id_or_prompt", "notes"}
LOC_REQUIRED = {"id", "description", "refs"}
LOC_OPTIONAL = {"name", "notes"}


@dataclass
class Report:
    errors: list[str] = field(default_factory=list)
    warnings: list[str] = field(default_factory=list)

    @property
    def ok(self) -> bool:
        return not self.errors

    def err(self, path: str, msg: str) -> None:
        self.errors.append(f"{path}: {msg}")

    def warn(self, path: str, msg: str) -> None:
        self.warnings.append(f"{path}: {msg}")


def _keys(rep: Report, path: str, obj, required: set, optional: set, *, unknown: str = "error") -> bool:
    if not isinstance(obj, dict):
        rep.err(path, f"must be an object (got {type(obj).__name__})")
        return False
    for k in sorted(required - obj.keys()):
        rep.err(path, f"missing required key '{k}'")
    for k in sorted(obj.keys() - required - optional):
        if not k.startswith("x_"):  # x_* keys are free-form extensions
            msg = f"unknown key '{k}' (allowed: {', '.join(sorted(required | optional))}, or x_*)"
            (rep.err if unknown == "error" else rep.warn)(path, msg)
    return True


def _is_num(v) -> bool:
    return isinstance(v, (int, float)) and not isinstance(v, bool)


def _str(rep: Report, path: str, v, *, allow_none=False, allow_empty=False) -> bool:
    if v is None and allow_none:
        return True
    if not isinstance(v, str):
        rep.err(path, f"must be a string (got {type(v).__name__})")
        return False
    if not allow_empty and not v.strip():
        rep.err(path, "must not be empty")
        return False
    return True


def _str_list(rep: Report, path: str, v) -> list[str]:
    if not isinstance(v, list):
        rep.err(path, f"must be a list of strings (got {type(v).__name__})")
        return []
    out = []
    for i, x in enumerate(v):
        if _str(rep, f"{path}[{i}]", x):
            out.append(x)
    return out


def _pos_int(rep: Report, path: str, v) -> None:
    if not isinstance(v, int) or isinstance(v, bool) or v <= 0:
        rep.err(path, f"must be a positive integer (got {v!r})")


# ---------------------------------------------------------------- bible
def validate_bible(data) -> Report:
    rep = Report()
    # Unknown keys in a bible are warnings: the story agent may add story-only fields
    # (logline, want/need, ...). Required pipeline keys and their types stay strict.
    if not _keys(rep, "bible", data, BIBLE_REQUIRED, BIBLE_OPTIONAL, unknown="warn"):
        return rep
    if "series" in data and not (isinstance(data["series"], str) and SLUG_RE.match(data["series"])):
        rep.err("bible.series", f"must match {SLUG_RE.pattern} (got {data['series']!r})")
    for k in ("style", "negative"):
        if k in data:
            _str(rep, f"bible.{k}", data[k])
    if "palette" in data:
        p = data["palette"]
        if isinstance(p, list):
            _str_list(rep, "bible.palette", p)
        elif isinstance(p, dict):  # e.g. {"shadow": "#1a1016", "accent": "#ff4f9a"}
            for k, v in p.items():
                _str(rep, f"bible.palette.{k}", v)
        else:
            _str(rep, "bible.palette", p)

    seen: set[str] = set()
    chars = data.get("characters")
    if not isinstance(chars, list) or not chars:
        rep.err("bible.characters", "must be a non-empty list")
        chars = []
    for i, c in enumerate(chars):
        p = f"characters[{i}]"
        if not _keys(rep, p, c, CHAR_REQUIRED, CHAR_OPTIONAL, unknown="warn"):
            continue
        cid = c.get("id")
        if not (isinstance(cid, str) and NAME_ID_RE.match(cid)):
            rep.err(f"{p}.id", f"must match {NAME_ID_RE.pattern} (got {cid!r})")
        elif cid in seen:
            rep.err(f"{p}.id", f"duplicate id '{cid}'")
        else:
            seen.add(cid)
        for k in ("name", "look", "age_range"):
            if k in c:
                _str(rep, f"{p}.{k}", c[k])
        if "wardrobe" in c:
            _str_list(rep, f"{p}.wardrobe", c["wardrobe"])
        if "refs" in c:
            _str_list(rep, f"{p}.refs", c["refs"])
        if "voice" in c and _keys(rep, f"{p}.voice", c["voice"], VOICE_REQUIRED, {"x_seed"}):
            v = c["voice"]
            for k in ("engine", "voice_id_or_prompt"):
                if k in v:
                    _str(rep, f"{p}.voice.{k}", v[k])
            if "notes" in v:
                _str(rep, f"{p}.voice.notes", v["notes"], allow_empty=True)

    locs = data.get("locations")
    if not isinstance(locs, list) or not locs:
        rep.err("bible.locations", "must be a non-empty list")
        locs = []
    lseen: set[str] = set()
    for i, loc in enumerate(locs):
        p = f"locations[{i}]"
        if not _keys(rep, p, loc, LOC_REQUIRED, LOC_OPTIONAL, unknown="warn"):
            continue
        lid = loc.get("id")
        if not (isinstance(lid, str) and NAME_ID_RE.match(lid)):
            rep.err(f"{p}.id", f"must match {NAME_ID_RE.pattern} (got {lid!r})")
        elif lid in lseen:
            rep.err(f"{p}.id", f"duplicate id '{lid}'")
        else:
            lseen.add(lid)
        if "description" in loc:
            _str(rep, f"{p}.description", loc["description"])
        if "refs" in loc:
            _str_list(rep, f"{p}.refs", loc["refs"])
    return rep


def bible_ids(bible: dict) -> tuple[set[str], set[str]]:
    """(character ids, location ids) of a bible (assumed valid)."""
    return ({c["id"] for c in bible.get("characters", []) if isinstance(c, dict) and "id" in c},
            {loc["id"] for loc in bible.get("locations", []) if isinstance(loc, dict) and "id" in loc})


# ---------------------------------------------------------------- episode
def validate_episode(data, bible: dict | None = None) -> Report:
    """Validate an episode.json dict. With `bible`, character/location/speaker ids must exist in it."""
    rep = Report()
    if not _keys(rep, "episode", data, EPISODE_KEYS, EPISODE_OPTIONAL):
        return rep
    if data.get("schema") != SCHEMA_VERSION:
        rep.err("episode.schema", f"must be {SCHEMA_VERSION} (got {data.get('schema')!r})")
    s = data.get("series")
    if "series" in data and not (isinstance(s, str) and SLUG_RE.match(s)):
        rep.err("episode.series", f"must match {SLUG_RE.pattern} (got {s!r})")
    if "episode" in data:
        _pos_int(rep, "episode.episode", data["episode"])
    if "title" in data:
        _str(rep, "episode.title", data["title"])
    fmt = data.get("format")
    if "format" in data and _keys(rep, "episode.format", fmt, FORMAT_KEYS, set()):
        for k in sorted(FORMAT_KEYS & fmt.keys()):
            _pos_int(rep, f"episode.format.{k}", fmt[k])
        for k in ("gen_width", "gen_height"):
            if isinstance(fmt.get(k), int) and fmt[k] % 16:
                rep.warn(f"episode.format.{k}", f"{fmt[k]} is not a multiple of 16 (video models usually need it)")
    ts = data.get("target_seconds")
    if "target_seconds" in data and (not _is_num(ts) or ts <= 0):
        rep.err("episode.target_seconds", f"must be a positive number (got {ts!r})")

    chars, locs = bible_ids(bible) if bible else (None, None)
    shots = data.get("shots")
    if "shots" in data and (not isinstance(shots, list) or not shots):
        rep.err("episode.shots", "must be a non-empty list")
        shots = []
    shots = shots or []
    seen: set[str] = set()
    total = 0.0
    for i, sh in enumerate(shots):
        p = f"shots[{i}]"
        if not _keys(rep, p, sh, SHOT_REQUIRED, SHOT_OPTIONAL):
            continue
        sid = sh.get("id")
        if not (isinstance(sid, str) and SHOT_ID_RE.match(sid)):
            rep.err(f"{p}.id", f"must match {SHOT_ID_RE.pattern}, e.g. 's01' or 's01b' (got {sid!r})")
        elif sid in seen:
            rep.err(f"{p}.id", f"duplicate shot id '{sid}'")
        else:
            seen.add(sid)
            p = f"shots[{i}] ({sid})"
        kind = sh.get("kind")
        if "kind" in sh and kind not in KINDS:
            rep.err(f"{p}.kind", f"must be one of {', '.join(repr(k) for k in KINDS)} (got {kind!r})")
        dur = sh.get("duration")
        if "duration" in sh:
            if not _is_num(dur) or dur <= 0:
                rep.err(f"{p}.duration", f"must be a positive number of seconds (got {dur!r})")
                dur = None
            else:
                total += dur
        for k in ("beat", "location", "camera", "action", "image_prompt", "motion_prompt"):
            if k in sh:
                _str(rep, f"{p}.{k}", sh[k])
        if "end_frame_prompt" in sh:
            _str(rep, f"{p}.end_frame_prompt", sh["end_frame_prompt"], allow_none=True)
        if "music" in sh:
            m = sh["music"]
            if m is not None and not (isinstance(m, str) and NAME_ID_RE.match(m)):
                rep.err(f"{p}.music", f"must be null or a cue id matching {NAME_ID_RE.pattern} (got {m!r})")
        if "sfx" in sh:
            _str_list(rep, f"{p}.sfx", sh["sfx"])
        shot_chars = _str_list(rep, f"{p}.characters", sh["characters"]) if "characters" in sh else []
        if chars is not None:
            for c in shot_chars:
                if c not in chars:
                    rep.err(f"{p}.characters", f"'{c}' is not a character id in bible.json (known: {', '.join(sorted(chars))})")
            if isinstance(sh.get("location"), str) and sh["location"] not in locs:
                rep.err(f"{p}.location", f"'{sh['location']}' is not a location id in bible.json (known: {', '.join(sorted(locs))})")

        dlg = sh.get("dialogue", [])
        if not isinstance(dlg, list):
            rep.err(f"{p}.dialogue", "must be a list")
            dlg = []
        last_start = -1.0
        for j, ln in enumerate(dlg):
            lp = f"{p}.dialogue[{j}]"
            if not _keys(rep, lp, ln, LINE_REQUIRED, LINE_OPTIONAL):
                continue
            spk = ln.get("speaker")
            if _str(rep, f"{lp}.speaker", spk):
                if chars is not None and spk not in chars:
                    rep.err(f"{lp}.speaker", f"'{spk}' is not a character id in bible.json")
                if kind == "talk" and spk not in shot_chars and ln.get("delivery", "onscreen") == "onscreen":
                    rep.err(f"{lp}.speaker", f"'{spk}' speaks in a talk shot but is not in this shot's characters")
            if "line" in ln:
                _str(rep, f"{lp}.line", ln["line"])
            if "emotion" in ln:
                _str(rep, f"{lp}.emotion", ln["emotion"])
            if "delivery" in ln and ln["delivery"] not in DELIVERY:
                rep.err(f"{lp}.delivery", f"must be one of {', '.join(DELIVERY)} (got {ln['delivery']!r})")
            st = ln.get("start")
            if "start" in ln:
                if not _is_num(st) or st < 0:
                    rep.err(f"{lp}.start", f"must be a number >= 0 (got {st!r})")
                else:
                    if _is_num(dur) and st >= dur:
                        rep.err(f"{lp}.start", f"{st} is not inside the shot (duration {dur})")
                    if st < last_start:
                        rep.warn(f"{lp}.start", "lines are not in time order")
                    last_start = st
        if kind == "talk" and not dlg:
            rep.err(f"{p}.dialogue", "a talk shot needs at least one dialogue line")
        if kind == "talk" and not shot_chars:
            rep.err(f"{p}.characters", "a talk shot needs the visible speaker in characters")

    if _is_num(ts) and total and abs(total - ts) > max(5.0, 0.15 * ts):
        rep.warn("episode.shots", f"shot durations add up to {total:.1f}s, target_seconds is {ts}")
    return rep
