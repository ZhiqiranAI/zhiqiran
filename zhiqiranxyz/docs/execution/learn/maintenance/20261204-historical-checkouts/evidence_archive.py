"""Locate historical evidence by its original path or SHA-256, or verify the archive."""
import argparse
import hashlib
import json
import os
from pathlib import Path, PurePosixPath
import posixpath
import re
import shutil
import sqlite3
import sys


def file_digest(path):
    h = hashlib.sha256()
    with path.open("rb") as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b""):
            h.update(block)
    return h.hexdigest()


def object_file(archive, digest):
    if not re.fullmatch("[0-9a-f]{64}", digest):
        raise ValueError("Invalid SHA-256")
    return archive / "objects" / digest[:2] / digest[2:]


def checked_object(archive, digest):
    path = object_file(archive, digest)
    if path.is_symlink() or file_digest(path) != digest:
        raise ValueError(f"Object checksum mismatch: {digest}")
    return path


def original_path(db, value):
    value = value.removeprefix("file://")
    old = db.execute("SELECT value FROM meta WHERE key='original_project_root'").fetchone()[0]
    value = posixpath.normpath(value.removeprefix(old + "/"))
    for alias, target in db.execute("SELECT alias,target FROM aliases ORDER BY length(alias) DESC"):
        if value == alias or value.startswith(alias + "/"):
            return target + value[len(alias):]
    return value


def path_hash(db, value, receipt=None, expected=None):
    name = original_path(db, value)
    if receipt:
        rows = db.execute(
            "SELECT DISTINCT sha256,expected FROM refs WHERE source=? AND (spelling=? OR target=?) AND sha256!=''",
            (original_path(db, receipt), value, name),
        ).fetchall()
        choices = {digest for digest, declared in rows if declared} or {digest for digest, _ in rows}
        if expected:
            choices &= {expected}
        if len(choices) != 1:
            raise ValueError(f"Receipt has {len(choices)} matching digests for {value}")
        return choices.pop()
    if re.fullmatch("[0-9a-fA-F]{64}", value):
        name = value.lower()
        row = db.execute("SELECT sha256 FROM objects WHERE sha256=?", (name,)).fetchone()
    else:
        row = db.execute("SELECT sha256 FROM paths WHERE path=? AND kind='file'", (name,)).fetchone()
        if not row:
            row = db.execute("SELECT sha256 FROM records WHERE path=?", (name,)).fetchone()
    if not row or (expected and row[0] != expected):
        raise ValueError(f"No file with the requested path and checksum: {value}")
    return row[0]


def verify(archive, db):
    seal = json.loads((archive / "seal.json").read_text())
    for name in ("baseline", "receipts", "summary"):
        if file_digest(archive / (name + ".json")) != seal[name + "_sha256"]:
            raise ValueError(f"Manifest checksum mismatch: {name}")
    baseline = json.loads((archive / "baseline.json").read_text())
    expected_roots = {
        item["path"] + "/" + name: (value["files"], value["bytes"], value["tree_sha256"])
        for item in baseline for name, value in item["preserved"].items()
    }
    indexed_roots = {p: (n, b, h) for p, n, b, h in db.execute("SELECT path,files,bytes,tree_sha256 FROM roots")}
    if indexed_roots != expected_roots:
        raise ValueError("Index disagrees with the original checkout inventory")
    if db.execute("PRAGMA integrity_check").fetchall() != [("ok",)]:
        raise ValueError("SQLite index integrity check failed")
    if db.execute("PRAGMA foreign_key_check").fetchone():
        raise ValueError("Invalid index relationship")
    for digest, size in db.execute("SELECT sha256,bytes FROM objects"):
        if checked_object(archive, digest).stat().st_size != size:
            raise ValueError(f"Size mismatch: {digest}")

    count = 0
    for root, expected_count, expected_size, expected_hash in db.execute(
        "SELECT path,files,bytes,tree_sha256 FROM roots"
    ):
        rows = db.execute(
            "SELECT p.path,p.kind,p.mode,p.sha256,p.link,o.bytes FROM paths p "
            "LEFT JOIN objects o ON o.sha256=p.sha256 WHERE p.root=?", (root,)
        ).fetchall()
        tree = hashlib.sha256()
        size = files = 0
        for path, kind, mode, digest, link, length in sorted(rows, key=lambda r: PurePosixPath(r[0]).parts):
            if path != root and not path.startswith(root + "/"):
                raise ValueError(f"Path outside recorded tree: {path}")
            rel = "." + path[len(root):]
            tree.update(rel.encode() + b"\0" + str(mode).encode() + b"\0")
            if kind == "file":
                tree.update(str(length).encode() + b"\0" + bytes.fromhex(digest))
                files += 1
                size += length
            elif kind == "link":
                tree.update(os.fsencode(link) + b"\0")
                files += 1
            elif kind != "dir":
                raise ValueError(f"Unknown path type: {path}")
        if (files, size, tree.hexdigest()) != (expected_count, expected_size, expected_hash):
            raise ValueError(f"Original tree checksum mismatch: {root}")
        count += files
    broken = db.execute(
        "SELECT source,target FROM refs r WHERE "
        "(r.expected!='' AND r.expected!=r.sha256) OR "
        "(r.sha256!='' AND NOT EXISTS(SELECT 1 FROM objects o WHERE o.sha256=r.sha256)) LIMIT 1"
    ).fetchone()
    if broken:
        raise ValueError(f"Unverified receipt reference: {broken}")
    if db.execute("SELECT 1 FROM missing LIMIT 1").fetchone():
        raise ValueError("Unresolved file reference")
    receipts = db.execute(
        "SELECT r.path,r.sha256,d.sha256 FROM records r JOIN documents d ON d.path=r.path "
        "WHERE d.category='receipt'"
    ).fetchall()
    for path, digest, measured in receipts:
        if digest != measured or path_hash(db, path) != digest:
            raise ValueError(f"Receipt checksum mismatch: {path}")
    for source, spelling, expected in db.execute("SELECT source,spelling,expected FROM receipt_pairs"):
        if path_hash(db, spelling, source, expected) != expected:
            raise ValueError(f"Unresolved receipt attachment: {source} {spelling}")
    for source, target, label, code, log, log_hash in db.execute("SELECT * FROM failed_outputs"):
        receipt = json.loads(object_file(archive, path_hash(db, source)).read_bytes())
        matching = [c for c in receipt["commands"] if c["label"] == label and c["exit"] == code
                    and any(target in str(argument) for argument in c["command"])]
        if receipt["result"] != "FAIL" or not code or not matching or path_hash(db, log) != log_hash:
            raise ValueError(f"Failed command lost its receipt or log: {source}")
    print(f"Verified {count} original file entries, {len(receipts)} receipts and all indexed objects.")


