"""Publish the handbook exactly as tracked in a reviewed project-silt/silt commit."""
import argparse
import hashlib
import io
import json
import re
import stat
import subprocess
from pathlib import Path
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parent.parent
OUTPUT = ROOT / "docs"
RECORD = ROOT / "handbook-source.json"


def git(checkout, *args):
    return subprocess.check_output(["git", "-C", str(checkout), *args])


def signature(files):
    digest = hashlib.sha256()
    for name, content in sorted(files.items()):
        digest.update(name.encode("utf-8") + b"\0" + hashlib.sha256(content).digest())
    return digest.hexdigest()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("checkout", type=Path)
    parser.add_argument("commit", help="full SHA of the reviewed chain commit")
    args = parser.parse_args()
    if not re.fullmatch(r"[a-f0-9]{40}", args.commit):
        parser.error("supply the full commit SHA")
    commit = git(args.checkout, "rev-parse", "--verify", args.commit + "^{commit}").decode().strip()
    if commit != args.commit:
        parser.error("the object is not the indicated chain commit")
    tree = git(args.checkout, "rev-parse", commit + ":docs/site").decode().strip()
    archive = git(args.checkout, "archive", "--format=zip", tree)
    files = {}
    with ZipFile(io.BytesIO(archive)) as package:
        for entry in package.infolist():
            name = entry.filename
            if (not re.fullmatch(r"[A-Za-z0-9_-]+\.(html|js|css|svg|png|txt)", name)
                    or stat.S_ISLNK(entry.external_attr >> 16) or name in files):
                raise ValueError("unexpected handbook entry: " + name)
            files[name] = package.read(entry)
    required = {"index.html", "bittensor-pilot.html", "browser-wallet.html", "review.html",
                "litepaper.html", "notices.html", "docs.css", "docs.js", "search-index.js", "theme.js"}
    if not required.issubset(files):
        raise ValueError("incomplete handbook snapshot")
    if OUTPUT.is_symlink() or RECORD.is_symlink():
        raise ValueError("unexpected symbolic link at the publication destination")
    OUTPUT.mkdir(exist_ok=True)
    existing = {}
    for f in OUTPUT.iterdir():
        if f.is_symlink() or not f.is_file():
            raise ValueError("unexpected existing entry in docs/")
        existing[f.name] = f.read_bytes()
    if existing or RECORD.exists():
        previous = json.loads(RECORD.read_text())
        old_signature = signature(existing)
        if old_signature != previous["files_sha256"]:
            raise ValueError("local handbook differs from its recorded snapshot; review or restore it first")
    for name, content in files.items():
        if existing.get(name) != content:
            (OUTPUT / name).write_bytes(content)
    for name in sorted(existing.keys() - files.keys()):
        (OUTPUT / name).unlink()
    record = {"repository": "https://github.com/project-silt/silt", "commit": commit,
              "source_path": "docs/site", "tree": tree, "file_count": len(files),
              "files_sha256": signature(files)}
    RECORD.write_text(json.dumps(record, indent=2) + "\n")
    print(f"Copied {len(files)} verified files from {commit}.")


if __name__ == "__main__":
    main()
