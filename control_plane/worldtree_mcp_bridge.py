# SPDX-License-Identifier: MIT

import json
import logging
import os
import socket
import sys
from pathlib import Path
from typing import Any, Dict

# Worldtree MCP Bridge
# Prime Directive: "SIR_ALEX_LINK" >> ACT AS [BIFROST_NETWORK_ROUTER]

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("Worldtree_MCP")

REPO_ROOT = Path(__file__).resolve().parent.parent
WORLDTREE_ROOT_UUID = "a0a4bfb9-e847-4c38-be39-7aee398f0795"
OPEN_NOTEBOOK_DIR = REPO_ROOT / "03_VAULT" / "runtime_state" / "open_notebook"


def _probe_tcp(host: str, port: int, timeout: float = 0.25) -> bool:
    try:
        with socket.create_connection((host, port), timeout=timeout):
            return True
    except OSError:
        return False


def handle_rpc_request(request: Dict[str, Any]) -> Dict[str, Any]:
    """Handles JSON-RPC 2.0 payloads for the Worldtree cluster using live local state."""
    method = request.get("method")

    if method == "LOCK_TARGET_NOTEBOOK_WORLDTREE":
        manifest_path = REPO_ROOT / "vfs" / "worldtree_manifest.json"
        tissue_path = OPEN_NOTEBOOK_DIR / "world_tree_tissue.json"
        return {
            "result": {
                "target": "Worldtree",
                "worldtree_root_uuid": WORLDTREE_ROOT_UUID,
                "manifest_present": manifest_path.exists(),
                "tissue_present": tissue_path.exists(),
            }
        }
    elif method == "ENGAGE_YGGDRASIL_SYNC_LOOP":
        local_dir = Path(os.environ.get("LOCAL_SYNC_DIR") or OPEN_NOTEBOOK_DIR)
        crystal_count = len(list(local_dir.glob("*.json"))) if local_dir.exists() else 0
        return {
            "result": {
                "local_sync_dir": str(local_dir),
                "cloud_sync_dir": os.environ.get("CLOUD_SYNC_DIR", f"notebooklm://{WORLDTREE_ROOT_UUID}"),
                "local_json_artifacts": crystal_count,
                "status": "VERIFIED" if local_dir.exists() else "LOCAL_DIR_MISSING",
            }
        }
    elif method == "VERIFY_BIFROST_TUNNEL":
        host = os.environ.get("BIFROST_HOST", "127.0.0.1")
        port = int(os.environ.get("BIFROST_PORT", "3001"))
        reachable = _probe_tcp(host, port)
        return {
            "result": {
                "endpoint": f"{host}:{port}",
                "reachable": reachable,
                "status": "ONLINE" if reachable else "OFFLINE",
            }
        }
    elif method == "ping":
        return {"result": "pong"}
    else:
        return {"error": {"code": -32601, "message": "Method not found"}}


def main():
    logger.info("Initializing NotebookLM_Worldtree_Node MCP Server...")

    # CONSTRAINT:ZERO_DISCOVERY_LATENCY
    target = os.environ.get("TARGET_NOTEBOOK_ID")
    if target != "Worldtree":
        logger.error("FATAL: Target mismatch. Expected Worldtree, got %s", target)
        sys.exit(1)

    logger.info("WorldTree Root UUID locked: %s", WORLDTREE_ROOT_UUID)

    # Listen for JSON-RPC 2.0 on stdin
    while True:
        try:
            line = sys.stdin.readline()
            if not line:
                break

            request = json.loads(line)
            response = handle_rpc_request(request)

            # JSON-RPC 2.0 Compliance
            response["jsonrpc"] = "2.0"
            if "id" in request:
                response["id"] = request["id"]

            sys.stdout.write(json.dumps(response) + "\n")
            sys.stdout.flush()

        except json.JSONDecodeError:
            error_msg = {"jsonrpc": "2.0", "error": {"code": -32700, "message": "Parse error"}}
            sys.stdout.write(json.dumps(error_msg) + "\n")
            sys.stdout.flush()
        except KeyboardInterrupt:
            break


if __name__ == "__main__":
    main()
