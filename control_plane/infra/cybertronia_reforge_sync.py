#!/usr/bin/env python3
# SPDX-License-Identifier: MIT
"""Dynamic Reforge Reconciler: Cybertronia Living Node <-> Main Source VPS Hub.

Probes KVM563 over Tailscale HTTP. When unreachable it transitions to ISLAND_MODE from
the SHA-256 verified offline bootstrap bundle. When online it pulls the signed delta
manifest, verifies the Merlin Crucible, atomically promotes the new generation
(keeping gen-N-1) and drains the offline outbox.

The 5-Gate Merlin Crucible, the provenance digest, the delta diff and the outbox parse
are native in `crates/camelot-reforge`; `hub_transport` owns the wire; this module owns
the reconciliation state machine, the bootstrap-module glue and the CLI.
"""

from __future__ import annotations

import argparse
import hashlib
import importlib.util
import json
import os
import shutil
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from control_plane.infra.hub_transport import (
    DEFAULT_HUB_BIFROST_URL,
    DEFAULT_HUB_MESH_URL,
    drain_offline_outbox,
    probe_hub,
)
from control_plane.infra.hub_transport import (
    http_request as _http,
)
from control_plane.infra.native_core import call_native

REPO_ROOT = Path(__file__).resolve().parents[2]


def _core(op: str, **payload: Any) -> dict[str, Any]:
    """Run one native reforge operation over the stdin/stdout contract."""
    return call_native(REPO_ROOT, "camelot-reforge", "REFORGE_BIN", op, **payload)


def _load_bootstrap_module(home: Path):
    script = home / "scripts" / "stage_offline_bootstrap.py"
    spec = importlib.util.spec_from_file_location("stage_offline_bootstrap", script)
    if spec is None or spec.loader is None:
        raise RuntimeError(f"Unable to load {script}")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def merlin_crucible_gate(manifest: dict[str, Any], boot_mod: Any) -> tuple[bool, list[str]]:
    """5-Gate Merlin Crucible verification of an incoming Hub manifest."""
    files = manifest.get("files") if isinstance(manifest.get("files"), dict) else {}
    secret_paths = [str(rel).replace("\\", "/") for rel in files if boot_mod._is_forbidden_path(str(rel))]
    result = _core("crucible_gate", manifest=manifest, secret_paths=secret_paths)
    return bool(result["ok"]), list(result["errors"])


def _load_local_manifest(home: Path, boot_mod: Any) -> dict[str, Any]:
    current = (boot_mod.read_pointer(home) or {}).get("current")
    manifest_file = boot_mod.bootstrap_root(home) / "generations" / str(current) / "manifest.json"
    if not current or not manifest_file.is_file():
        return {}
    try:
        return json.loads(manifest_file.read_text(encoding="utf-8"))
    except Exception:
        return {}


