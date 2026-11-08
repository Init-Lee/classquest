#!/usr/bin/env python3
"""Read-only ClassQuest entrypoint check. Does not validate implementation."""
import argparse
import json
from pathlib import Path
import subprocess
import sys

BASELINE = "8484afc65caadde36c5300067f9e48e2b4b66f09"
MODULE = "src/modules/module-2-ai-comic/"
REQUIRED = [
    "README.md", "FILE-STRUCTURE.md", "package.json",
    "docs/CURSOR-START-HERE.md", "docs/MIGRATION-PLAN.md",
    ".cursor/rules/classquest-platform.mdc",
    *[MODULE + p for p in [
        "README.md", "FILE-STRUCTURE.md", "domains/portfolio/types.ts",
        "domains/portfolio/validate.ts", "domains/portfolio/lesson1-update.ts",
        "app/providers/Module2Provider.tsx",
        "app/providers/module2-save-coordinator.ts",
        "app/providers/module2-teacher-mode.ts",
        "infra/persistence/repositories/portfolio.repository.ts",
        "features/assets/asset-service.ts",
        "features/learning-package/package-contract.ts",
        "features/learning-package/package-read.ts",
        "app/lesson-registry.ts", "pages/module2-home-continue.ts", "routes.tsx",
    ]],
]

def git(repo, *args):
    try:
        p = subprocess.run(["git", "-C", str(repo), *args], capture_output=True,
                           text=True, timeout=10, check=False)
        return p.stdout.strip() if p.returncode == 0 else None
    except (OSError, subprocess.TimeoutExpired):
        return None

def inspect(repo):
    missing = [p for p in REQUIRED if not (repo / p).is_file()]
    package = None
    package_error = None
    try:
        package = json.loads((repo / "package.json").read_text(encoding="utf-8"))
        if not isinstance(package, dict):
            raise ValueError("package.json must contain an object")
    except (OSError, ValueError) as exc:
        package_error = str(exc)
    head = git(repo, "rev-parse", "HEAD")
    return {
        "repo": str(repo), "baseline": BASELINE, "head": head,
        "branch": git(repo, "branch", "--show-current"),
        "working_tree_changes": git(repo, "status", "--short"),
        "baseline_match": head == BASELINE if head else None,
        "missing_entrypoints": missing, "package_error": package_error,
        "npm_scripts": package.get("scripts", {}) if isinstance(package, dict) else {},
        "lesson2_directory_present": (repo / MODULE / "lessons/lesson-2").is_dir(),
        "result": "entrypoints-present" if not missing and not package_error else "inspect-required",
        "limitations": [
            "This is a read-only file check, not a runtime or acceptance test.",
            "A different commit is not a failure: review local changes, never reset automatically.",
            "A present lesson2 directory does not prove lesson2 is implemented.",
        ],
    }

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--repo", type=Path, required=True)
    args = parser.parse_args()
    repo = args.repo.expanduser().resolve()
    if not repo.is_dir():
        print(json.dumps({"error": "Repository directory does not exist", "repo": str(repo)}))
        return 2
    result = inspect(repo)
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0 if result["result"] == "entrypoints-present" else 2

if __name__ == "__main__":
    sys.exit(main())
