# Copyright (c) 2026 Invisioned Marketing Inc. All rights reserved.
# Camelot Apex OS — Cloudbrain MCP Server
r"""
Cloudbrain Model Context Protocol (MCP) Server.
Exposes Camelot OS Worldtree Cloudbrain nodes (NotebookLM) to Antigravity CLI,
Claude Code, and any MCP-compliant agent harness.
"""

import ipaddress
import json
import logging
import os
import sys
from datetime import datetime, timezone
from pathlib import Path

CAMELOT_ROOT = Path(__file__).resolve().parent.parent.parent
sys.path.insert(0, str(CAMELOT_ROOT))
sys.path.insert(0, str(CAMELOT_ROOT / "01_KERNEL"))
sys.path.insert(0, str(CAMELOT_ROOT / "vfs"))

logger = logging.getLogger("camelot.cloudbrain_mcp")
SYNC_QUEUE_PATH = CAMELOT_ROOT / "03_VAULT" / "runtime_state" / "cloudbrain_sync_queue.jsonl"
GRAPHITI_VAULT_DIR = CAMELOT_ROOT / "03_VAULT" / "memory" / "graphiti"
_TAILSCALE_NET = ipaddress.ip_network("100.64.0.0/10")

_KNIGHT_IDENTITY_ALIASES: dict[str, str] = {
    "SIR_HELIO": "SIR_HELIOS",
    "HELIOS": "SIR_HELIOS",
    "HELIO": "SIR_HELIOS",
    "ANTIGRAVITY": "SIR_HELIOS",
    "LADY_MNEMOSYNE_\u03a9": "LADY_MNEMOSYNE",
    "LADY_MNEMOSYNE_OMEGA": "LADY_MNEMOSYNE",
    "MNEMOSYNE": "LADY_MNEMOSYNE",
}


def _canonical_knight_id(knight_id: str) -> str:
    norm = str(knight_id or "").strip().upper()
    return _KNIGHT_IDENTITY_ALIASES.get(norm, norm)


def _enqueue_sync_failure(
    knight_id: str,
    artifact_type: str,
    title: str,
    content: str,
    error: str,
) -> None:
    """Append failed remote CloudBrain write to Mnemosyne's durable JSONL sync queue."""
    try:
        SYNC_QUEUE_PATH.parent.mkdir(parents=True, exist_ok=True)
        event = {
            "event_type": f"cloudbrain_push_{artifact_type}",
            "knight_id": knight_id,
            "artifact_type": artifact_type,
            "title": title,
            "content": content,
            "last_error": error,
            "queued_at": datetime.now(timezone.utc).isoformat(),
        }
        with SYNC_QUEUE_PATH.open("a", encoding="utf-8") as fh:
            fh.write(json.dumps(event, ensure_ascii=False) + "\n")
    except Exception as exc:
        logger.warning("Failed to append to cloudbrain_sync_queue.jsonl: %s", exc)


def _validate_tailscale_device(device_ip: str) -> tuple[bool, str]:
    """Enforce Tailscale CGNAT (100.64.0.0/10) allowlist for ADB targets."""
    host = str(device_ip or "").strip().split(":")[0]
    try:
        addr = ipaddress.ip_address(host)
    except ValueError:
        return False, f"Invalid IP address: {device_ip!r}"
    if addr not in _TAILSCALE_NET:
        return False, f"Target {host} is outside Tailscale CGNAT allowlist (100.64.0.0/10)"
    return True, host

from mcp.server.fastmcp import FastMCP
from memory.cloudbrain_connector import (
    KNIGHT_NOTEBOOKS,
    CloudBrainConnector,
    list_all_notebooks,
    route_by_domain,
)
from memory.graphiti_engine import KnightGraphitiEngine

from control_plane.graphify import extract_triplets
from control_plane.memcastle import MemCastle
from vfs.notebooklm_client import (
    NOTEBOOKLM_AVAILABLE,
    push_note_async,
    push_source_async,
    query_notebook_async,
)

mcp_server = FastMCP("camelot-cloudbrain")


@mcp_server.tool()
def list_cloudbrains() -> list[dict]:
    """List all registered Camelot Worldtree Cloudbrain nodes and their active NotebookLM UUUDs."""
    return list_all_notebooks()


@mcp_server.tool()
def route_cloudbrain_by_domain(keywords: list[str]) -> list[str]:
    """Find the best Cloudbrain nodes for a task using keyword routing."""
    return route_by_domain(keywords)


