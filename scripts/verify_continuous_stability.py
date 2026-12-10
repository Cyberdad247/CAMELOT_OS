#!/usr/bin/env python3
# SPDX-License-Identifier: MIT
"""Camelot-OS Continuous Stability Verification Harness.

Runs deterministic end-to-end stability gates across:
  1. Offline bootstrap bundle integrity (gen-N SHA-256)
  2. Pytest regression suites (offline bootstrap, HTTP reforge, CloudBrain, Vercel parity)
  3. Live Excalibur CMD :3010 Tailscale HTTPS (/hybrid COOP/COEP, /api/htmx/*, offline SVG QR, 200->410 nonce burn)
  4. Hybrid engine JS syntax check
  5. Provenance ledger read-only audit

Writes a machine-readable receipt to 03_VAULT/runtime_state/continuous_stability_latest.json.
"""

from __future__ import annotations

import hashlib
import json
import os
import re
import shutil
import ssl
import subprocess
import sys
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

REPO_ROOT = Path(__file__).resolve().parent.parent
PYTHON = str(REPO_ROOT / ".venv" / "Scripts" / "python.exe")
EXCALIBUR_BASE = "https://cybertronia.tailcd0c29.ts.net:3010"


def _ssl_ctx() -> ssl.SSLContext:
    ctx = ssl.create_default_context()
    ctx.check_hostname = False
    ctx.verify_mode = ssl.CERT_NONE
    return ctx


def _http_req(
    url: str,
    *,
    method: str = "GET",
    headers: dict[str, str] | None = None,
    data: bytes | None = None,
    timeout: float = 4.0,
) -> tuple[int, dict[str, str], str]:
    req = urllib.request.Request(url, data=data, headers=headers or {}, method=method)
    try:
        with urllib.request.urlopen(req, timeout=timeout, context=_ssl_ctx()) as resp:
            hdrs = {k.lower(): v for k, v in resp.headers.items()}
            return int(resp.status), hdrs, resp.read().decode("utf-8", errors="replace")
    except urllib.error.HTTPError as exc:
        return int(exc.code), {}, exc.read().decode("utf-8", errors="replace")
    except Exception as exc:
        return 0, {}, str(exc)


def gate_offline_bundle() -> dict[str, Any]:
    res = subprocess.run(
        [PYTHON, "scripts/stage_offline_bootstrap.py", "--verify", "--json"],
        cwd=str(REPO_ROOT),
        capture_output=True,
        text=True,
        timeout=15,
        check=False,
    )
    ok = res.returncode == 0
    payload = {}
    try:
        payload = json.loads(res.stdout).get("verify", {})
    except Exception:
        pass
    return {
        "ok": ok and bool(payload.get("ok")),
        "generation": payload.get("generation"),
        "file_count": payload.get("file_count"),
        "ram_ceiling_mb": payload.get("ram_ceiling_mb"),
    }


def gate_pytest_suites() -> dict[str, Any]:
    try:
        res = subprocess.run(
            [
                PYTHON, "-m", "pytest", "-p", "no:langsmith",
                "tests/test_offline_bootstrap_reforge.py",
                "tests/test_cloudbrain_and_qr_stability.py",
                "tests/test_polyglot_vulkan_engine.py",
                "tests/test_scalability_wave1.py",
                "tests/test_agent_native_assimilation.py",
                "tests/test_quarterly_stability_watchtower.py",
                "-q",
            ],
            cwd=str(REPO_ROOT),
            capture_output=True,
            text=True,
            timeout=120,
            check=False,
        )
    except subprocess.TimeoutExpired:
        return {"ok": False, "summary": "pytest timed out after 120s"}
    summary_line = ""
    for line in reversed(res.stdout.splitlines()):
        if line.strip():
            summary_line = line.strip()
            break
    return {
        "ok": res.returncode == 0,
        "summary": summary_line or res.stderr.strip()[:200],
    }


