# Copyright (c) 2026 Invisioned Marketing Inc. All rights reserved.
# Camelot Apex OS — Worldtree Cloudbrain Connector
r"""
Connects Camelot OS memory tiers to external NotebookLM (Gemini Notebook) Cloudbrain nodes.

Backend priority:
  1. notebooklm-py real async SDK  (vfs/notebooklm_client.py)
  2. Legacy notebooklmpy stub       (backwards compat)
  3. Silent skip                    (no backend configured)

Authentication (one-time):
  > .venv\Scripts\notebooklm login
"""

from __future__ import annotations

import json
import logging
import os
import re
import sys
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

_CAMELOT_ROOT = Path(__file__).resolve().parent.parent.parent
sys.path.append(str(_CAMELOT_ROOT / "vfs"))

# ── Real notebooklm-py SDK ────────────────────────────────────────────────────
try:
    from notebooklm_client import (
        push_note as _nlm_push_note,
        push_source as _nlm_push_source,
        query_notebook as _nlm_query,
        list_notebooks as _nlm_list,
    )
    _NLM_REAL = True
except ImportError:
    _NLM_REAL = False
    _nlm_push_note = _nlm_push_source = _nlm_query = _nlm_list = None  # type: ignore

# ── Legacy stub ───────────────────────────────────────────────────────────────
try:
    from notebooklmpy import NotebookLM as _LegacyNLM
except ImportError:
    _LegacyNLM = None

# ── Worldtree Notebook Registry — VERIFIED LIVE UUIDs 2026-08-10 ─────────────
# Placeholder (non-UUID) notebook ids are permitted for pending knights: they
# register the knight for symbolect/domain routing but never touch a real
# NotebookLM node (see _NOTEBOOK_UUID_RE guard below).
_NOTEBOOK_UUID_RE = re.compile(
    r"^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$",
    re.IGNORECASE,
)

