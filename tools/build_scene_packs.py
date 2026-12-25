"""Build optional, content-addressed gallery bundles. Run after replacing base scenes.

The authoritative scenes and PR snapshots stay intact. A missing manifest entry
or a changed scene revision automatically uses the regular scene loader.
"""
import base64
import hashlib
import json
import re
from collections import defaultdict
from pathlib import Path

SITE = Path(__file__).resolve().parents[1] / "docs"
# Neighboring subjects share one request. These are hints, not task eligibility.
NEIGHBORS = ("DG R4 EG", "CT NT AC NX", "AN FA NA GO", "GX GD SQ AX BC CN CS ML",
             "DS CD SP PK CG SC PR DC EC DT FG PH", "ET OR", "CH EE EL EN ME")
BUDGET = 280_000
# These projections in witness.js only read the submitted object. Keep all
# instance data for new families until their renderers have been reviewed.
OBJECT_ONLY = set("CN03 EE02 EE03 EN01 GX19 ME02 OR02 OR11 OR12 OR14 OR15 ET02 ET03 ET04 ET06 ET08 CS01".split())


def encode(value):
    return json.dumps(value, ensure_ascii=False, separators=(",", ":")).encode()


def compact(task, scene):
    family = task["f"]
    ins = scene.get("instance")
    if ins is None:
        return
    if family in OBJECT_ONLY or task.get('objectOnly'):
        del scene["instance"]
    elif family == "CT18":
        # Only planes of selected subspaces are looked up by the renderer.
        indices = {i for f in scene["frames"] for i in json.loads(f["raw"])["ids"]}
        scene["instance"] = {i: ins[i] for i in sorted(indices)}
    elif family in ("OR16", "ET01", "OR04"):
        field = {"OR16": "labels", "ET01": "edges", "OR04": "points"}[family]
        scene["instance"] = {field: ins[field]}


def build(site=SITE):
    folder = site / "packs"
    folder.mkdir(exist_ok=True)
    tasks = json.loads((site / "data.js").read_bytes().split(b" = ", 1)[1].strip()[:-1])["tasks"]
    groups = defaultdict(list)
    revision = {}
    for t in tasks:
        key = t["id"]
        raw = (site / "scenes" / (key + ".json")).read_bytes()
        rev = hashlib.sha256(raw).hexdigest()[:16]
        if rev != t["revision"]:
            raise ValueError("Stale scene " + key)
        scene = json.loads(raw)
        compact(t, scene)
        size = len(encode(scene))
        # Keep large independent objects separate. Avoid duplicating a scene
        # unless its compact copy would actually save transfer or request cost.
        if size > BUDGET and size >= len(raw) * .9:
            continue
        revision[key] = rev
        group = next((i for i, codes in enumerate(NEIGHBORS)
                      if t["f"][:2] in codes.split()), len(NEIGHBORS))
        groups[t["group"], group].append((key, scene, size))

    manifest = {}
    def write(batch):
        data = encode(batch)
        digest = hashlib.sha256(data)
        name = digest.hexdigest()[:16]
        (folder / (name + ".json")).write_bytes(data)
        manifest[name] = [base64.b64encode(digest.digest()).decode(),
                          {key: revision[key] for key in batch}]

    for group in sorted(groups):
        batch = {}
        total = 0
        for key, scene, size in sorted(groups[group]):
            if batch and total + size > BUDGET:
                write(batch)
                batch = {}
                total = 0
            batch[key] = scene
            total += size
        if batch:
            write(batch)

    path = site / "index.html"
    html = path.read_text()
    marker = '<script type="application/json" id="scene-packs">'
    tag = marker + encode(manifest).decode().replace("<", "\\u003c") + "</script>"
    if marker in html:
        html = re.sub(re.escape(marker) + r".*?</script>", lambda _: tag, html)
    else:
        html = html.replace('<script defer src="data.js', tag + '\n<script defer src="data.js')
    path.write_text(html)
    print(len(revision), "scenes in", len(manifest), "packs")


if __name__ == "__main__":
    build()
