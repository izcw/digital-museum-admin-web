"""Rebuild the bundled OpenLipSync registrations from the exact deployed media."""
from pathlib import Path
import hashlib
import json
import os
import sys

ADMIN = Path(__file__).resolve().parents[2]
ROOT = ADMIN.parents[2]
sys.path.insert(0, os.environ.get("OPENLIPSYNC_ROOT") or str(ROOT / "experiments/OpenLipSync"))
from backend.actor import action, photos

MEDIA = ADMIN / "public/digital-human"
OUT = MEDIA / "openlipsync"
OUT.mkdir(exist_ok=True)


def save(name, value):
    (OUT / name).write_text(json.dumps(value, separators=(",", ":"), allow_nan=False),
                            encoding="utf-8")


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def build():
    materials = MEDIA / "ayang-dh"
    names = json.loads((materials / "profile.json").read_bytes())["images"]
    profile = photos([materials / name for name in names], material=True)
    for sample in profile:
        sample["sha256"] = digest(materials / sample["file"])
        sample["file"] = "../ayang-dh/" + sample["file"]
    save("profile.json", profile)
    clips = MEDIA / "actions/preview"
    manifest = {}
    for name in ("a-yang-idle-01.webm", "compact/a-yang-idle-01.webm", "a-yang-explain-01.webm"):
        path = clips / name
        motion = action(path)
        if motion["coverage"] < .99:
            raise ValueError(f"Missing poses in {name}")
        dest = name.replace("/", "-") + ".json"
        save(dest, motion)
        manifest[name] = dict(track=dest, sha256=digest(path),
                              width=motion["width"], height=motion["height"])
        print(name, len(motion["frames"]), motion["coverage"])
    save("actions.json", manifest)


if __name__ == "__main__":
    build()