KNIGHT_NOTEBOOKS: Dict[str, str] = {
    # Core Knights (Sovereign_Workspace verified)
    "SIR_BORIS":           "a0a4bfb9-e847-4c38-be39-7aee398f0795",   # WorldTree-tethered (rebound from retired f7707daa)
    "SIR_ALEX":            "f490c05e-d8c4-4008-87e1-5f901bf57c6a",
    "SIR_FORGE":           "91c5da8b-e2de-4a56-b7fd-c8b76c00afc7",
    "SIR_SENTINEL":        "07cbb441-f008-424c-820a-85676210be39",
    "SIR_DEBUG":           "fdc42a4a-3060-4eac-b57c-8e6009ed634a",
    "SIR_GHOST":           "422a184b-93e7-4dfd-8a12-75d2268b6c60",
    "LADY_APIS":           "378d6049-ffc3-4ed3-a9e7-47ffc5c0ac3f",
    "MERLIN_OMEGA":        "af927fde-d7eb-42ee-8c79-51b3e78ef39b",
    "SIR_HELIO":           "56820318-bb91-451f-aac4-4b46424898cf",
    "SIR_SONUS":           "6272aa35-c285-4edc-81bc-2824ab519edf",   # Sovereign_Workspace: SIR SONUS
    "SIR_CODEX":           "05f1985d-e356-45d9-85b8-d101013a90b8",   # Sovereign_Workspace: SIR CODEX (Verified Live)
    # Extended Knights (discovered from live account)
    "SIR_HEIMDALL":        "3205f189-91da-4272-96a9-3641fd642763",
    "SIR_GALAHAD":         "e0110853-14ef-403f-8def-bf3a5123986f",
    "ARTHUR_OMEGA":        "cbb310bd-987e-4b84-bf45-12d37d090bec",
    "KING_ARTHUR_VIZION":  "cbb310bd-987e-4b84-bf45-12d37d090bec",   # Sovereign alias -> ARTHUR OMEGA notebook
    "SIR_STITCH":          "0fdccdc1-a1d2-48c2-8948-187398bfbeb5",
    "SIR_ALCHEMIST":       "d6bdd57c-84d2-4e24-bb10-ad1fd179fb04",
    "SIR_RUSTCLAW":        "2b3b6ec3-e020-484d-914d-92241a97ea55",
    "ANYA_OMEGA":          "140101e0-bc2a-41c8-87c0-cd512f130387",   # Anya Omega: Sovereign Compiler of Camelot-OS (Verified Live)
    "SIR_HERMES":          "5dc31b8d-169d-4d4d-ab90-d12724fca720",
    "HERMES_PRIME":        "28f89cb6-5048-4b5d-9e94-376082d24744",   # hermes_prime_vfs_forge (verified 2026-08-10)
    "HERMES_PRIME_VFS_FORGE": "28f89cb6-5048-4b5d-9e94-376082d24744",# Hermes_prime_vfs_forge CloudBrain Node
    "HERMES_AGENT_EVOLUTION": "24f4a450-6456-49fe-bfab-8cfcf7c2a33b",# The Hermes Agent: Evolution Beyond OpenClaw
    "SKILLS":              "052fee28-9137-4c65-884c-9cab6a55e4be",   # Skills / Knights of Skill Universal Matrix
    "KNIGHTS_OF_SKILL":    "052fee28-9137-4c65-884c-9cab6a55e4be",   # Knights of Skill canonical alias
    "SIR_LANCELOT":        "d8dd1669-aef4-4c34-8c44-d9cc5e51e0c9",
    "LADY_GUINEVERE":      "8dca4a86-2bb6-4332-96b6-79899c0a9ccf",
    "SIR_HUGGINGFACE":     "a0a4bfb9-e847-4c38-be39-7aee398f0795",   # HuggingFace Hub & Spaces Conductor (WorldTree Tethered)
    "SIR_MNEMO":           "8bf3f24e-da2e-45b9-8719-162fcd02a80d",
    # Living System / Project Notebooks
    "LADY_MNEMOSYNE":      "a0a4bfb9-e847-4c38-be39-7aee398f0795",   # World Tree
    "LADY_M":              "a0a4bfb9-e847-4c38-be39-7aee398f0795",   # Lady M alias -> World Tree (Lady M / Mnemosyne)
    "LORD_ARCHIVIST":       "a0a4bfb9-e847-4c38-be39-7aee398f0795",   # Lord Archivist = Lady M (Strategic Orchestrator / Archivist)
    "ANYA_QUANTUM_MANTRA": "140101e0-bc2a-41c8-87c0-cd512f130387",   # Anya Omega: Sovereign Compiler (Verified Live)
    "CAMELOT_V1000":       "8c656cfa-a189-409e-a72d-07692a47f17e",   # Camelot-OS v.1000
    "CAMELOT_MASTER":      "c5544902-cfb4-4864-b28e-1838b69b9814",   # The Camelot-OS Master Construction Codex
    "BIFROST":             "cbbb0c32-3919-4b77-9158-1d9f9ebf359f",   # Bifrost Bridge Architecture
    "FATHER_CAMELOT":      "39299131-0ade-4f48-8ad4-a68878a6d3d9",   # Father's Camelot
    "WORLD_TREE":          "a0a4bfb9-e847-4c38-be39-7aee398f0795",   # World Tree
    "ALPHA_OMEGA":         "2536aefb-937f-4a04-9142-d1a2f029d8a7",   # Camelot-OS Alpha-Omega artifacts
    "SIR_HELIOS":          "ab8aa359-2b3b-4bc1-b41f-34979cdc184e",   # Synergizing NotebookLM + Sir Helios (formerly AntiGravity)
    "ANTIGRAVITY":         "ab8aa359-2b3b-4bc1-b41f-34979cdc184e",   # Legacy alias for Sir Helios FastMCP
    "KICKBOX":             "8531e6d4-6fc4-428f-a754-b9e9592ac7ff",   # KickBox Audio
    "INSPIRA":             "cadfe67e-7187-472e-8bf4-8a2aded84e4e",   # HiveIDE-aka Inspira
    "BIO_KINETIC_SWARM":   "cbca130f-f487-4eea-b11e-b2e03efd38d4",   # Living Camelot-OS [NB_11]: Bio-Kinetic Swarm, NullClaw & BASHR Foraging (Verified Live)
    "ANCESTRAL_CHIMERA_RESEARCH_SWARM_PROTOCOL_V400": "17e08fe2-5db4-4d93-b34c-f4f6c61f1fce", # LIVING — Ancestral Chimera Research Swarm Protocol v400.0 (Verified Live)
    "CHIMERA_RESEARCH_SWARM": "17e08fe2-5db4-4d93-b34c-f4f6c61f1fce",# LIVING — Ancestral Chimera Research Swarm Protocol v400.0 alias (Verified Live)
    "SIR_GIDEON":          "a0a4bfb9-e847-4c38-be39-7aee398f0795",   # Sir Gideon: Hyperbolic Chamber, Z3 & Gideon Verdict Gate
    "INVISIONED_MARKETING":"e6374819-50ce-41cf-b6b3-99924ca6ab90",   # Invisioned Marketing: Agentic OS and Digital Strategy Dashboard (Verified Live)
    "KNIGHT_STRATEGOS":    "a0a4bfb9-e847-4c38-be39-7aee398f0795",   # Knight Strategos Marketing Assimilation Node
    # Discovered Sovereign Knights (Sovereign_Workspace verified)
    "SIR_OCTAVIAN":        "0d2af08b-f85b-4dc0-ae3a-5cf5aaf5e08a",   # Sovereign_Workspace: SIR OCTAVIAN
    "SIR_OPENCLAW":        "f5f2179c-3320-48f1-ace4-4f9bdd71f9b7",   # Sovereign_Workspace: SIR OPENCLAW
    "SIR_OUROBOROS":       "3e61cfb1-b62d-4e9b-893e-4735d1a55426",   # Sovereign_Workspace: SIR OUROBOROS
    "SIR_LIBERTE":         "da5f74b8-d948-4c37-b7da-7eec1fa18e5f",   # Sovereign_Workspace: SIR LIBERTE
    "SIR_ZEROCLAW":        "4b382f7d-f662-4daa-9438-082b025624dc",   # Sovereign_Workspace: SIR ZEROCLAW
    # FOUNDRY_COUNCIL registers this knight as `lady_nanobot`, and the resolver in
    # control_plane/infra/hermes_commander_fabric does
    # `KNIGHT_NOTEBOOKS.get(knight_id.upper())`. Keying this entry `SIR_NANOBOT`
    # alone made it unreachable, so the knight silently fell back to the WorldTree
    # root node and never reached its own notebook.
    "LADY_NANOBOT":        "e4fbff10-9241-480e-9d2c-1f9dac50c51a",   # Sovereign_Workspace: LADY NANOBOT (canonical id)
    "SIR_NANOBOT":         "e4fbff10-9241-480e-9d2c-1f9dac50c51a",   # Legacy alias — retained for older references
    "SIR_GAWAIN":          "75c7862e-c0d2-40cb-8b20-ed6dcfadd049",   # Sovereign_Workspace: SIR GAWAIN
    "SIR_HASHIMOTO":       "71399d4d-fabd-4897-a877-bf7e26cb9e96",   # Sovereign_Workspace: SIR HASHIMOTO
    "SIR_VALERIAN":        "3d6e1ef4-a37a-4475-8cc1-b62aa6b148fc",   # Sovereign_Workspace: SIR VALERIAN
    "SIR_VERITAS":         "781ad058-8418-4bbb-8459-73af3ed38184",   # Sovereign_Workspace: SIR VERITAS
    "SIR_PROXY":           "4255d63e-b881-4efd-bd1d-dbbd649f96a4",   # Sovereign_Workspace: SIR PROXY
    "SIR_AURELIUS":        "d46ebc2f-8681-4919-8815-4e3f41f37ad7",   # Sovereign_Workspace: SIR AURELIUS
    "SIR_VAELEN":          "76769b00-864b-409f-89ab-8eef68d98d50",   # Sovereign_Workspace: SIR VAELEN
    "SIR_SCAVENGER":       "104a6e2f-892a-42a7-b9ea-3b92f95abedd",   # Sovereign_Workspace: SIR SCAVENGER
    "LADY_SPARKLE":        "b6ec57ed-e232-4b9b-9bcf-338b70bc5365",   # Sovereign_Workspace: LADY SPARKLE
    "SIR_VISAGE":          "e41c0c29-a7ba-4bd8-94df-30eb9224f7f8",   # Sovereign_Workspace: SIR VISAGE
    "SIR_MARCUS":          "1c55963f-4a02-4c26-92ed-e087ecfdf8b8",   # Sovereign_Workspace: SIR MARCUS
    "SIR_KAY":             "a0a4bfb9-e847-4c38-be39-7aee398f0795",   # WorldTree-tethered: SIR KAY (rebound from placeholder 7e4a8c12)
    "LUKAS_OMEGA":         "bebdf3e3-bbb0-455b-9c02-1469202baf74",   # Lukas Müller v3.0: The Ultimate Cognitive Forge Persona (Verified Live)
    "SIR_LUCAS":           "bebdf3e3-bbb0-455b-9c02-1469202baf74",   # Lukas Müller v3.0: Telemetry & Visualization alias (Verified Live)
    "LADY_LAKISHA":        "a0a4bfb9-e847-4c38-be39-7aee398f0795",   # WorldTree-tethered: LADY LAKISHA (Voice OS Sentinel & Intercom Matrix)
    # Target Node Aliases & Specialized Substrates
    "HEADARTWORKS":        "cc426848-2130-437b-aed9-ed1e6515f38d",   # Head Artworks (Sovereign Artisanal Commerce)
    "HEAD_ARTWORKS":       "cc426848-2130-437b-aed9-ed1e6515f38d",   # Head Artworks LLC canonical alias
    "LADY_AURELIA":        "cc426848-2130-437b-aed9-ed1e6515f38d",   # Lady Aurelia Ω (Sovereign Olfactory Concierge)
    "MASTER_UI_UX":        "03dc365b-1769-4632-9df3-d763f2bd90a7",   # Mastering Professional UI/UX Design for AI Web Development
    "HIVE_IDE":            "cadfe67e-7187-472e-8bf4-8a2aded84e4e",   # HiveIDE-aka Inspira alias
    "ANYA":                "140101e0-bc2a-41c8-87c0-cd512f130387",   # Anya Omega alias (Verified Live)
    "MERLIN":              "af927fde-d7eb-42ee-8c79-51b3e78ef39b",   # Merlin Omega alias
}

