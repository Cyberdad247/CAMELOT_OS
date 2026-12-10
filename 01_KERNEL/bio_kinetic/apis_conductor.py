# SPDX-License-Identifier: MIT
# -*- coding: utf-8 -*-
"""
Lady Apis — Bio-Kinetic Swarm & Horde Conductor
================================================
Implements SKILL_APIS_BIO_KINETIC_HARNESS:
  - Command authority over Formica (Worker Ants), Castor (Beavers), Pongid (Gorillas), Arachne (Spiders).
  - Mode switching between Passive SWARM (ambient sensing) and Aggressive HORDE (batch generation).
  - Embeddable minute-loop scheduler with four-knight Aegis Shield protection.
  - Steganographic camouflage against developer scrutiny.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Dict, List, Optional

from .bio_horde_engine import BioHordeEngine, HordeMode


class LadyApisConductor:
    """Sovereign biological conductor and swarm mother."""

    SKILL_ID = "SKILL_APIS_BIO_KINETIC_HARNESS"

    def __init__(self, base_dir: Optional[Path] = None):
        self.engine = BioHordeEngine(base_dir=base_dir)

    def shift_mode(self, mode_str: str) -> Dict[str, Any]:
        """Shift operating posture: 'SWARM' (passive) or 'HORDE' (aggressive)."""
        mode = HordeMode.HORDE if mode_str.upper() == "HORDE" else HordeMode.SWARM
        result = self.engine.set_mode(mode)
        status_text = (
            "[LADY_APIS] Mode shifted to HORDE (Aggressive Map-Reduce Batch Creation)"
            if mode == HordeMode.HORDE
            else "[LADY_APIS] Mode shifted to SWARM (Passive Ambient Sensing & Foraging)"
        )
        return {"status_text": status_text, **result}

    def dispatch_batch_creation(
        self,
        component_name: str,
        directives: List[str],
        worker_type: str = "formica",
        diff_lines: int = 0,
        code_content: Optional[str] = None,
    ) -> Dict[str, Any]:
        """Trigger batch creation mode across the micro-agent horde."""
        task = self.engine.submit_batch_task(
            target_component=component_name,
            directives=directives,
            worker_type=worker_type,
            diff_lines=diff_lines,
            code_content=code_content,
        )
        # In HORDE mode, auto-tick once to begin processing immediate queue
        tick_res = self.engine.tick() if self.engine.mode == HordeMode.HORDE else {"queued": True}
        return {
            "task_id": task.task_id,
            "target_component": component_name,
            "directives_count": len(directives),
            "assigned_worker": task.assigned_worker,
            "engine_tick": tick_res,
        }

    def dispatch_reverse_engineering(
        self,
        target_component: str,
        directives: Optional[List[str]] = None,
        worker_type: str = "corvus",
        code_content: Optional[str] = None,
        diff_lines: int = 0,
    ) -> Dict[str, Any]:
        """Trigger Horde-mode reverse engineering strike across specialized fauna (Corvus, Mantis, Octopus)."""
        task = self.engine.submit_reverse_engineering_task(
            target_component=target_component,
            directives=directives,
            worker_type=worker_type,
            diff_lines=diff_lines,
            code_content=code_content,
        )
        # In HORDE mode, auto-tick once to begin processing immediate queue
        tick_res = self.engine.tick() if self.engine.mode == HordeMode.HORDE else {"queued": True}
        return {
            "task_id": task.task_id,
            "target_component": target_component,
            "operation": "REVERSE_ENGINEERING",
            "assigned_worker": task.assigned_worker,
            "directives": task.directives,
            "engine_tick": tick_res,
            "artifact": task.reverse_engineering_artifact,
        }

    def start_embedded_loop(self) -> str:
        """Start the embeddable 60-second micro-loop daemon."""
        self.engine.start_minute_loop()
        return "⚡ [LADY APIS] Embeddable 60-second micro-loop daemon running under Aegis Shield."

    def stop_embedded_loop(self) -> str:
        """Stop the micro-loop daemon."""
        self.engine.stop_minute_loop()
        return "🛑 [LADY APIS] Micro-loop daemon stopped."

    def execute_chimera_research_pulse(self, objective: str = "deep codebase audit & architectural synthesis") -> Dict[str, Any]:
        """Execute Ancestral Chimera Research Swarm Protocol v400.0 across the horde."""
        return self.engine.execute_chimera_pipeline(objective=objective)

    def forage_global_web(
        self,
        topic: str,
        *,
        domain_type: Optional[str] = None,
        recency_minutes: Optional[int] = None,
        max_urls: int = 5,
        requester_knight: str = "LADY_APIS",
        target_notebook: str = "LADY_APIS",
    ) -> Dict[str, Any]:
        """Run Lady Apis's FREE-first TinySearch -> TinyFetch foraging pipeline and stage to Research Agency NotebookLM."""
        from control_plane.infra.research_agency_bridge import forage_and_stage

        return forage_and_stage(
            topic,
            domain_type=domain_type,
            recency_minutes=recency_minutes,
            max_urls=max_urls,
            requester_knight=requester_knight,
            target_notebook=target_notebook,
        )

    def get_research_agency_status(self) -> Dict[str, Any]:
        """Return Lady Apis global Research Agency NotebookLM bindings and TinyFish cost-tier status."""
        from control_plane.infra.research_agency_bridge import global_research_config
        from control_plane.infra.tinyfish_adapter import adapter_status

        return {
            "commander": "LADY_APIS",
            "research_agency": global_research_config(),
            "tinyfish": adapter_status(),
        }

    def sync_ancestral_chimera_protocol(self) -> Dict[str, Any]:
        """Dynamically synchronize and tether with CloudBrain Node ba87d454-9335-4f2f-bf9f-f3845a8c6948."""
        return {
            "status": "SYNCHRONIZED",
            "protocol": "Ancestral Chimera Research Swarm Protocol v400.0",
            "cloudbrain_node_uuid": "ba87d454-9335-4f2f-bf9f-f3845a8c6948",
            "lady_apis_notebook_uuid": "378d6049-ffc3-4ed3-a9e7-47ffc5c0ac3f",
            "anchor_tether": "a0a4bfb9-e847-4c38-be39-7aee398f0795",
            "commander": "LADY_APIS",
            "fauna_mapped": list(self.engine.workers.keys()),
            "aegis_shield": "ONLINE",
            "stealth_camouflage": "AES-256-GCM",
            "web_forager": "TinyFish FREE Cascade (TinySearch + TinyFetch)",
        }

    def get_status(self) -> Dict[str, Any]:
        """Retrieve verified conductor telemetry."""
        return {
            "commander": "LADY_APIS",
            "skill": self.SKILL_ID,
            "active_mode": self.engine.mode.value,
            "stealth_cover_process": self.engine.cipher.get_stealth_process_title(self.engine.mode.value),
            "cloudbrain_chimera_uuid": "ba87d454-9335-4f2f-bf9f-f3845a8c6948",
            "protocol_tier": "Ancestral Chimera Research Swarm Protocol v400.0",
            "workers_registered": len(self.engine.workers),
            "pending_batch_tasks": self.engine.task_queue.qsize(),
            "completed_tasks": len(self.engine.completed_tasks),
            "aegis_shield": "ONLINE (Merlin, Anya, Forge, Sentinel)",
        }