@mcp_server.tool()
async def query_cloudbrain(knight_id: str, question: str) -> str:
    """Query a specific Knight Cloudbrain node (eg SIR_BORIS, HERMES_PRIME, BIO_KINETIC_SWARM, ANYA_OMEGA)."""
    kid = _canonical_knight_id(knight_id)
    if NOTEBOOKLM_AVAILABLE:
        try:
            answer = await query_notebook_async(kid, question)
            if answer:
                return answer
        except Exception as exc:
            logger.warning("Async NotebookLM query failed for %s: %s", kid, exc)
    connector = CloudBrainConnector(knight_id=kid)
    answer = connector.query_notebook(question)
    if answer:
        return answer
    return f"No response or notebook not queryable for node: {kid}"


@mcp_server.tool()
async def push_cloudbrain_note(knight_id: str, title: str, content: str) -> str:
    """Push an artifact or operational note to a Knight Cloudbrain node and local Open-Notebook tissue."""
    kid = _canonical_knight_id(knight_id)
    connector = CloudBrainConnector(knight_id=kid)
    connector._sync_open_notebook_local("note", title, content)
    ok = False
    last_error = ""
    if NOTEBOOKLM_AVAILABLE:
        try:
            ok = await push_note_async(kid, title, content)
        except Exception as exc:
            last_error = f"{type(exc).__name__}: {exc}"
            logger.warning("Async NotebookLM note push failed for %s: %s", kid, last_error)
    if not ok:
        try:
            ok = connector.push_to_notebook(
                artifact_type="note", content=content, title=title, skip_local_sync=True
            )
        except Exception as exc:
            last_error = f"{type(exc).__name__}: {exc}"
            logger.warning("Fallback NotebookLM note push failed for %s: %s", kid, last_error)
    if ok:
        return f"Successfully pushed note '{title}' to {kid} Cloudbrain."
    _enqueue_sync_failure(kid, "note", title, content, last_error or "remote_notebooklm_push_failed")
    return f"Local tissue mirrored and queued for retry, but remote NotebookLM push failed for {kid}."


@mcp_server.tool()
async def push_cloudbrain_source(knight_id: str, title: str, content: str) -> str:
    """Push a full text source or code artifact to a Knight Cloudbrain notebook."""
    kid = _canonical_knight_id(knight_id)
    connector = CloudBrainConnector(knight_id=kid)
    connector._sync_open_notebook_local("source", title, content)
    ok = False
    last_error = ""
    if NOTEBOOKLM_AVAILABLE:
        try:
            ok = await push_source_async(kid, title, content)
        except Exception as exc:
            last_error = f"{type(exc).__name__}: {exc}"
            logger.warning("Async NotebookLM source push failed for %s: %s", kid, last_error)
    if not ok:
        try:
            ok = connector.push_to_notebook(
                artifact_type="source", content=content, title=title, skip_local_sync=True
            )
        except Exception as exc:
            last_error = f"{type(exc).__name__}: {exc}"
            logger.warning("Fallback NotebookLM source push failed for %s: %s", kid, last_error)
    if ok:
        return f"Successfully pushed source '{title}' to {kid} Cloudbrain."
    _enqueue_sync_failure(kid, "source", title, content, last_error or "remote_notebooklm_push_failed")
    return f"Local tissue mirrored and queued for retry, but remote NotebookLM source upload failed for {kid}."


@mcp_server.tool()
def memcastle_store(text: str, source: str = "mcp", knight: str = "SIR_MNEMO") -> str:
    """Store text and semantic embedding into Tier-2 MemCastle (sqlite-vec KNN)."""
    mc = MemCastle()
    try:
        row_id = mc.store(text=text, source=source, knight=knight)
        return f"Stored into MemCastle (Row ID: {row_id}, Knight: {knight})"
    finally:
        mc.close()


@mcp_server.tool()
def memcastle_search(query: str, k: int = 5) -> list[dict]:
    """Search Tier-2 MemCastle vector database using sqlite-vec KNN search."""
    mc = MemCastle()
    try:
        results = mc.search(query=query, k=k)
        return results
    finally:
        mc.close()


@mcp_server.tool()
def graphify_extract(text: str) -> list[dict]:
    """Extract semantic (subject, predicate, object) triplets from text using Graphify."""
    triplets = extract_triplets(text)
    return [{"head": t.head, "relation": t.relation, "tail": t.tail} for t in triplets]