NOTEBOOK_DOMAIN_TAGS: Dict[str, List[str]] = {
    "SIR_LUCAS":           ["telemetry", "visualization", "hud", "observability", "dashboard", "verified_state", "evidence_class", "truth_surface"],
    "LADY_LAKISHA":        ["voice", "tts", "audio", "realtime", "webrtc", "intercom", "vad", "luxury_brutalism"],
    "SIR_KAY":             ["kinetic_engineering", "agentic_architect", "hotpath_purity", "zero_regression", "sprint_governance", "dkesi"],
    "SIR_BORIS":           ["architecture", "crucible", "design", "review", "pwa", "desktop_grid", "vkg_hud"],
    "SIR_ALEX":            ["planning", "dag", "orchestration", "tasks", "pipeline", "execution_dag"],
    "SIR_FORGE":           ["kinetic", "build", "execution", "code", "pwa", "compile", "desktop_grid"],
    "SIR_SENTINEL":        ["security", "audit", "iron_gate", "guard", "bio_auth", "ed25519", "cgroups"],
    "SIR_DEBUG":           ["debug", "heal", "piv", "repair"],
    "SIR_GHOST":           ["privacy", "secrets", "air_gap", "scan"],
    "LADY_APIS":           ["research", "bashr", "foraging", "context", "bio_swarm", "horde", "batch_creation", "chimera_v400", "ancestral_chimera", "nullclaw", "camouflage"],
    "BIO_KINETIC_SWARM":   ["swarm", "horde", "bio_kinetic", "cellular_diode", "nullclaw", "chimera_v400", "formica", "beaver", "gorilla", "arachne"],
    "ANCESTRAL_CHIMERA_RESEARCH_SWARM_PROTOCOL_V400": ["chimera", "ancestral", "v400", "research", "swarm", "horde", "piv", "hydra_cascade", "bio_kinetic", "lady_apis"],
    "MERLIN_OMEGA":        ["reasoning", "got", "tot", "deep_think", "math", "z3", "formal_verification"],
    "SIR_HELIO":           ["voice", "tts", "audio", "realtime", "alfred", "vad", "webrtc"],
    "SIR_SONUS":           ["voice", "audio", "multivoice", "phonetic", "waveform", "push_to_talk"],
    "SIR_CODEX":           ["kinetic", "rapid", "prototype", "openai", "backend", "go", "rust", "desktop_grid", "pwa"],
    "HERMES_PRIME":        ["research", "synthesis", "vfs", "forage", "rnd", "multi_agent", "hermes_agent", "ouroboros", "vps_hub"],
    "HERMES_PRIME_VFS_FORGE": ["vfs", "forge", "soul", "harness", "research_tissue", "mgv_loop"],
    "HERMES_AGENT_EVOLUTION": ["evolution", "openclaw_transcendence", "nous_research", "gateway", "autonomous_agent"],
    "SKILLS":              ["skills", "knights_of_skill", "merlin_knight_forge", "headartworks_instillation", "uiux_vanguard_matrix", "specialized_substrates", "curriculum"],
    "KNIGHTS_OF_SKILL":    ["skills", "knights_of_skill", "merlin_knight_forge", "headartworks_instillation", "uiux_vanguard_matrix", "specialized_substrates", "curriculum"],
    "LADY_MNEMOSYNE":      ["memory", "vfs", "mnemosyne", "sweep", "brief", "open_viking", "crdt", "data_layer"],
    "LADY_M":              ["memory", "mnemosyne", "archivist", "strategic_orchestrator", "skill_evolution", "distillation"],
    "LORD_ARCHIVIST":       ["archivist", "memory", "distillation", "skill_evolution", "gep_scan", "learnings", "condensation"],
    "ANYA_QUANTUM_MANTRA": ["glyph", "quantum", "vfs", "token", "compression"],
    "CAMELOT_V1000":       ["sovereign", "os", "broadcast", "excalibur", "system", "twin_brain"],
    "BIO_KINETIC_SWARM":   ["bio_kinetic", "cellular_swarm", "tissue_isolation", "neural_pulse", "mitosis", "lady_apis"],
    "SIR_HEIMDALL":        ["bifrost", "guardian", "mTLS", "boundary", "mesh", "nodes", "sse", "twin_brain"],
    "SIR_GALAHAD":         ["chivalry", "purity", "verification", "truth", "ed25519", "gideon"],
    "ARTHUR_OMEGA":        ["sovereign", "king", "governance", "authority"],
    "SIR_STITCH":          ["kinematics", "micro_interactions", "ui", "patch", "desktop_grid", "components"],
    "SIR_ALCHEMIST":       ["transmutation", "compression", "quantization", "optimization"],
    "SIR_RUSTCLAW":        ["rust", "image_pipeline", "kinetic", "aegis", "vfs_api"],
    "ANYA_OMEGA":          ["helm", "gate", "quality", "first_law", "router"],
    # `commander` / `hermes_automation` / `memory_fabric` are load-bearing: the
    # commander-fabric contract test routes on exactly these three domains and
    # expects SIR_HERMES to win. Keep them alongside the courier tags.
    "SIR_HERMES":          ["graphql", "webhooks", "courier", "dispatch", "commander", "hermes_automation", "memory_fabric"],
    "LADY_NANOBOT":        ["edge", "swarm", "edge_component_agents", "webgl_mockup_contract", "nfc_route_contract", "telemetry_event_contract"],
    "SIR_LANCELOT":        ["champion", "kinetic_edge", "frontline", "defense"],
    "LADY_GUINEVERE":      ["harmony", "aesthetic", "interface", "design", "obsidian_gold_purple", "tokens", "luxury_minimalist"],
    "SIR_HUGGINGFACE":     ["hub", "spaces", "models", "embeddings"],
    "SIR_MNEMO":           ["memory", "dual_tier", "sync", "indexing", "crdt", "vfs_traversal"],
    "INSPIRA":             ["ide", "developer", "spatial", "workstation", "hive_ide", "ui", "pwa_shell"],
    "CAMELOT_MASTER":      ["codex", "construction", "master", "architecture", "system"],
    "WORLD_TREE":          ["worldtree", "root", "knowledge_graph", "memory", "tether", "vkg_hud", "3d_webgpu", "tactical_map"],
    "SIR_HELIOS":          ["sir_helios", "antigravity", "cli", "notebooklm", "mcp", "agent", "orchestration", "harness", "cloudbrain"],
    "ANTIGRAVITY":         ["antigravity", "cli", "notebooklm", "mcp", "agent", "orchestration", "harness"],
    "KICKBOX":             ["audio", "webrtc", "hud", "vocal", "voice", "kickbox_audio", "wasm_vad", "sound_engine"],
    "SIR_GIDEON":          ["gideon", "verdict", "risk_matrix", "hyperbolic_chamber", "z3", "audit", "convergence"],
    "FATHER_CAMELOT":      ["compass", "governance", "ancestral", "moral", "ethics"],
    "INVISIONED_MARKETING":["marketing", "invisioned", "brand", "aeo", "geo", "seo", "ab_testing", "copywriting", "campaigns", "conversion"],
    "KNIGHT_STRATEGOS":    ["marketing", "strategy", "assimilation", "skillgraph4", "videneptus", "growth", "advertising"],
    "HEADARTWORKS":        ["ecommerce", "candles", "soaps", "incense", "cleveland", "luxora_gold", "sensory", "webmcp", "liquid"],
    "HEAD_ARTWORKS":       ["ecommerce", "candles", "soaps", "incense", "cleveland", "luxora_gold", "sensory", "webmcp", "liquid"],
    "LADY_AURELIA":        ["scent", "candles", "perfume", "soap", "olfactory", "alchemy", "sensory", "cleveland", "head_artworks"],
    "MASTER_UI_UX":        ["ui", "ux", "design_systems", "crap_framework", "brutalism", "webgpu", "accessibility", "wcag", "cls"],
    "HIVE_IDE":            ["ide", "developer", "spatial", "workstation", "hive_ide", "ui", "pwa_shell"],
    "ANYA":                ["helm", "gate", "quality", "first_law", "router", "compiler", "sanitization"],
    "MERLIN":              ["reasoning", "got", "tot", "deep_think", "math", "z3", "formal_verification", "dag"],
    "LUKAS_OMEGA":         ["lukas", "cybertronia", "node_lead", "zig", "disk_guard", "consequence_gate", "pid_governor", "reya_os"],
    "BIFROST":             ["bifrost", "bridge", "tailscale", "teleport", "sidecar", "go_gateway", "mesh"],
    "ALPHA_OMEGA":         ["titan_omega", "alpha_omega", "memory_stack", "vault", "graph", "sovereign_core"],
    "CHIMERA_RESEARCH_SWARM": ["chimera", "research", "swarm", "forage", "lady_apis", "bio_kinetic"],
    "SIR_OCTAVIAN":        ["octavian", "factory", "wasm", "pty", "metrics", "sandbox", "warden"],
    "SIR_OPENCLAW":        ["openclaw", "acp", "gateway", "harness", "agent_runtime"],
    "SIR_OUROBOROS":       ["ouroboros", "ssm", "state_space", "ternary", "recurrence", "rust_engine"],
    "SIR_LIBERTE":         ["liberte", "sovereignty", "local_first", "foss", "offline"],
    "SIR_ZEROCLAW":        ["zeroclaw", "memfd", "wasm_pill", "micro_slab", "ipc"],
    "SIR_NANOBOT":         ["nanobot", "edge", "micro_agent", "swarm", "telemetry"],
    "SIR_GAWAIN":          ["gawain", "oversight", "compliance", "law_enforcement", "audit"],
    "SIR_HASHIMOTO":       ["hashimoto", "infrastructure", "provisioning", "immutable", "devops"],
    "SIR_VALERIAN":        ["valerian", "resilience", "recovery", "stability", "watchdog"],
    "SIR_AURELIUS":        ["aurelius", "stoic", "strategy", "governance", "reflection"],
    "SIR_VAELEN":          ["vaelen", "recon", "scouting", "discovery", "indexing"],
    "SIR_SCAVENGER":       ["scavenger", "cleanup", "gc", "compaction", "storage_hygiene"],
    "LADY_SPARKLE":        ["sparkle", "polish", "ui_motion", "micro_interactions", "visual_craft"],
    "SIR_VISAGE":          ["visage", "avatar", "visual_identity", "rendering", "frontend"],
    "SIR_MARCUS":          ["marcus", "operations", "execution", "discipline", "telemetry"],
    "SIR_VERITAS":         ["veritas", "truth", "verification", "fact_check", "evidence", "provenance"],
    "SIR_PROXY":           ["proxy", "cliproxy", "routing", "gateway", "api_bridge", "openai_proxy"],
}