def reconcile_once(
    home: Path, *, offline: bool = False, bifrost_url: str = DEFAULT_HUB_BIFROST_URL,
    mesh_url: str = DEFAULT_HUB_MESH_URL, hub_manifest_path: Path | None = None,
    hub_root_dir: Path | None = None,
) -> dict[str, Any]:
    """Execute one reconciliation cycle between Cybertronia and the Main Source VPS Hub."""
    boot = _load_bootstrap_module(home)
    receipt_path = home / "03_VAULT" / "runtime_state" / "cybertronia_reforge_latest.json"

    def _write(state: str, ok: bool, **fields: Any) -> dict[str, Any]:
        receipt = {"state": state, "ok": ok, **fields, "secret_values_serialized": False,
                   "timestamp_utc": datetime.now(timezone.utc).isoformat()}
        boot._atomic_write_json(receipt_path, receipt)
        return receipt

    local = boot.verify_bundle(home, auto_rollback=True)
    if not local.get("ok") and boot.read_pointer(home) is None:
        boot.stage_bundle(home)
        local = boot.verify_bundle(home, auto_rollback=True)
    if offline:
        return _write("ISLAND_MODE", bool(local.get("ok")), local_bundle=local,
                      hub_probe={"online": False, "reason": "explicit --offline"})

    if hub_manifest_path is not None:
        hub_probe = {"online": True, "mode": "local_manifest_drill", "path": str(hub_manifest_path)}
        remote_manifest = json.loads(hub_manifest_path.read_text(encoding="utf-8"))
    else:
        hub_probe = probe_hub(bifrost_url=bifrost_url, mesh_url=mesh_url)
        if not hub_probe["online"]:
            return _write("ISLAND_MODE", bool(local.get("ok")), local_bundle=local, hub_probe=hub_probe)
        code, body = _http(f"{mesh_url.rstrip('/')}/api/v1/bootstrap/manifest", timeout_s=3.0)
        if code != 200 or not body:
            return _write("HUB_ONLINE_NO_MANIFEST", bool(local.get("ok")), local_bundle=local,
                          hub_probe=hub_probe, manifest_http_status=code,
                          outbox=drain_offline_outbox(home, mesh_url=mesh_url))
        remote_manifest = json.loads(body.decode("utf-8"))

    gate_ok, gate_errors = merlin_crucible_gate(remote_manifest, boot)
    if not gate_ok:
        return _write("CRUCIBLE_REJECTED", False, crucible_errors=gate_errors,
                      local_bundle=local, hub_probe=hub_probe)

    remote_files = remote_manifest.get("files", {})
    deltas = _core("delta_paths", local_files=_load_local_manifest(home, boot).get("files", {}),
                   remote_files=remote_files)["paths"]
    drill = hub_manifest_path is not None
    if not deltas:
        return _write("IN_SYNC", True, delta_count=0, local_bundle=local, hub_probe=hub_probe,
                      outbox=drain_offline_outbox(home, mesh_url=mesh_url, dry_run=drill))

    staging = boot.bootstrap_root(home) / "staging_delta"
    shutil.rmtree(staging, ignore_errors=True)
    staging.mkdir(parents=True, exist_ok=True)
    pulled: list[str] = []
    for rel in deltas:
        destination = staging / rel
        destination.parent.mkdir(parents=True, exist_ok=True)
        if hub_root_dir is not None:
            source = hub_root_dir / rel
            if not source.is_file():
                shutil.rmtree(staging, ignore_errors=True)
                return {"state": "DELTA_FETCH_FAILED", "ok": False,
                        "error": f"missing source file in hub_root_dir: {rel}"}
            shutil.copy2(source, destination)
        else:
            code, data = _http(f"{mesh_url.rstrip('/')}/api/v1/bootstrap/file?path={rel}", timeout_s=5.0)
            if code != 200:
                shutil.rmtree(staging, ignore_errors=True)
                return {"state": "DELTA_FETCH_FAILED", "ok": False, "error": f"HTTP {code} fetching {rel}"}
            destination.write_bytes(data)
        if hashlib.sha256(destination.read_bytes()).hexdigest() != remote_files[rel]["sha256"]:
            shutil.rmtree(staging, ignore_errors=True)
            return {"state": "DELTA_CHECKSUM_MISMATCH", "ok": False, "error": f"SHA-256 mismatch for {rel}"}
        pulled.append(rel)

    for rel in pulled:
        target = home / rel
        target.parent.mkdir(parents=True, exist_ok=True)
        tmp = target.with_suffix(target.suffix + f".reforge.{os.getpid()}")
        shutil.copy2(staging / rel, tmp)
        os.replace(tmp, target)
    shutil.rmtree(staging, ignore_errors=True)
    staged = boot.stage_bundle(home, source_hub_sha=remote_manifest.get("source_hub_sha"), extra_files=pulled)
    verified = boot.verify_bundle(home, auto_rollback=True)
    return _write("REFORGED", bool(verified.get("ok")), delta_count=len(pulled), delta_files=pulled,
                  staged=staged, local_bundle=verified, hub_probe=hub_probe,
                  outbox=drain_offline_outbox(home, mesh_url=mesh_url, dry_run=drill))


def _report(res: dict[str, Any]) -> str:
    return f"[CYBERTRONIA_REFORGE] state={res.get('state')} ok={res.get('ok')} delta={res.get('delta_count', 0)}"


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(prog="cybertronia_reforge_sync",
                                 description="Dynamic Reforge Reconciler (Cybertronia <-> KVM563 VPS Hub).")
    ap.add_argument("--home", default=str(REPO_ROOT))
    ap.add_argument("--once", action="store_true", help="Run a single cycle and exit")
    ap.add_argument("--daemon", action="store_true", help="Run periodic reconciliation loop")
    ap.add_argument("--interval", type=int, default=900, help="Daemon interval in seconds")
    ap.add_argument("--offline", action="store_true", help="Force ISLAND_MODE without network probes")
    ap.add_argument("--hub-manifest", default="", help="Local/mock Hub manifest path for drills")
    ap.add_argument("--hub-root", default="", help="Local/mock Hub source directory for delta drills")
    ap.add_argument("--json", action="store_true", help="Emit JSON receipt")
    args = ap.parse_args(argv)
    home = Path(args.home).resolve()

    if args.daemon:
        try:
            while True:
                res = reconcile_once(home, offline=args.offline)
                print(f"{res.get('timestamp_utc')} {_report(res)}", flush=True)
                time.sleep(max(30, int(args.interval)))
        except KeyboardInterrupt:
            return 0

    res = reconcile_once(
        home, offline=args.offline,
        hub_manifest_path=Path(args.hub_manifest).resolve() if args.hub_manifest else None,
        hub_root_dir=Path(args.hub_root).resolve() if args.hub_root else None)
    print(json.dumps(res, indent=2) if args.json else _report(res))
    return 0 if res.get("ok") else 1


if __name__ == "__main__":
    sys.exit(main())