def restore(archive, db, value, destination):
    name = original_path(db, value)
    # The slash range includes descendants regardless of SQL wildcard characters in filenames.
    rows = db.execute(
        "SELECT path,kind,mode,sha256 FROM paths WHERE path=? OR (path>=? AND path<?) ORDER BY path",
        (name, name + "/", name + "0"),
    ).fetchall()
    if not rows:
        raise ValueError(f"Unknown original path or directory: {value}")
    if destination.exists() or destination.is_symlink():
        raise ValueError(f"Destination already exists: {destination}")
    directories = []
    for path, kind, mode, digest in rows:
        relative = PurePosixPath(path).relative_to(name)
        if ".." in relative.parts:
            raise ValueError(f"Unsafe path: {path}")
        target = destination.joinpath(*relative.parts)
        if kind == "dir":
            target.mkdir(mode=0o700, parents=True, exist_ok=False)
            directories.append((target, mode))
        elif kind == "file":
            target.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
            source = checked_object(archive, digest)
            with target.open("xb") as writer, source.open("rb") as reader:
                os.chmod(target, 0o600)
                shutil.copyfileobj(reader, writer)
            target.chmod(mode & 0o777)
        else:
            raise ValueError(f"Cannot materialize file type {kind}: {path}")
    for directory, mode in reversed(directories):
        directory.chmod(mode & 0o777)
    print(destination)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    local = Path(__file__).resolve().parent
    default = local if (local / "seal.json").is_file() else Path(".artifacts/acceptance-archive-20261204")
    parser.add_argument("--archive", type=Path, default=default)
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser("verify")
    locate = commands.add_parser("locate")
    locate.add_argument("path_or_sha256")
    locate.add_argument("--receipt", help="Original receipt path when resolving a relative reference")
    locate.add_argument("--sha256", help="Also require this expected SHA-256")
    export = commands.add_parser("restore")
    export.add_argument("path")
    export.add_argument("destination", type=Path)
    links = commands.add_parser("references")
    links.add_argument("path", help="Original path of a receipt or other referencing document")
    inventory = commands.add_parser("inventory")
    inventory.add_argument("path_or_sha256", help="Find equivalent originals and their reference counts")
    args = parser.parse_args()
    archive = args.archive.resolve()
    index = archive / "index.sqlite3"
    seal = json.loads((archive / "seal.json").read_text())
    if file_digest(index) != seal["index_sha256"]:
        raise ValueError("Index checksum mismatch")
    with sqlite3.connect(index.as_uri() + "?mode=ro", uri=True) as db:
        if args.command == "verify":
            verify(archive, db)
        elif args.command == "locate":
            digest = path_hash(db, args.path_or_sha256, args.receipt, args.sha256)
            print(checked_object(archive, digest))
        elif args.command == "restore":
            restore(archive, db, args.path, args.destination)
        elif args.command == "inventory":
            digest = path_hash(db, args.path_or_sha256)
            rows = db.execute(
                "SELECT path,copies,path_sources,declared_digest_sources FROM original_inventory WHERE sha256=?",
                (digest,),
            )
            for path, copies, path_sources, digest_sources in rows:
                print(json.dumps(dict(path=path, sha256=digest, copies=copies, path_sources=path_sources,
                                      declared_digest_sources=digest_sources), ensure_ascii=False))
        else:
            rows = db.execute(
                "SELECT spelling,target,expected,sha256,method FROM refs WHERE source=? ORDER BY target",
                (original_path(db, args.path),),
            )
            for spelling, target, expected, digest, method in rows:
                print(json.dumps(dict(spelling=spelling, target=target, expected=expected,
                                      sha256=digest, method=method), ensure_ascii=False))


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError, sqlite3.Error) as error:
        sys.exit(str(error))