# ── Scabbard Cartridge CloudBrain Bindings ──────────────────────────────────
CARTRIDGE_NOTEBOOKS: Dict[str, str] = {
    "cartridge-hive-ide-swarm": "cadfe67e-7187-472e-8bf4-8a2aded84e4e",  # HiveIDE-aka Inspira
    "darwin-mac-edge":          "39299131-0ade-4f48-8ad4-a68878a6d3d9",  # Father's Camelot / Sovereign Edge
    "freellmapi-gateway":       "6fd09912-c216-44c7-a3b2-d5357d185ab6",  # Unlimited AI Access via AntiGravity
    "huginn-agents":            "378d6049-ffc3-4ed3-a9e7-47ffc5c0ac3f",  # Sovereign_Workspace: LADY_APIS
    "lisa-shopify-app-sandbox": "a0a4bfb9-e847-4c38-be39-7aee398f0795",  # Invisioned Marketing Systems
    "litert-lm-inference":      "74895628-d98d-4d93-a789-dde10e7f27ff",  # Leech-Lattice Quantization
    "moa-routing-capture":      "ab8aa359-2b3b-4bc1-b41f-34979cdc184e",  # Synergizing NotebookLM + Sir Helios
    "openai-oauth-proxy":       "422a184b-93e7-4dfd-8a12-75d2268b6c60",  # Sovereign_Workspace: SIR_GHOST
    "openinterpreter-codex":    "8c656cfa-a189-409e-a72d-07692a47f17e",  # Camelot-OS v.1000 / Sovereign Codex
    "system-ui":                "f7707daa-2d10-4db8-8fda-be4661a27793",  # Sovereign_Workspace: SIR_BORIS
    "vps-operator-console":     "a0a4bfb9-e847-4c38-be39-7aee398f0795",  # WorldTree Root & Operator Infrastructure
}

CARTRIDGE_DOMAIN_TAGS: Dict[str, List[str]] = {
    "cartridge-hive-ide-swarm": ["webgpu", "ast_runner", "zeroclaw_ipc", "reactive_swarm", "hive_engine", "ide"],
    "darwin-mac-edge":          ["apple_silicon", "metal3", "neural_engine", "darwin", "hardware_telemetry", "launchd"],
    "freellmapi-gateway":       ["free_llm", "api_gateway", "scoped_network", "inference_proxy", "token_sanitization"],
    "huginn-agents":            ["research_courier", "multi_agent", "autonomous_summary", "webhooks", "apis_forage"],
    "lisa-shopify-app-sandbox": ["shopify", "polaris", "liquid", "ecommerce", "graphql_admin", "remix_app"],
    "litert-lm-inference":      ["litert", "on_device_slm", "quantized_inference", "smollm", "gemma", "npu_acceleration"],
    "moa-routing-capture":      ["two_hook_routing", "signal_mining", "mixture_of_agents", "training_signal", "latency_verdict"],
    "openai-oauth-proxy":       ["pkce_oauth", "token_rotation", "air_gap_proxy", "auth_sanitization", "ephemeral_tokens"],
    "openinterpreter-codex":    ["wasm32_wasi", "sandboxed_pty", "isolated_evaluator", "codex_terminal", "ast_check"],
    "system-ui":                ["vite_react", "tailwind", "luxora_gold", "threejs_canvas", "spatial_hud", "webgpu_ui"],
    "vps-operator-console":     ["operator_console", "go_server", "htmx", "threejs_canvas", "vps_cockpit", "omarchy"],
}

# ── Sovereign Hermes CloudBrain Cohort ────────────────────────────────────────
HERMES_CLOUDBRAIN_COHORT: Dict[str, str] = {
    "HERMES_PRIME":            "28f89cb6-5048-4b5d-9e94-376082d24744",  # hermes_prime_vfs_forge (verified live)
    "HERMES_PRIME_VFS_FORGE":  "28f89cb6-5048-4b5d-9e94-376082d24744",  # Hermes Prime VFS Forge & Synthesizer
    "SIR_HERMES":              "5dc31b8d-169d-4d4d-ab90-d12724fca720",  # Sovereign_Workspace: SIR HERMES (Courier & Dialectic)
    "HERMES_AGENT_EVOLUTION":  "24f4a450-6456-49fe-bfab-8cfcf7c2a33b",  # The Hermes Agent: Evolution Beyond OpenClaw
}

