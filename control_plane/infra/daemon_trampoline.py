# SPDX-License-Identifier: MIT
"""Job-Object-free Windows daemon trampoline for Camelot-OS //BOOT.

Launched via WMI ``Win32_Process.Create`` (parented under ``WmiPrvSE.exe``) so
that persistent background daemons spawned during ``awaken.py`` survive when
the invoking shell, CI runner, or agent terminal exits and closes its Windows
Job Object.

Security contract:
- Never accepts secrets on the command line or in the JSON launch spec.
- When ``inject_bifrost_token`` is true, reads ``~/.camelot/bifrost.token``
  directly in memory and injects ``CAMELOT_GATEWAY_TOKEN`` into the child env.
- Unlinks its temporary spec file immediately upon reading and exits as soon as
  the target daemon is spawned (0 MB resident trampoline overhead).
"""

from __future__ import annotations

import json
import os
import platform
import subprocess
import sys
from pathlib import Path
from typing import Any


def _read_bifrost_token() -> str | None:
    token_path = Path.home() / ".camelot" / "bifrost.token"
    if not token_path.exists():
        return None
    try:
        token = token_path.read_text(encoding="utf-8").strip()
        return token or None
    except OSError:
        return None


def _write_result(result_path: Path, payload: dict[str, Any]) -> None:
    result_path.parent.mkdir(parents=True, exist_ok=True)
    tmp_path = result_path.with_suffix(result_path.suffix + ".tmp")
    tmp_path.write_text(json.dumps(payload), encoding="utf-8")
    os.replace(tmp_path, result_path)


def run_trampoline(spec_path: Path) -> int:
    spec: dict[str, Any] = {}
    result_path: Path | None = None
    try:
        spec = json.loads(spec_path.read_text(encoding="utf-8"))
        result_path = Path(spec["pid_result_path"])
    except Exception as exc:
        if result_path is not None:
            _write_result(result_path, {"error": f"spec read failed: {exc}"})
        return 2
    finally:
        try:
            spec_path.unlink(missing_ok=True)
        except OSError:
            pass

    cmd = spec.get("cmd")
    cwd = spec.get("cwd") or str(Path.cwd())
    if not isinstance(cmd, list) or not cmd:
        _write_result(result_path, {"error": "empty cmd in trampoline spec"})
        return 2

    env = os.environ.copy()
    for key in spec.get("env_unset", []):
        env.pop(key, None)
    for key, value in (spec.get("env_overrides") or {}).items():
        env[str(key)] = str(value)
    if spec.get("inject_bifrost_token"):
        token = _read_bifrost_token()
        if token:
            env["CAMELOT_GATEWAY_TOKEN"] = token

    stdout_path = spec.get("stdout_log")
    stderr_path = spec.get("stderr_log")

    kwargs: dict[str, Any] = {
        "cwd": cwd,
        "env": env,
        "stdin": subprocess.DEVNULL,
    }
    if platform.system() == "Windows":
        kwargs["creationflags"] = (
            getattr(subprocess, "CREATE_NEW_PROCESS_GROUP", 0x00000200)
            | getattr(subprocess, "CREATE_NO_WINDOW", 0x08000000)
        )
        kwargs["close_fds"] = True
    else:
        kwargs["start_new_session"] = True

    out_fh = None
    err_fh = None
    try:
        if stdout_path:
            Path(stdout_path).parent.mkdir(parents=True, exist_ok=True)
            out_fh = open(stdout_path, "ab")
        if stderr_path:
            if stderr_path == stdout_path and out_fh is not None:
                err_fh = out_fh
            else:
                Path(stderr_path).parent.mkdir(parents=True, exist_ok=True)
                err_fh = open(stderr_path, "ab")

        proc = subprocess.Popen(
            cmd,
            stdout=out_fh if out_fh is not None else subprocess.DEVNULL,
            stderr=err_fh if err_fh is not None else subprocess.DEVNULL,
            **kwargs,
        )
        _write_result(result_path, {"pid": proc.pid})
        return 0
    except Exception as exc:
        _write_result(result_path, {"error": f"{type(exc).__name__}: {exc}"})
        return 1
    finally:
        if err_fh is not None and err_fh is not out_fh:
            try:
                err_fh.close()
            except OSError:
                pass
        if out_fh is not None:
            try:
                out_fh.close()
            except OSError:
                pass


def main(argv: list[str] | None = None) -> int:
    args = sys.argv[1:] if argv is None else argv
    if len(args) != 1:
        return 2
    return run_trampoline(Path(args[0]))


if __name__ == "__main__":
    raise SystemExit(main())
