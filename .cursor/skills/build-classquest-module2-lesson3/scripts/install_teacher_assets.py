#!/usr/bin/env python3
"""Copy teacher assets to a ClassQuest public tree without overwriting changed files."""
import argparse, hashlib, shutil
from pathlib import Path
from validate_assets import SKILL, verify

def install(repo, check=False):
    source = SKILL / "assets/teacher-demo"
    verify(source)
    target = repo.resolve() / "public/module-2/samples/guan-deng-lesson3"
    files = [p for p in source.rglob("*") if p.is_file()]
    conflicts = []
    for f in files:
        dest = target / f.relative_to(source)
        if dest.exists() and (not dest.is_file() or hashlib.sha256(dest.read_bytes()).digest() != hashlib.sha256(f.read_bytes()).digest()):
            conflicts.append(str(dest))
    if conflicts:
        raise SystemExit("Existing files differ; compare before replacing:\n" + "\n".join(conflicts))
    if check:
        print(f"Preflight passed: {len(files)} files -> {target}")
        return
    for f in files:
        dest = target / f.relative_to(source)
        dest.parent.mkdir(parents=True, exist_ok=True)
        if not dest.exists():
            shutil.copy2(f, dest)
    verify(target)
    print(f"Installed and verified {len(files)} teacher asset files: {target}")

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("repo_root", type=Path)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    if not (args.repo_root / "package.json").is_file():
        raise SystemExit("Choose the ClassQuest root containing package.json")
    install(args.repo_root, args.check)