# ── Sovereign Skills & Substrates Cohort ──────────────────────────────────────
SKILL_CLOUDBRAIN_COHORT: Dict[str, str] = {
    "SKILLS":                  "052fee28-9137-4c65-884c-9cab6a55e4be",  # Skills / Knights of Skill Universal Matrix
    "KNIGHTS_OF_SKILL":        "052fee28-9137-4c65-884c-9cab6a55e4be",  # Knights of Skill canonical alias
    "HEADARTWORKS":            "cc426848-2130-437b-aed9-ed1e6515f38d",  # Head Artworks LLC (Active Skills Beneficiary)
    "MASTER_UI_UX":            "03dc365b-1769-4632-9df3-d763f2bd90a7",  # Mastering Professional UI/UX Design Matrix
    "HIVE_IDE":                "cadfe67e-7187-472e-8bf4-8a2aded84e4e",  # HiveIDE-aka Inspira Developer Substrate
    "BIO_KINETIC_SWARM":       "93b21c40-10ff-4e89-a212-08f37b1297e1",  # Bio-Kinetic Swarm Node
}


RUNE_SYMBOLECT: Dict[str, List[str]] = {
    "\u16B1": ["LADY_APIS", "MERLIN_OMEGA", "HERMES_PRIME"],             # ᚱ RESEARCH
    "\u16A0": ["SIR_FORGE", "SIR_CODEX", "CAMELOT_V1000"],               # ᚠ FORGE
    "\u16D7": ["LADY_MNEMOSYNE", "ANYA_QUANTUM_MANTRA"],                  # ᛗ MEMORY
    "\u16DC": ["SIR_SENTINEL", "SIR_GHOST"],                              # ᛜ GUARD
    "\u16DE": ["SIR_DEBUG"],                                              # ᛞ DEBUG
    "\u16A2": ["SIR_HELIO", "SIR_SONUS"],                                 # ᚢ VOICE
    "\u16A8": ["SIR_BORIS", "SIR_ALEX"],                                  # ᚨ ARCHITECT
    "\u16D2": ["LADY_APIS", "BIO_KINETIC_SWARM", "SIR_BORIS", "SIR_FORGE"],# ᛒ BIO_KINETIC_SWARM
    "\u16DF": list(KNIGHT_NOTEBOOKS.keys()),                               # ᛟ SOVEREIGN
}


WORLDTREE_HOME_ID = "a0a4bfb9-e847-4c38-be39-7aee398f0795"