@mcp_server.tool()
def assimilation_status() -> dict:
    """Return live status of assimilated intelligence, memory layers, and CloudBrain integrations."""
    mc_count = None
    mc_status = "OFFLINE"
    try:
        mc = MemCastle()
        try:
            mc_count = mc.count()
            mc_status = "ONLINE"
        finally:
            mc.close()
    except Exception as exc:
        mc_status = f"ERROR: {type(exc).__name__}"

    open_nb_dir = CAMELOT_ROOT / "03_VAULT" / "runtime_state" / "open_notebook"
    tissue_count = len(list(open_nb_dir.glob("*_tissue.json"))) if open_nb_dir.exists() else 0
    return {
        "tier_1_context": "Redis / Bounded LRU In-Memory Cache (<=64MB)",
        "tier_2_vector": f"MemCastle sqlite-vec + FTS5 ({mc_status}, items={mc_count})",
        "tier_3_local_tissue": f"Open-Notebook VFS ({tissue_count} tissues)",
        "tier_4_cloudbrain": "NotebookLM CloudBrain" + (" (SDK READY)" if NOTEBOOKLM_AVAILABLE else " (SDK OFFLINE)"),
        "qdrant_url": os.environ.get("QDRANT_URL", "http://127.0.0.1:6333"),
        "status": "ONLINE" if mc_status == "ONLINE" else "DEGRADED",
    }


@mcp_server.tool()
def graphiti_query(knight_id: str, entity_name: str, limit: int = 25) -> dict:
    """Query a Knight's Graphiti temporal knowledge graph for targeted entity subgraphs, reducing token consumption."""
    canonical = _canonical_knight_id(knight_id)
    engine = KnightGraphitiEngine(knight_id=canonical)
    return engine.query_subgraph(entity_name=entity_name, limit=limit)


@mcp_server.tool()
def graphiti_add_fact(
    knight_id: str,
    subject: str,
    predicate: str,
    object_: str,
    source: str = "mcp",
) -> str:
    """Add a temporal fact triplet to a Knight's Graphiti knowledge graph."""
    canonical = _canonical_knight_id(knight_id)
    engine = KnightGraphitiEngine(knight_id=canonical)
    fact_id = engine.add_fact(subject=subject, predicate=predicate, object_=object_, source=source)
    return f"Fact {fact_id} added to {canonical} Graphiti knowledge graph."


@mcp_server.tool()
def graphiti_stats(knight_id: str) -> dict:
    """Get entity, fact count, and database size for a Knight's Graphiti knowledge graph."""
    canonical = _canonical_knight_id(knight_id)
    engine = KnightGraphitiEngine(knight_id=canonical)
    return engine.stats()


@mcp_server.tool()
def cloudbrain_status() -> dict:
    """Check the live health and integration status of NotebookLM and Worldtree Cloudbrain."""
    possible_auth_paths = [
        Path.home() / ".notebooklm" / "profiles" / "default" / "storage_state.json",
        Path.home() / ".notebooklm" / "storage_state.json",
    ]
    auth_file = next((p for p in possible_auth_paths if p.exists()), None)
    auth_exists = auth_file is not None and auth_file.stat().st_size > 0
    graphiti_dbs = list(GRAPHITI_VAULT_DIR.glob("*_graphiti.db")) if GRAPHITI_VAULT_DIR.exists() else []
    queue_pending = 0
    last_sync_error = None
    if SYNC_QUEUE_PATH.exists():
        lines = [ln for ln in SYNC_QUEUE_PATH.read_text(encoding="utf-8", errors="replace").splitlines() if ln.strip()]
        queue_pending = len(lines)
        if lines:
            try:
                last_sync_error = json.loads(lines[-1]).get("error")
            except Exception:
                pass
    return {
        "notebooklm_library_available": NOTEBOOKLM_AVAILABLE,
        "registered_nodes_count": len(KNIGHT_NOTEBOOKS),
        "active_uuid_nodes_count": len(list_all_notebooks()),
        "auth_state_exists": auth_exists,
        "tier_4_mode": "REMOTE_READY" if (NOTEBOOKLM_AVAILABLE and auth_exists and not last_sync_error) else "OFFLINE_LOCAL_FALLBACK",
        "last_sync_error": last_sync_error,
        "graphiti_db_files_count": len(graphiti_dbs),
        "sync_queue_pending": queue_pending,
    }