def gate_live_excalibur_hybrid_and_qr() -> dict[str, Any]:
    c_hyb, h_hyb, _ = _http_req(f"{EXCALIBUR_BASE}/hybrid")
    coop_ok = h_hyb.get("cross-origin-opener-policy") == "same-origin"
    coep_ok = h_hyb.get("cross-origin-embedder-policy") == "credentialless"

    c_hud, _, b_hud = _http_req(f"{EXCALIBUR_BASE}/api/htmx/hud")
    c_rune, _, b_rune = _http_req(
        f"{EXCALIBUR_BASE}/api/htmx/rune",
        method="POST",
        headers={"Content-Type": "application/x-www-form-urlencoded"},
        data=urllib.parse.urlencode({"rune": "//REFORGE"}).encode("utf-8"),
    )

    c_qr, _, b_qr = _http_req(
        f"{EXCALIBUR_BASE}/api/pill/new",
        method="POST",
        headers={"Content-Type": "application/x-www-form-urlencoded", "HX-Request": "true"},
        data=urllib.parse.urlencode({"node": "stability-check", "platform": "termux"}).encode("utf-8"),
    )
    inline_svg_ok = ("<svg " in b_qr) and ("qrserver.com" not in b_qr)

    # Single-use nonce burn check (200 -> 410)
    c_new, _, b_new = _http_req(f"{EXCALIBUR_BASE}/api/pill/new?node=burn-probe&platform=termux")
    first_code, replay_code = 0, 0
    if c_new == 200:
        install_url = json.loads(b_new).get("pill", {}).get("install_url", "")
        if install_url:
            first_code, _, _ = _http_req(install_url)
            replay_code, _, _ = _http_req(install_url)

    ok = (
        c_hyb == 200
        and coop_ok
        and coep_ok
        and c_hud == 200
        and "TIER1_CYBERTRONIA_LOCAL" in b_hud
        and c_rune == 200
        and "MERLIN_OMEGA" in b_rune
        and c_qr == 200
        and inline_svg_ok
        and first_code == 200
        and replay_code == 410
    )
    return {
        "ok": ok,
        "hybrid_http": c_hyb,
        "coop_coep": coop_ok and coep_ok,
        "htmx_hud_http": c_hud,
        "htmx_rune_http": c_rune,
        "offline_svg_qr": inline_svg_ok,
        "nonce_burn": f"{first_code}->{replay_code}",
    }


def gate_js_syntax() -> dict[str, Any]:
    res = subprocess.run(
        ["node", "--check", "apps/excalibur-s26-orb/dist/hybrid/hybrid-engine.js"],
        cwd=str(REPO_ROOT),
        capture_output=True,
        text=True,
        timeout=10,
        check=False,
    )
    return {"ok": res.returncode == 0}


def gate_live_vercel_prod() -> dict[str, Any]:
    """Verify live Vercel production deployment (excalibur-s26-orb.vercel.app)."""
    orb_dir = str(REPO_ROOT / "apps" / "excalibur-s26-orb")
    prod_url = "https://excalibur-s26-orb.vercel.app"
    vercel_bin = shutil.which("vercel") or shutil.which("vercel.cmd") or "vercel.cmd"
    try:
        hud = subprocess.run(
            [vercel_bin, "curl", "/api/htmx/hud", "--deployment", prod_url, "--", "-s"],
            cwd=orb_dir,
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            timeout=20,
            check=False,
        )
        pill = subprocess.run(
            [
                vercel_bin, "curl", "/api/pill/new?format=html",
                "--deployment", prod_url, "--", "-s",
            ],
            cwd=orb_dir,
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            timeout=20,
            check=False,
        )
        hud_ok = hud.returncode == 0 and "VERCEL_EDGE_HYBRID" in (hud.stdout or "")
        pill_svg_ok = pill.returncode == 0 and "<svg" in (pill.stdout or "") and "qrserver.com" not in (pill.stdout or "")
        return {
            "ok": hud_ok and pill_svg_ok,
            "hud_ok": hud_ok,
            "pill_inline_svg_ok": pill_svg_ok,
            "url": prod_url,
        }
    except Exception as exc:
        return {"ok": False, "error": str(exc)}