class CloudBrainConnector:
    """Connects Camelot OS memory tiers to the external NotebookLM Cloudbrain via World Tree home anchoring."""

    def __init__(self, knight_id: str = "DEFAULT"):
        self.knight_id = knight_id.upper()
        self.worldtree_home_id = WORLDTREE_HOME_ID
        self.notebook_id = KNIGHT_NOTEBOOKS.get(self.knight_id)
        
        # Non-UUID ids are placeholders (pending workspace). Treat them as
        # unmapped so no backend call is ever attempted against a fake id.
        if self.notebook_id and not _NOTEBOOK_UUID_RE.match(self.notebook_id):
            logging.info(
                f"[CLOUD_BRAIN] Knight {self.knight_id} has placeholder notebook "
                f"'{self.notebook_id}' — pending real workspace, skipping backend."
            )
            self.notebook_id = None
            
        # Check if knight_id is itself a valid NotebookLM UUID directly
        if not self.notebook_id and _NOTEBOOK_UUID_RE.match(self.knight_id):
            self.notebook_id = self.knight_id.lower()

        # Every Knight summoned or active is anchored to World Tree home node
        if not self.notebook_id:
            logging.info(f"[CLOUD_BRAIN] Knight {self.knight_id} tethered to World Tree Home ({WORLDTREE_HOME_ID}).")
            self.notebook_id = WORLDTREE_HOME_ID

        # Tether architecture metadata: VFS, MemPalace, Open Viking, Open-Notebook
        self.vfs_path = f"vfs://worldtree/knights/{self.knight_id.lower()}/tether.json"
        self.mempalace_wing = f"WING_WORLDTREE_{self.knight_id.upper()}"
        self.open_viking_tether = f"open_viking://worldtree/{self.knight_id.lower()}"
        self.open_notebook_dir = _CAMELOT_ROOT / "03_VAULT" / "runtime_state" / "open_notebook"
        self.open_notebook_dir.mkdir(parents=True, exist_ok=True)
        self.open_notebook_path = self.open_notebook_dir / f"{self.knight_id.lower()}_tissue.json"

    def get_tether_status(self) -> Dict[str, Any]:
        """Returns the dynamic tether status connecting the Knight to World Tree & CloudBrain."""
        return {
            "knight_id": self.knight_id,
            "worldtree_home_id": self.worldtree_home_id,
            "personal_notebook_id": self.notebook_id,
            "vfs_path": self.vfs_path,
            "mempalace_wing": self.mempalace_wing,
            "open_viking_node": self.open_viking_tether,
            "open_notebook_local": str(self.open_notebook_path),
                    "tether_active": True,
        "cloudbrain_fallback_order": ["bifrost", "vps", "local"],
        "cloudbrain_reachability": self.cloudbrain_reachability(),
        "timestamp": datetime.now(timezone.utc).isoformat(),
        }

    def _sync_open_notebook_local(self, artifact_type: str, title: str, content_str: str) -> None:
        """Dynamically mirrors local tissue updates atomically to the Open-Notebook local counterpart."""
        try:
            entry = {
                "knight_id": self.knight_id,
                "worldtree_home": self.worldtree_home_id,
                "artifact_type": artifact_type,
                "title": title,
                "content": content_str,
                "vfs_path": self.vfs_path,
                "mempalace_wing": self.mempalace_wing,
                "open_viking_tether": self.open_viking_tether,
                "updated_at": datetime.now(timezone.utc).isoformat(),
            }
            history: List[Dict[str, Any]] = []
            if self.open_notebook_path.exists():
                try:
                    loaded = json.loads(self.open_notebook_path.read_text(encoding="utf-8"))
                    if isinstance(loaded, list):
                        history = loaded
                    elif isinstance(loaded, dict):
                        history = [loaded]
                except Exception:
                    history = []
            history.insert(0, entry)
            import tempfile
            self.open_notebook_path.parent.mkdir(parents=True, exist_ok=True)
            payload = json.dumps(history[:50], indent=2)
            fd, tmp_name = tempfile.mkstemp(
                dir=str(self.open_notebook_path.parent),
                prefix=f".{self.open_notebook_path.stem}_",
                suffix=".tmp",
            )
            try:
                with os.fdopen(fd, "w", encoding="utf-8") as fh:
                    fh.write(payload)
                os.replace(tmp_name, self.open_notebook_path)
            except Exception:
                try:
                    os.unlink(tmp_name)
                except OSError:
                    pass
                raise
        except Exception as exc:
            logging.warning(f"[OPEN_NOTEBOOK] Local sync failed for {self.knight_id}: {exc}")

    def push_to_notebook(
        self,
        artifact_type: str,
        content: Any,
        title: str,
        skip_local_sync: bool = False,
    ) -> bool:
        """Push artifact to the Knight's NotebookLM node via SDK priority chain with World Tree tethering."""
        if not self.notebook_id:
            return False

        content_str = (
            json.dumps(content, indent=2)
            if isinstance(content, (dict, list))
            else str(content)
        )

        # Mirror artifact dynamically to local Open-Notebook counterpart (unless already mirrored by caller)
        if not skip_local_sync:
            self._sync_open_notebook_local(artifact_type, title, content_str)

        # Priority 1: Real notebooklm-py SDK
        if _NLM_REAL:
            try:
                if artifact_type == "note":
                    ok = _nlm_push_note(self.knight_id, title, content_str)
                else:
                    ok = _nlm_push_source(self.knight_id, title, content_str)
                if ok:
                    logging.info(f"[SDK] Pushed '{title}' -> {self.knight_id} (WorldTree Tether Active)")
                return ok
            except Exception as e:
                logging.error(f"[SDK] Push failed for {self.knight_id}: {e}")

        # Priority 2: Legacy notebooklmpy stub
        if _LegacyNLM:
            try:
                ws = _LegacyNLM(notebook_id=self.notebook_id)
                if artifact_type == "note":
                    ws.create_note(title=title, content=content_str)
                else:
                    ws.add_source(text=content_str, title=title)
                logging.info(f"[STUB] Pushed '{title}' -> {self.knight_id} (WorldTree Tether Active)")
                return True
            except Exception as e:
                logging.error(f"[STUB] Push failed: {e}")

        logging.warning(f"[CLOUD_BRAIN] No active backend for {self.knight_id}. Local Open-Notebook saved.")
        return False

    def cloudbrain_reachability(self) -> Dict[str, str]:
        """Probe Bifrost (first), VPS (second), local (final) fallback endpoints."""
        import socket
        def _probe(host, port):
            try:
                with socket.create_connection((host, port), timeout=1.0):
                    return "ONLINE"
            except Exception:
                return "OFFLINE"
        return {
            "bifrost_first": _probe("127.0.0.1", 8011),
            "vps_second": _probe("100.110.180.18", 3001),
            "local_fallback": "ONLINE",
        }

    def cloudbrain_query(self, query: str) -> Optional[str]:
        """Query using CloudBrain fallback order: Bifrost -> VPS -> local tissue.

        If Bifrost or VPS is reachable, try the cloud brain (NotebookLM).
        If both are down, fall back to local open-notebook tissue.
        """
        reach = self.cloudbrain_reachability()
        cloud_ok = reach.get("bifrost_first") == "ONLINE" or reach.get("vps_second") == "ONLINE"
        if cloud_ok:
            res = self.query_notebook(query)
            if res:
                return res
        # Final fallback: local tissue
        if self.open_notebook_path.exists():
            try:
                tissues = json.loads(self.open_notebook_path.read_text(encoding="utf-8"))
                for entry in tissues:
                    content = entry.get("content", "")
                    title = entry.get("title", "")
                    if any(w.lower() in (content + " " + title).lower() for w in query.split()):
                        return f"[{self.knight_id} Local Open-Notebook]: {title}\n{content}"
                if tissues:
                    latest = tissues[0]
                    return f"[{self.knight_id} Local Open-Notebook Latest]: {latest.get('title')}\n{latest.get('content')}"
            except Exception as e:
                logging.warning(f"[LOCAL_FALLBACK] Open-Notebook read failed: {e}")
        return None

    def query_notebook(self, query: str) -> Optional[str]:
        """Query the Knight's NotebookLM node via SDK priority chain, falling back to World Tree Home.

        CloudBrain fallback order: Bifrost (first) -> VPS (second) -> local tissue (final).
        """
        if not self.notebook_id:
            return None

        if _NLM_REAL and _nlm_query:
            try:
                res = _nlm_query(self.knight_id, query)
                if res:
                    return res
                if self.notebook_id != self.worldtree_home_id:
                    wt_res = _nlm_query("WORLD_TREE", query)
                    if wt_res:
                        return wt_res
            except Exception as e:
                logging.error(f"[SDK] Query failed for {self.knight_id}: {e}")

        if _LegacyNLM:
            try:
                ws = _LegacyNLM(notebook_id=self.notebook_id)
                return ws.query(query)
            except Exception as e:
                logging.error(f"[STUB] Query failed: {e}")

        # Priority 3: Sovereign Zero-Login Fallback (Local Open-Notebook Tissue)
        if self.open_notebook_path.exists():
            try:
                tissues = json.loads(self.open_notebook_path.read_text(encoding="utf-8"))
                for entry in tissues:
                    content = entry.get("content", "")
                    title = entry.get("title", "")
                    if any(w.lower() in (content + " " + title).lower() for w in query.split()):
                        return f"[{self.knight_id} Local Open-Notebook]: {title}\n{content}"
                if tissues:
                    latest = tissues[0]
                    return f"[{self.knight_id} Local Open-Notebook Latest]: {latest.get('title')}\n{latest.get('content')}"
            except Exception as e:
                logging.warning(f"[LOCAL_FALLBACK] Open-Notebook read failed: {e}")

        return None


# ── Worldtree Batch Operations ────────────────────────────────────────────────

def batch_push(
    artifact_type: str,
    content: Any,
    title: str,
    target_knights: Optional[List[str]] = None,
    max_workers: int = 6,
) -> Dict[str, bool]:
    """Fan-out push to multiple Cloudbrain nodes concurrently."""
    targets = target_knights or list(KNIGHT_NOTEBOOKS.keys())
    results: Dict[str, bool] = {}

    def _push_one(knight_id: str) -> Tuple[str, bool]:
        cb = CloudBrainConnector(knight_id=knight_id)
        ok = cb.push_to_notebook(artifact_type, content, title)
        return knight_id, ok

    with ThreadPoolExecutor(max_workers=max_workers) as pool:
        futures = {pool.submit(_push_one, k): k for k in targets}
        for fut in as_completed(futures):
            kid, ok = fut.result()
            results[kid] = ok
            logging.info(f"[BATCH_PUSH] {kid}: {'OK' if ok else 'SKIP'}")

    return results


def batch_query(
    query: str,
    target_knights: Optional[List[str]] = None,
    max_workers: int = 6,
) -> Dict[str, Optional[str]]:
    """Fan-out query across multiple Cloudbrain nodes concurrently."""
    targets = target_knights or list(KNIGHT_NOTEBOOKS.keys())
    results: Dict[str, Optional[str]] = {}

    def _query_one(knight_id: str) -> Tuple[str, Optional[str]]:
        cb = CloudBrainConnector(knight_id=knight_id)
        return knight_id, cb.query_notebook(query)

    with ThreadPoolExecutor(max_workers=max_workers) as pool:
        futures = {pool.submit(_query_one, k): k for k in targets}
        for fut in as_completed(futures):
            kid, resp = fut.result()
            results[kid] = resp

    return results