@mcp_server.tool()
def excalibur_mobile_scrcpy_command(
    device_ip: str = "100.106.246.126:5555",
    bitrate_mbps: int = 8,
    audio_opus: bool = True,
) -> str:
    """Generate the native scrcpy low-latency command for Excalibur Command Center (S26 Ultra)."""
    ok, msg = _validate_tailscale_device(device_ip)
    if not ok:
        return f"Refused: {msg}"
    audio_flag = "--audio-codec=opus" if audio_opus else "--no-audio"
    return f"scrcpy -s {device_ip} --video-bit-rate {bitrate_mbps}M --max-fps 60 {audio_flag}"


@mcp_server.tool()
def excalibur_adb_tap(x: int, y: int, device_ip: str = "100.106.246.126:5555") -> str:
    """Inject a tap touch action into the Excalibur mobile sentinel via ADB over Tailscale (gated)."""
    if os.environ.get("CAMELOT_ALLOW_EXCALIBUR_ADB") != "1":
        return "Refused: ADB kinetic input requires CAMELOT_ALLOW_EXCALIBUR_ADB=1 (HITL gate)."
    ok, msg = _validate_tailscale_device(device_ip)
    if not ok:
        return f"Refused: {msg}"
    if not (0 <= int(x) <= 4096 and 0 <= int(y) <= 4096):
        return f"Refused: coordinates ({x}, {y}) out of valid screen bounds (0..4096)."
    import subprocess
    cmd = ["adb", "-s", device_ip, "shell", "input", "tap", str(int(x)), str(int(y))]
    try:
        res = subprocess.run(cmd, capture_output=True, text=True, timeout=5)
        return f"Tap at ({x}, {y}) dispatched to {device_ip}. Exit: {res.returncode}"
    except Exception as e:
        return f"Tap failed: {e}"


@mcp_server.tool()
def get_notebook_manifest() -> dict:
    """Get the master NotebookLM WorldTree Manifest summary across all 294 nodes and 7 categories."""
    try:
        from merlin.context.merlin_infinite_context import merlin_context
        return {
            "version": merlin_context.manifest.get("version", "2.0.0"),
            "total_notebooks": merlin_context.manifest.get("total_notebooks", 294),
            "worldtree_root_uuid": merlin_context.manifest.get("worldtree_root_uuid"),
            "categories": merlin_context.manifest.get("categories", []),
            "active_sovereign_knights": len(KNIGHT_NOTEBOOKS),
        }
    except Exception as e:
        return {"error": str(e), "total_knights": len(KNIGHT_NOTEBOOKS)}


@mcp_server.tool()
def route_by_manifest(intent_or_query: str) -> dict:
    """Route an intent or query using Merlin Infinite Context Engine across the 294 NotebookLM Manifest."""
    try:
        from merlin.context.merlin_infinite_context import merlin_context
        category, knight_id, notebook_uuid = merlin_context.categorize_intent(intent_or_query)
        meta = merlin_context.manifest.get("notebooks", {}).get(notebook_uuid, {})
        return {
            "intent": intent_or_query,
            "recommended_category": category,
            "recommended_knight": knight_id,
            "target_notebook_uuid": notebook_uuid,
            "notebook_title": meta.get("title", "Unknown"),
            "anchor_tether": meta.get("anchor_tether", "a0a4bfb9-e847-4c38-be39-7aee398f0795"),
        }
    except Exception as e:
        return {"error": str(e)}


@mcp_server.tool()
def crystallize_infinite_context(
    raw_text: str,
    title: str,
    category: str = "",
    target_knight: str = "",
) -> dict:
    """Crystallize arbitrary text using Merlin Infinite Context Engine with living system instructions."""
    try:
        from merlin.context.merlin_infinite_context import merlin_context
        cat = category if category else None
        kid = _canonical_knight_id(target_knight) if target_knight else None
        crystal = merlin_context.crystallize(
            raw_text=raw_text,
            title=title,
            category_override=cat,
            target_knight=kid,
        )
        return {
            "crystal_id": crystal.crystal_id,
            "category": crystal.category,
            "target_knight": crystal.target_knight,
            "target_notebook_uuid": crystal.target_notebook_uuid,
            "l0_flash_summary": crystal.l0_flash_summary,
            "l1_semantic_outline": crystal.l1_semantic_outline,
            "l2_triplets_count": len(crystal.l2_knowledge_triplets),
            "full_markdown_length": len(crystal.full_markdown_source),
            "created_at": crystal.created_at,
        }
    except Exception as e:
        return {"error": str(e)}


if __name__ == "__main__":
    mcp_server.run()

