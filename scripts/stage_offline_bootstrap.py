#!/usr/bin/env python3
# SPDX-License-Identifier: MIT
"""Offline Bootstrap Bundle Packager & Verifier for Cybertronia Living Node.

Stages a deterministic, SHA-256 verified, zero-secret offline bootstrap bundle
under ``03_VAULT/offline_bootstrap/generations/gen-<NNNN>/`` with atomic pointer
updates and automatic rollback to ``gen-(N-1)`` on integrity failure.

Also exports ``03_VAULT/runtime_state/vmax_hub_manifest.json`` for the Main
Source VPS Hub (KVM563 / 100.110.180.18) to publish signed delta state over
Tailscale HTTP (:8095).
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import shutil
import sqlite3
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

SCHEMA_VERSION = "1.0.0"
NODE_ID = "cybertronia"
NODE_RAM_CEILING_MB = 4096
DEFAULT_KEEP_GENERATIONS = 5

SOURCE_HUB_COORDS: dict[str, Any] = {
    "node_id": "vps_hub_kvm563",
    "host_server": "KVM563",
    "tailscale_ip": "100.110.180.18",
    "public_ip": "162.35.107.134",
    "bifrost_url": "http://100.110.180.18:3001",
    "mesh_url": "http://100.110.180.18:8095",
    "edge_bus_url": "http://100.110.180.18:8096",
    "governor": "HERMES_PRIME",
}

OFFLINE_LLM_DEFAULT: dict[str, str] = {
    "primary": "jev_omega:smollm3-3b-1.58bit",
    "fallback": "ollama:qwen2.5:3b",
    "privacy_airgap": "sir_ghost:ollama-local",
}

# Canonical relative paths staged into every offline bootstrap generation.
CANONICAL_STAGE_FILES: tuple[str, ...] = (
    "03_VAULT/runtime_state/vps_hub_mesh_topology.json",
    "03_VAULT/runtime_state/vps_hermes_prime_latest.json",
    "03_VAULT/runtime_state/vps_worldtree_tether_manifest.json",
    "03_VAULT/runtime_state/boot_snapshot.json",
    "03_VAULT/runtime_state/open_notebook/vkg_nav_index.json",
    "03_VAULT/runtime_state/open_notebook/sir_helios_tissue.json",
    "03_VAULT/training/configs/sovereign_models.json",
)

# Air-gap secret filename guard (SIR_GHOST law: never bundle credential files).
_FORBIDDEN_NAME_RE = re.compile(
    r"(^|[._/-])(secret|token|key|password|credential|storage_state|\.env)($|[._/-])",
    re.IGNORECASE,
)


def _utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def _compute_bundle_digest(files_meta: dict[str, dict[str, Any]]) -> str:
    canonical = json.dumps(
        {k: files_meta[k]["sha256"] for k in sorted(files_meta)},
        sort_keys=True,
        separators=(",", ":"),
    ).encode("utf-8")
    return hashlib.sha256(canonical).hexdigest()


def _is_forbidden_path(rel_path: str) -> bool:
    return bool(_FORBIDDEN_NAME_RE.search(rel_path.replace("\\", "/")))


def _detect_git_sha(home: Path) -> str:
    try:
        res = subprocess.run(
            ["git", "rev-parse", "--short=12", "HEAD"],
            cwd=str(home),
            capture_output=True,
            text=True,
            timeout=5,
            check=False,
        )
        if res.returncode == 0 and res.stdout.strip():
            return res.stdout.strip()
    except Exception:
        pass
    return "offline-local"


def _atomic_write_json(path: Path, payload: dict[str, Any]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(path.suffix + f".tmp.{os.getpid()}")
    tmp.write_text(json.dumps(payload, indent=2, sort_keys=True) + "\n", encoding="utf-8")
    os.replace(tmp, path)


def bootstrap_root(home: Path) -> Path:
    return home / "03_VAULT" / "offline_bootstrap"


def pointer_path(home: Path) -> Path:
    return bootstrap_root(home) / "pointer.json"


def read_pointer(home: Path) -> dict[str, Any] | None:
    ptr = pointer_path(home)
    if not ptr.exists():
        return None
    try:
        return json.loads(ptr.read_text(encoding="utf-8"))
    except Exception:
        return None


def _next_generation_id(gens_dir: Path) -> str:
    highest = 0
    if gens_dir.exists():
        for child in gens_dir.iterdir():
            if child.is_dir() and child.name.startswith("gen-"):
                suffix = child.name[4:]
                if suffix.isdigit():
                    highest = max(highest, int(suffix))
    return f"gen-{highest + 1:04d}"


def _prune_old_generations(
    gens_dir: Path, keep: int, protected: set[str]
) -> list[str]:
    if not gens_dir.exists():
        return []
    gen_dirs = sorted(
        (d for d in gens_dir.iterdir() if d.is_dir() and d.name.startswith("gen-")),
        key=lambda d: d.name,
    )
    removed: list[str] = []
    excess = len(gen_dirs) - max(keep, len(protected))
    for d in gen_dirs:
        if excess <= 0:
            break
        if d.name in protected:
            continue
        shutil.rmtree(d, ignore_errors=True)
        removed.append(d.name)
        excess -= 1
    return removed


def collect_stage_candidates(home: Path, max_crystals: int = 12) -> list[str]:
    """Return sorted relative paths of existing, non-secret files to stage."""
    selected: list[str] = []
    for rel in CANONICAL_STAGE_FILES:
        if _is_forbidden_path(rel):
            continue
        if (home / rel).is_file():
            selected.append(rel)

    crystals_dir = home / "03_VAULT" / "runtime_state" / "open_notebook" / "vkg_crystals"
    if crystals_dir.is_dir():
        crystals = sorted(
            (p for p in crystals_dir.glob("*.json") if p.is_file()),
            key=lambda p: p.stat().st_mtime,
            reverse=True,
        )[:max_crystals]
        for c in crystals:
            rel = c.relative_to(home).as_posix()
            if not _is_forbidden_path(rel) and rel not in selected:
                selected.append(rel)

    return sorted(selected)


def _checkpoint_graphiti_wals(home: Path) -> int:
    """Flush SQLite WAL journals in 03_VAULT/memory/graphiti/ prior to staging."""
    gdir = home / "03_VAULT" / "memory" / "graphiti"
    if not gdir.is_dir():
        return 0
    count = 0
    for db in gdir.glob("*.db"):
        try:
            conn = sqlite3.connect(str(db), timeout=2.0)
            conn.execute("PRAGMA wal_checkpoint(TRUNCATE)")
            conn.close()
            count += 1
        except Exception:
            pass
    return count


def stage_bundle(
    home: Path,
    *,
    source_hub_sha: str | None = None,
    keep_generations: int = DEFAULT_KEEP_GENERATIONS,
    extra_files: list[str] | None = None,
) -> dict[str, Any]:
    """Stage a new immutable offline bootstrap generation and atomically promote it."""
    candidates = collect_stage_candidates(home)
    for rel in extra_files or []:
        norm = rel.replace("\\", "/")
        if _is_forbidden_path(norm):
            raise ValueError(f"Refused to stage forbidden secret-like path: {norm}")
        if (home / norm).is_file() and norm not in candidates:
            candidates.append(norm)
    candidates.sort()
    checkpointed_wals = _checkpoint_graphiti_wals(home)

    root = bootstrap_root(home)
    gens_dir = root / "generations"
    gens_dir.mkdir(parents=True, exist_ok=True)

    gen_id = _next_generation_id(gens_dir)
    gen_dir = gens_dir / gen_id
    payload_dir = gen_dir / "payload"
    payload_dir.mkdir(parents=True, exist_ok=True)

    files_meta: dict[str, dict[str, Any]] = {}
    for rel in candidates:
        src = home / rel
        dst = payload_dir / rel
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(src, dst)
        files_meta[rel] = {
            "sha256": _sha256_file(dst),
            "bytes": dst.stat().st_size,
        }

    manifest: dict[str, Any] = {
        "schema_version": SCHEMA_VERSION,
        "generation": gen_id,
        "node_id": NODE_ID,
        "ram_ceiling_mb": NODE_RAM_CEILING_MB,
        "source_hub": SOURCE_HUB_COORDS,
        "source_hub_sha": source_hub_sha or _detect_git_sha(home),
        "offline_llm_default": OFFLINE_LLM_DEFAULT,
        "created_utc": _utc_now(),
        "secret_values_serialized": False,
        "file_count": len(files_meta),
        "total_bytes": sum(m["bytes"] for m in files_meta.values()),
        "files": files_meta,
        "bundle_sha256": _compute_bundle_digest(files_meta),
    }
    _atomic_write_json(gen_dir / "manifest.json", manifest)

    prior = read_pointer(home) or {}
    prev_gen = prior.get("current") if prior.get("current") != gen_id else prior.get("previous")
    new_pointer: dict[str, Any] = {
        "schema_version": SCHEMA_VERSION,
        "current": gen_id,
        "previous": prev_gen,
        "bundle_sha256": manifest["bundle_sha256"],
        "source_hub_sha": manifest["source_hub_sha"],
        "updated_utc": _utc_now(),
    }
    _atomic_write_json(pointer_path(home), new_pointer)

    protected = {g for g in (gen_id, prev_gen) if g}
    pruned = _prune_old_generations(gens_dir, keep_generations, protected)

    return {
        "ok": True,
        "generation": gen_id,
        "previous": prev_gen,
        "file_count": manifest["file_count"],
        "total_bytes": manifest["total_bytes"],
        "bundle_sha256": manifest["bundle_sha256"],
        "source_hub_sha": manifest["source_hub_sha"],
        "checkpointed_wals": checkpointed_wals,
        "pruned": pruned,
        "manifest_path": str(gen_dir / "manifest.json"),
    }


def _verify_generation(home: Path, gen_id: str) -> tuple[bool, list[str], dict[str, Any] | None]:
    gen_dir = bootstrap_root(home) / "generations" / gen_id
    manifest_file = gen_dir / "manifest.json"
    if not manifest_file.is_file():
        return False, [f"missing manifest.json for {gen_id}"], None

    try:
        manifest = json.loads(manifest_file.read_text(encoding="utf-8"))
    except Exception as exc:
        return False, [f"invalid manifest JSON for {gen_id}: {exc}"], None

    errors: list[str] = []
    if manifest.get("secret_values_serialized") is not False:
        errors.append("secret_values_serialized must be false")

    files_meta = manifest.get("files")
    if not isinstance(files_meta, dict):
        return False, ["manifest.files must be an object"], manifest

    expected_bundle = _compute_bundle_digest(files_meta)
    if manifest.get("bundle_sha256") != expected_bundle:
        errors.append(
            f"bundle_sha256 mismatch: manifest={manifest.get('bundle_sha256')} computed={expected_bundle}"
        )

    payload_dir = gen_dir / "payload"
    for rel, meta in files_meta.items():
        if _is_forbidden_path(rel):
            errors.append(f"forbidden secret-like path in manifest: {rel}")
            continue
        target = payload_dir / rel
        if not target.is_file():
            errors.append(f"missing payload file: {rel}")
            continue
        actual_sha = _sha256_file(target)
        if actual_sha != meta.get("sha256"):
            errors.append(f"checksum mismatch for {rel}")

    return (len(errors) == 0), errors, manifest


def verify_bundle(
    home: Path,
    *,
    generation: str | None = None,
    auto_rollback: bool = True,
) -> dict[str, Any]:
    """Verify the active (or specified) offline bundle, with optional rollback to previous."""
    ptr = read_pointer(home)
    if generation is None:
        if not ptr or not ptr.get("current"):
            return {
                "ok": False,
                "generation": None,
                "rolled_back": False,
                "errors": ["no offline bootstrap pointer found — run stage_offline_bootstrap.py --stage"],
            }
        target_gen = ptr["current"]
    else:
        target_gen = generation

    ok, errors, manifest = _verify_generation(home, target_gen)
    if ok and manifest is not None:
        return {
            "ok": True,
            "generation": target_gen,
            "rolled_back": False,
            "file_count": manifest.get("file_count", 0),
            "bundle_sha256": manifest.get("bundle_sha256"),
            "source_hub_sha": manifest.get("source_hub_sha"),
            "ram_ceiling_mb": manifest.get("ram_ceiling_mb", NODE_RAM_CEILING_MB),
            "errors": [],
        }

    # Attempt atomic rollback to previous known-good generation.
    prev_gen = (ptr or {}).get("previous") if generation is None else None
    if auto_rollback and prev_gen and prev_gen != target_gen:
        prev_ok, prev_errors, prev_manifest = _verify_generation(home, prev_gen)
        if prev_ok and prev_manifest is not None:
            rolled_ptr = {
                "schema_version": SCHEMA_VERSION,
                "current": prev_gen,
                "previous": None,
                "rolled_back_from": target_gen,
                "rollback_reason": "; ".join(errors[:3]),
                "bundle_sha256": prev_manifest["bundle_sha256"],
                "source_hub_sha": prev_manifest["source_hub_sha"],
                "updated_utc": _utc_now(),
            }
            _atomic_write_json(pointer_path(home), rolled_ptr)
            return {
                "ok": True,
                "generation": prev_gen,
                "rolled_back": True,
                "rolled_back_from": target_gen,
                "file_count": prev_manifest.get("file_count", 0),
                "bundle_sha256": prev_manifest.get("bundle_sha256"),
                "source_hub_sha": prev_manifest.get("source_hub_sha"),
                "ram_ceiling_mb": prev_manifest.get("ram_ceiling_mb", NODE_RAM_CEILING_MB),
                "errors": errors,
            }
        errors.extend(f"rollback({prev_gen}): {e}" for e in prev_errors)

    return {
        "ok": False,
        "generation": target_gen,
        "rolled_back": False,
        "errors": errors,
    }


def export_hub_manifest(home: Path) -> dict[str, Any]:
    """Export a zero-secret Main Source VPS Hub manifest for delta reconciliation."""
    candidates = collect_stage_candidates(home)
    files_meta: dict[str, dict[str, Any]] = {}
    for rel in candidates:
        p = home / rel
        files_meta[rel] = {
            "sha256": _sha256_file(p),
            "bytes": p.stat().st_size,
        }

    hub_manifest: dict[str, Any] = {
        "schema_version": SCHEMA_VERSION,
        "hub_node_id": SOURCE_HUB_COORDS["node_id"],
        "hub_tailscale_ip": SOURCE_HUB_COORDS["tailscale_ip"],
        "hub_endpoints": {
            "bifrost_gateway": SOURCE_HUB_COORDS["bifrost_url"],
            "mesh_bridge": SOURCE_HUB_COORDS["mesh_url"],
            "edge_bus": SOURCE_HUB_COORDS["edge_bus_url"],
            "bootstrap_manifest": f"{SOURCE_HUB_COORDS['mesh_url']}/api/v1/bootstrap/manifest",
        },
        "source_hub_sha": _detect_git_sha(home),
        "generated_utc": _utc_now(),
        "secret_values_serialized": False,
        "file_count": len(files_meta),
        "bundle_sha256": _compute_bundle_digest(files_meta),
        "files": files_meta,
    }
    out_path = home / "03_VAULT" / "runtime_state" / "vmax_hub_manifest.json"
    _atomic_write_json(out_path, hub_manifest)
    return {
        "ok": True,
        "manifest_path": str(out_path),
        "file_count": hub_manifest["file_count"],
        "bundle_sha256": hub_manifest["bundle_sha256"],
        "source_hub_sha": hub_manifest["source_hub_sha"],
    }


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(
        prog="stage_offline_bootstrap",
        description="Stage, verify, and export Camelot-OS offline bootstrap bundles.",
    )
    ap.add_argument("--home", default=str(Path(__file__).resolve().parent.parent))
    ap.add_argument("--stage", action="store_true", help="Stage a new offline bootstrap generation")
    ap.add_argument("--verify", action="store_true", help="Verify current offline bootstrap generation")
    ap.add_argument("--no-rollback", action="store_true", help="Disable automatic rollback on verify failure")
    ap.add_argument("--export-hub-manifest", action="store_true", help="Export vmax_hub_manifest.json")
    ap.add_argument("--json", action="store_true", help="Emit JSON output")
    args = ap.parse_args(argv)

    home = Path(args.home).resolve()
    if not (args.stage or args.verify or args.export_hub_manifest):
        args.stage = True

    results: dict[str, Any] = {}
    exit_code = 0

    if args.stage:
        results["stage"] = stage_bundle(home)
    if args.verify:
        v = verify_bundle(home, auto_rollback=not args.no_rollback)
        results["verify"] = v
        if not v["ok"]:
            exit_code = 1
    if args.export_hub_manifest:
        results["hub_manifest"] = export_hub_manifest(home)

    if args.json:
        print(json.dumps(results, indent=2))
    else:
        for k, v in results.items():
            status = "OK" if v.get("ok") else "FAIL"
            print(f"[OFFLINE_BOOTSTRAP:{k.upper()}] {status} -> {json.dumps(v)}")
    return exit_code


if __name__ == "__main__":
    sys.exit(main())