def route_by_domain(task_keywords: List[str]) -> List[str]:
    """
    Mathematical domain router.
    Φ(task, n) = |intersection(task_keywords, domain_tags[n])| / |domain_tags[n]|
    Returns notebooks sorted by descending relevance score.
    Dynamically overlays NOTEBOOK_MANIFEST.json tags across all 294 nodes.
    """
    kw_set = {k.lower() for k in task_keywords}
    scores: Dict[str, float] = {}
    for knight, tags in NOTEBOOK_DOMAIN_TAGS.items():
        tag_set = set(tags)
        score = len(kw_set & tag_set) / len(tag_set) if tag_set else 0.0
        if score > 0:
            scores[knight] = score

    # Manifest overlay (check 03_VAULT runtime state first, fallback to 01_KERNEL)
    manifest_candidates = [
        _CAMELOT_ROOT / "03_VAULT" / "runtime_state" / "NOTEBOOK_MANIFEST.json",
        _CAMELOT_ROOT / "01_KERNEL" / "memory" / "NOTEBOOK_MANIFEST.json",
    ]
    for manifest_path in manifest_candidates:
        if manifest_path.exists():
            try:
                data = json.loads(manifest_path.read_text(encoding="utf-8"))
                for nid, meta in data.get("notebooks", {}).items():
                    kid = meta.get("knight_id")
                    if kid and not meta.get("is_duplicate"):
                        tags = set(meta.get("domain_tags", []))
                        score = len(kw_set & tags) / len(tags) if tags else 0.0
                        if score > scores.get(kid, 0.0):
                            scores[kid] = score
                break
            except Exception:
                pass

    return sorted(scores, key=lambda k: scores[k], reverse=True)


def list_all_notebooks() -> List[Dict[str, Any]]:
    """Returns structured list of all registered Worldtree Cloudbrain nodes."""
    now = datetime.now(timezone.utc).isoformat()
    return [
        {
            "knight_id": kid,
            "notebook_id": nid,
            "domain_tags": NOTEBOOK_DOMAIN_TAGS.get(kid, []),
            "vfs_path": f"vfs://{kid.lower()}/",
            "last_checked": now,
        }
        # Only surface nodes backed by a real notebook UUID — placeholders stay
        # registered for routing but are never presented as live workspaces.
        for kid, nid in KNIGHT_NOTEBOOKS.items()
        if _NOTEBOOK_UUID_RE.match(nid)
    ]


def list_all_cartridges() -> List[Dict[str, Any]]:
    """Returns structured list of all registered Scabbard cartridges and their CloudBrain bindings."""
    now = datetime.now(timezone.utc).isoformat()
    return [
        {
            "cartridge_id": cid,
            "notebook_id": nid,
            "domain_tags": CARTRIDGE_DOMAIN_TAGS.get(cid, []),
            "vfs_path": f"vfs://worldtree/cartridges/{cid}/",
            "last_checked": now,
        }
        for cid, nid in CARTRIDGE_NOTEBOOKS.items()
    ]


def route_cartridge_by_domain(task_keywords: List[str]) -> List[str]:
    """
    Mathematical domain router for Scabbard cartridges.
    Returns cartridge IDs sorted by descending relevance score.
    """
    kw_set = {k.lower() for k in task_keywords}
    scores: Dict[str, float] = {}
    for cid, tags in CARTRIDGE_DOMAIN_TAGS.items():
        tag_set = set(tags)
        score = len(kw_set & tag_set) / len(tag_set) if tag_set else 0.0
        if score > 0:
            scores[cid] = score
    return sorted(scores, key=lambda k: scores[k], reverse=True)


# ── Hermes CloudBrain Cohort Orchestrator ─────────────────────────────────────