def gate_static_architecture_guards() -> dict[str, Any]:
    """Agent-Native E4: Fast static guards (no secret literals, SRI-pinned CDN scripts)."""
    violations: list[str] = []
    secret_re = re.compile(r"(sk-[A-Za-z0-9]{20,}|ghp_[A-Za-z0-9]{20,}|BEGIN OPENSSH PRIVATE KEY)")
    scan_dirs = [
        REPO_ROOT / "apps" / "excalibur-cmd-1" / "src" / "server",
        REPO_ROOT / "apps" / "excalibur-s26-orb" / "api",
    ]
    scanned = 0
    for d in scan_dirs:
        if not d.is_dir():
            continue
        for f in d.rglob("*"):
            if f.is_file() and f.suffix in (".ts", ".js"):
                scanned += 1
                txt = f.read_text(encoding="utf-8", errors="replace")
                if secret_re.search(txt):
                    violations.append(f"secret-literal:{f.relative_to(REPO_ROOT).as_posix()}")

    for html_file in (
        REPO_ROOT / "apps" / "excalibur-cmd-1" / "dist" / "hybrid" / "index.html",
        REPO_ROOT / "apps" / "excalibur-s26-orb" / "dist" / "hybrid" / "index.html",
    ):
        if html_file.is_file():
            scanned += 1
            txt = html_file.read_text(encoding="utf-8", errors="replace")
            for m in re.finditer(r'<script[^>]+src="https://[^"]+"[^>]*>', txt):
                tag = m.group(0)
                if 'integrity="sha384-' not in tag:
                    violations.append(f"unpinned-cdn-script:{html_file.relative_to(REPO_ROOT).as_posix()}")

    return {"ok": len(violations) == 0, "files_scanned": scanned, "violations": violations}


GATE_LEAD_KNIGHTS: dict[str, str] = {
    "offline_bootstrap_bundle": "LUKAS_OMEGA",
    "pytest_regression_suite": "SIR_CODEX",
    "live_excalibur_hybrid_qr": "SIR_HEIMDALL",
    "hybrid_js_syntax": "SIR_FORGE",
    "live_vercel_prod": "SIR_FORGE",
    "static_architecture_guards": "SIR_SENTINEL",
    "cloudbrain_parity_and_spark_seal": "LADY_MNEMOSYNE",
    "native_pentad_and_lukas": "MERLIN_OMEGA",
}


def gate_cloudbrain_parity_and_spark_seal() -> dict[str, Any]:
    """Verify CloudBrain 0-blind-node parity, NotebookLM auth presence, and 25/25 SPARK.md SHA-256 seals."""
    try:
        sys.path.insert(0, str(REPO_ROOT / "01_KERNEL" / "memory"))
        import cloudbrain_connector as cc  # type: ignore

        blind_nodes = [k for k in cc.KNIGHT_NOTEBOOKS if not cc.NOTEBOOK_DOMAIN_TAGS.get(k)]
        registered_knights = len(cc.KNIGHT_NOTEBOOKS)
    except Exception as exc:
        return {"ok": False, "error": f"cloudbrain_connector import failed: {exc}"}

    manifest_path = REPO_ROOT / "03_VAULT" / "runtime_state" / "spark_immutability_manifest.json"
    spark_mismatches: list[str] = []
    sparks_verified = 0
    if manifest_path.is_file():
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
        for slug, meta in manifest.get("sparks", {}).items():
            sp = REPO_ROOT / meta["path"]
            if not sp.is_file() or hashlib.sha256(sp.read_bytes()).hexdigest() != meta["sha256"]:
                spark_mismatches.append(slug)
            else:
                sparks_verified += 1
    else:
        spark_mismatches.append("manifest_missing")

    nlm_storage = Path.home() / ".notebooklm" / "profiles" / "default" / "storage_state.json"
    nlm_auth_present = nlm_storage.is_file() and nlm_storage.stat().st_size > 100

    ok = len(blind_nodes) == 0 and len(spark_mismatches) == 0 and sparks_verified > 0 and nlm_auth_present
    return {
        "ok": ok,
        "registered_knights": registered_knights,
        "blind_nodes_count": len(blind_nodes),
        "sparks_verified": sparks_verified,
        "spark_mismatches": spark_mismatches,
        "nlm_storage_present": nlm_auth_present,
    }


def gate_native_pentad_and_lukas() -> dict[str, Any]:
    """Verify Global Law 6 (camelot-lang-gate) and Lukas C++20 native node diagnostic."""
    lang_gate = subprocess.run(
        ["cargo", "run", "--quiet", "-p", "camelot-lang-gate", "--", "--check"],
        cwd=str(REPO_ROOT),
        capture_output=True,
        text=True,
        timeout=30,
        check=False,
    )
    lang_ok = lang_gate.returncode == 0

    lukas_bin = REPO_ROOT / "04_KINETIC" / "lukas-node-diag" / "lukas-node-diag.exe"
    lukas_ok = False
    lukas_ms: float | None = None
    if lukas_bin.is_file():
        lukas_res = subprocess.run(
            [str(lukas_bin), str(REPO_ROOT)],
            cwd=str(REPO_ROOT),
            capture_output=True,
            text=True,
            timeout=10,
            check=False,
        )
        if lukas_res.returncode == 0:
            try:
                parsed = json.loads(lukas_res.stdout)
                fp = parsed.get("fingerprint") if isinstance(parsed.get("fingerprint"), dict) else {}
                lukas_ok = bool(parsed.get("sha256") or fp.get("sha256"))
                lukas_ms = parsed.get("elapsed_ms")
            except Exception:
                lukas_ok = False

    return {
        "ok": lang_ok and lukas_ok,
        "native_pentad_gate": lang_ok,
        "lukas_cpp_diag_ok": lukas_ok,
        "lukas_cpp_diag_ms": lukas_ms,
    }


