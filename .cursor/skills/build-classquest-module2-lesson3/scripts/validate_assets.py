#!/usr/bin/env python3
"""Validate bundled teacher-demo assets or a deployed public tree; stdlib only."""
import argparse, hashlib, json, struct
from pathlib import Path

SKILL = Path(__file__).resolve().parents[1]
def verify(root):
    manifest = json.loads((root / "sample-manifest.json").read_text("utf-8"))
    seen = set()
    for item in manifest["images"]:
        assert item["id"] not in seen, "Duplicate image ID"
        seen.add(item["id"])
        name = item["file"]
        assert not Path(name).is_absolute() and ".." not in Path(name).parts, "Unsafe path"
        data = (root / name).read_bytes()
        assert data[:8] == b"\x89PNG\r\n\x1a\n", f"Not PNG: {name}"
        w, h = struct.unpack(">II", data[16:24])
        assert (w, h) == (item["width"], item["height"]), f"Dimensions: {name}"
        assert len(data) == item["bytes"], f"Size: {name}"
        assert hashlib.sha256(data).hexdigest() == item["sha256"], f"Hash: {name}"
        assert item["alt"].strip(), f"Missing alt: {name}"
    for field in ("novel", "demo", "generationLog", "viewer"):
        assert (root / manifest[field]).is_file(), f"Missing {field}"
    demo = json.loads((root / manifest["demo"]).read_text("utf-8"))
    core = {i["id"] for i in manifest["images"] if i["primary"]}
    assert len(core) == 6 and len(demo["comparisons"]) == 4
    assert [p["slot"] for p in demo["panels"]] == ["opening", "development"]
    for p in demo["panels"]:
        assert p["assetId"] in core and p["sceneDescription"] and p["promptTemplate"]
    for group in demo["comparisons"]:
        for asset in group["a"] + group["b"] + ([group["reference"]] if "reference" in group else []):
            assert asset in core, f"Unresolved comparison asset: {asset}"
        assert group["question"] and group["evidence"] and group["teachingPoint"]
    c3 = next(c for c in demo["comparisons"] if c["id"] == "C3")
    assert len(c3["a"]) == len(c3["b"]) == 2
    for ids in demo["gateAssets"].values():
        assert all(i in core for i in ids), "Unresolved gate asset"
    log = json.loads((root / manifest["generationLog"]).read_text("utf-8"))
    for existing in log["existing"]:
        assert (root / existing["asset"]).is_file()
        assert all((root / f).is_file() for f in existing.get("inputs", [])), "Missing historical input"
    for edit in log["edits"]:
        assert (root / edit["asset"]).is_file() and edit["actualPrompt"]
        assert all((root / f).is_file() for f in edit["inputs"]), "Missing edit input"
    html = (root / manifest["viewer"]).read_text("utf-8")
    for item in manifest["images"]:
        if item["primary"]:
            assert item["file"] in html, f"Viewer missing {item['id']}"
    return {"coreImages": len(core), "provenanceImages": len(seen)-len(core),
            "comparisons": len(demo["comparisons"]), "gates": len(demo["gateAssets"]), "status": "passed"}

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--public-root", type=Path, help="ClassQuest repository root after asset install")
    args = parser.parse_args()
    target = args.public_root / "public/module-2/samples/guan-deng-lesson3" if args.public_root else SKILL / "assets/teacher-demo"
    print(json.dumps(verify(target), ensure_ascii=False, indent=2))