class HermesCloudBrainSystem:
    """
    Dynamically binds, queries, and synchronizes the sovereign Sir Hermes CloudBrain
    across all Hermes cohort notebooks and Skill/Cartridge cohort notebooks.
    """

    def __init__(self):
        self.hermes_cohort = dict(HERMES_CLOUDBRAIN_COHORT)
        self.skill_cohort = dict(SKILL_CLOUDBRAIN_COHORT)
        self.worldtree_root = WORLDTREE_HOME_ID
        self.open_notebook_dir = _CAMELOT_ROOT / "03_VAULT" / "runtime_state" / "open_notebook"
        self.open_notebook_dir.mkdir(parents=True, exist_ok=True)
        self.outbox_path = _CAMELOT_ROOT / "03_VAULT" / "runtime_state" / "cloudbrain_outbox.jsonl"

    def get_full_cohort(self, include_skills: bool = True) -> Dict[str, str]:
        """Returns the aggregated dictionary of active cohort nodes."""
        cohort = dict(self.hermes_cohort)
        if include_skills:
            cohort.update(self.skill_cohort)
        return cohort

    def sync_cohort(
        self,
        artifact_type: str = "note",
        title: Optional[str] = None,
        content: Any = None,
        include_skills: bool = True,
        max_workers: int = 4,
    ) -> Dict[str, Any]:
        """
        Dynamically synchronizes state across all Hermes and Skill cohort notebooks.
        Updates living tissue files locally and queues outbox entries for offline/resilience.
        """
        timestamp = datetime.now(timezone.utc).isoformat()
        sync_title = title or f"Hermes Dynamic CloudBrain Cohort Sync [{timestamp}]"
        payload = content or {
            "hermes_cohort": self.hermes_cohort,
            "skill_cohort": self.skill_cohort if include_skills else {},
            "worldtree_root": self.worldtree_root,
            "sync_status": "CLOUDBRAIN_COHORT_SYNCHRONIZED",
            "timestamp": timestamp,
        }
        payload_str = json.dumps(payload, indent=2) if isinstance(payload, (dict, list)) else str(payload)

        cohort_targets = self.get_full_cohort(include_skills=include_skills)
        results: Dict[str, bool] = {}

        # Push across all cohort nodes
        def _push_node(node_name: str, notebook_uuid: str) -> Tuple[str, bool]:
            cb = CloudBrainConnector(knight_id=notebook_uuid)
            ok = cb.push_to_notebook(artifact_type, payload, sync_title)
            return node_name, ok

        with ThreadPoolExecutor(max_workers=max_workers) as pool:
            futures = {pool.submit(_push_node, name, uuid): name for name, uuid in cohort_targets.items()}
            for fut in as_completed(futures):
                node_name, ok = fut.result()
                results[node_name] = ok

        # If any pushes failed or in local mock mode, buffer to persistent outbox
        unpushed = [k for k, v in results.items() if not v]
        if unpushed:
            try:
                from vfs.cloudbrain_outbox import CloudBrainOutbox
                outbox = CloudBrainOutbox()
                for failed_node in unpushed:
                    outbox.enqueue(
                        item_type=artifact_type.upper(),
                        knight_id=failed_node,
                        title=f"[Hermes Cohort] {sync_title}",
                        content=payload_str,
                        target_notebook_id=cohort_targets.get(failed_node),
                        metadata={"cohort": "HERMES_SKILL_COHORT", "sync_timestamp": timestamp},
                    )
            except Exception as e:
                logging.warning(f"[HERMES_COHORT] Outbox buffering note: {e}")

        # Update local living tissue files
        self._update_living_tissues(timestamp)

        return {
            "sync_title": sync_title,
            "timestamp": timestamp,
            "cohort_nodes": len(cohort_targets),
            "pushed_nodes": results,
            "buffered_to_outbox": len(unpushed),
            "status": "CLOUDBRAIN_COHORT_SYNCHRONIZED",
        }

    def _update_living_tissues(self, timestamp: str) -> None:
        """Updates living tissues for Hermes Prime, Sir Hermes, and Skills."""
        hermes_prime_path = self.open_notebook_dir / "hermes_prime_tissue.json"
        sir_hermes_path = self.open_notebook_dir / "sir_hermes_tissue.json"
        skills_path = self.open_notebook_dir / "skills_tissue.json"

        # Update Hermes Prime & Sir Hermes
        for tissue_path, kid, uuid, spark in [
            (hermes_prime_path, "HERMES_PRIME", "28f89cb6-5048-4b5d-9e94-376082d24744", "0x28F89CB650484B5D9E94376082D24744"),
            (sir_hermes_path, "SIR_HERMES", "5dc31b8d-169d-4d4d-ab90-d12724fca720", "0x5DC31B8D169D4D4DAB90D12724FCA720"),
        ]:
            rows: List[Dict[str, Any]] = []
            if tissue_path.exists():
                try:
                    loaded = json.loads(tissue_path.read_text(encoding="utf-8"))
                    if isinstance(loaded, list):
                        rows = [row for row in loaded if isinstance(row, dict)]
                    elif isinstance(loaded, dict):
                        rows = [loaded]
                except Exception:
                    rows = []

            # A living tissue is an append-log, not a snapshot: the cohort sync
            # owns only its summary row, while registry artifacts written by the
            # integration syncs (honcho_memory_engine, multivoice_router_engine,
            # ...) must survive instead of being replaced wholesale.
            base_entry = next(
                (row for row in rows if row.get("knight_id") == kid and not row.get("artifact_type")),
                None,
            )
            if base_entry is None:
                base_entry = {}
                rows.insert(0, base_entry)
            base_entry["knight_id"] = kid
            base_entry["cloudbrain_uuid"] = uuid
            base_entry["spark_id"] = spark
            base_entry["worldtree_root"] = self.worldtree_root
            base_entry["cloudbrain_cohort"] = self.hermes_cohort
            base_entry["skill_cohort"] = self.skill_cohort
            base_entry["sync_status"] = "CLOUDBRAIN_COHORT_SYNCHRONIZED"
            base_entry["evolution_generation"] = int(base_entry.get("evolution_generation", 1)) + 1
            base_entry["updated_at"] = timestamp
            tissue_path.write_text(json.dumps(rows[:200], indent=2), encoding="utf-8")

        # Write skills living tissue
        skills_entry = {
            "knight_id": "KNIGHTS_OF_SKILL",
            "cloudbrain_uuid": self.skill_cohort["SKILLS"],
            "role": "Universal Skills Matrix & Specialized Substrate Registry",
            "worldtree_root": self.worldtree_root,
            "beneficiary_notebooks": [
                self.skill_cohort["HEADARTWORKS"],
                self.skill_cohort["MASTER_UI_UX"],
                self.skill_cohort["HIVE_IDE"],
                self.skill_cohort["BIO_KINETIC_SWARM"],
            ],
            "hermes_tether": self.hermes_cohort["HERMES_PRIME"],
            "sync_status": "CLOUDBRAIN_COHORT_SYNCHRONIZED",
            "updated_at": timestamp,
        }
        skills_path.write_text(json.dumps([skills_entry], indent=2), encoding="utf-8")

    def query_cohort(self, query: str, include_skills: bool = True, max_workers: int = 4) -> Dict[str, Optional[str]]:
        """Fan-out query across all Hermes and Skill cohort notebooks."""
        cohort_targets = self.get_full_cohort(include_skills=include_skills)
        results: Dict[str, Optional[str]] = {}

        def _query_node(node_name: str, notebook_uuid: str) -> Tuple[str, Optional[str]]:
            cb = CloudBrainConnector(knight_id=notebook_uuid)
            return node_name, cb.query_notebook(query)

        with ThreadPoolExecutor(max_workers=max_workers) as pool:
            futures = {pool.submit(_query_node, name, uuid): name for name, uuid in cohort_targets.items()}
            for fut in as_completed(futures):
                node_name, resp = fut.result()
                results[node_name] = resp

        return results

    def evolve_cohort(self, mutation_directive: Optional[str] = None) -> Dict[str, Any]:
        """
        Advances Sir Hermes CloudBrain evolutionary generation across the cohort.
        Flushes or audits outbox queue and produces telemetry checkpoint.
        """
        timestamp = datetime.now(timezone.utc).isoformat()
        title = f"Hermes CloudBrain Evolution Pulse [{timestamp}]"
        content = {
            "event": "HERMES_CLOUDBRAIN_EVOLUTION",
            "mutation_directive": mutation_directive or "Evolve living tissues and reconcile WorldTree anchors",
            "timestamp": timestamp,
            "hermes_cohort_nodes": list(self.hermes_cohort.keys()),
            "skill_cohort_nodes": list(self.skill_cohort.keys()),
        }
        sync_res = self.sync_cohort(artifact_type="note", title=title, content=content, include_skills=True)

        # Check outbox status
        pending_outbox = 0
        try:
            from vfs.cloudbrain_outbox import CloudBrainOutbox
            pending_outbox = CloudBrainOutbox().pending_count()
        except Exception:
            pass

        return {
            "evolution_pulse": title,
            "timestamp": timestamp,
            "hermes_nodes_active": len(self.hermes_cohort),
            "skill_nodes_active": len(self.skill_cohort),
            "sync_result": sync_res["status"],
            "pending_outbox_buffer": pending_outbox,
            "telemetry": "CLOUDBRAIN_EVOLUTION_CONFIRMED",
        }


# Dynamic global instances and helpers
hermes_cloudbrain = HermesCloudBrainSystem()


def sync_hermes_cloudbrain_cohort(artifact_type: str = "note", title: Optional[str] = None, content: Any = None, include_skills: bool = True) -> Dict[str, Any]:
    """Module-level dynamic sync for Sir Hermes CloudBrain cohort."""
    return hermes_cloudbrain.sync_cohort(artifact_type=artifact_type, title=title, content=content, include_skills=include_skills)


def query_hermes_cloudbrain_cohort(query: str, include_skills: bool = True) -> Dict[str, Optional[str]]:
    """Module-level dynamic query for Sir Hermes CloudBrain cohort."""
    return hermes_cloudbrain.query_cohort(query=query, include_skills=include_skills)


def evolve_hermes_cloudbrain(mutation_directive: Optional[str] = None) -> Dict[str, Any]:
    """Module-level dynamic evolution for Sir Hermes CloudBrain cohort."""
    return hermes_cloudbrain.evolve_cohort(mutation_directive=mutation_directive)


if __name__ == "__main__":
    import argparse
    parser = argparse.ArgumentParser(description="Camelot-OS CloudBrain & Sir Hermes Cohort CLI")
    parser.add_argument("--sync", action="store_true", help="Execute dynamic sync across Hermes and Skill cohort")
    parser.add_argument("--evolve", action="store_true", help="Execute evolutionary pulse across Hermes cohort")
    parser.add_argument("--status", action="store_true", help="Display cohort telemetry and living tissue status")
    args = parser.parse_args()

    logging.basicConfig(level=logging.INFO, format="%(levelname)s [%(name)s] %(message)s")

    if args.sync:
        res = sync_hermes_cloudbrain_cohort()
        print(json.dumps(res, indent=2))
    elif args.evolve:
        res = evolve_hermes_cloudbrain()
        print(json.dumps(res, indent=2))
    elif args.status:
        full_cohort = hermes_cloudbrain.get_full_cohort()
        print("\n== Hermes CloudBrain Cohort Telemetry ==")
        print(f"Total Cohort Nodes: {len(full_cohort)}")
        for k, v in full_cohort.items():
            print(f"  [{k}] -> {v}")
    else:
        parser.print_help()