def emit_watchtower_lead_knight_report(receipt: dict[str, Any], *, repo_root: Path = REPO_ROOT) -> dict[str, Any]:
    """Emit quarterly stability telemetry into Watchtower heartbeat & Defense Grid Watchdog."""
    gates = receipt.get("gates", {})
    lead_reports: dict[str, list[dict[str, Any]]] = {}
    degraded_knights: list[str] = []

    for gate_name, result in gates.items():
        knight = GATE_LEAD_KNIGHTS.get(gate_name, "MERLIN_OMEGA")
        gate_ok = bool(result.get("ok")) if isinstance(result, dict) else False
        lead_reports.setdefault(knight, []).append({"gate": gate_name, "ok": gate_ok})
        if not gate_ok and knight not in degraded_knights:
            degraded_knights.append(knight)

    dispatch = {
        "source": "watchtower_quarterly_stability",
        "cadence": "6h_quarterly_24h",
        "timestamp_utc": receipt.get("timestamp_utc"),
        "status": receipt.get("status"),
        "ok": bool(receipt.get("ok")),
        "degraded_lead_knights": sorted(degraded_knights),
        "lead_knight_reports": lead_reports,
    }

    hb_path = repo_root / "03_VAULT" / "runtime_state" / "harness_heartbeat.jsonl"
    hb_path.parent.mkdir(parents=True, exist_ok=True)
    with hb_path.open("a", encoding="utf-8") as fh:
        fh.write(json.dumps(dispatch) + "\n")

    dg_path = repo_root / "logs" / "defense_grid" / "watchtower_quarterly_status.json"
    dg_path.parent.mkdir(parents=True, exist_ok=True)
    tmp = dg_path.with_suffix(f".json.tmp.{os.getpid()}")
    tmp.write_text(json.dumps(dispatch, indent=2) + "\n", encoding="utf-8")
    os.replace(tmp, dg_path)
    return dispatch


def main() -> int:
    gates = {
        "offline_bootstrap_bundle": gate_offline_bundle(),
        "pytest_regression_suite": gate_pytest_suites(),
        "live_excalibur_hybrid_qr": gate_live_excalibur_hybrid_and_qr(),
        "hybrid_js_syntax": gate_js_syntax(),
        "live_vercel_prod": gate_live_vercel_prod(),
        "static_architecture_guards": gate_static_architecture_guards(),
        "cloudbrain_parity_and_spark_seal": gate_cloudbrain_parity_and_spark_seal(),
        "native_pentad_and_lukas": gate_native_pentad_and_lukas(),
    }
    all_ok = all(g.get("ok") for g in gates.values())
    receipt = {
        "status": "STABLE_PASS" if all_ok else "DEGRADED_FAIL",
        "ok": all_ok,
        "cadence": "quarterly_24h_6h",
        "timestamp_utc": datetime.now(timezone.utc).isoformat(),
        "gates": gates,
        "secret_values_serialized": False,
    }
    out_path = REPO_ROOT / "03_VAULT" / "runtime_state" / "continuous_stability_latest.json"
    out_path.parent.mkdir(parents=True, exist_ok=True)
    tmp = out_path.with_suffix(f".json.tmp.{os.getpid()}")
    tmp.write_text(json.dumps(receipt, indent=2) + "\n", encoding="utf-8")
    os.replace(tmp, out_path)

    dispatch = emit_watchtower_lead_knight_report(receipt)
    receipt["watchtower_dispatch"] = {
        "degraded_lead_knights": dispatch["degraded_lead_knights"],
        "lead_knights_notified": sorted(dispatch["lead_knight_reports"].keys()),
    }

    print(json.dumps(receipt, indent=2))
    return 0 if all_ok else 1


if __name__ == "__main__":
    sys.exit(main())
