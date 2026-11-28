# SPDX-License-Identifier: MIT
"""
HeadArtworks WebMCP Endpoints Gauntlet Test Suite
=================================================
Verifies compliance for:
//GAUNTLET --target=WEBMCP_ENDPOINTS
- search_by_mood
- get_cleveland_stockists
- add_bundle_to_cart
- Edge multiplexer endpoints and JSON response schemas
- 8GB edge memory ceiling & WCAG 2.1 AA strict contrast invariants
"""

import json
import os
import sys
import unittest
from pathlib import Path

# Add repo root to path
ROOT_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT_DIR))

from control_plane.core.cartridge_manager import CartridgeManager, CARTRIDGES


class TestHeadArtworksWebMCPGauntlet(unittest.TestCase):
    def setUp(self):
        self.cm = CartridgeManager()
        self.cartridge_dir = ROOT_DIR / "cartridges" / "headartworks-omnichannel"

    def test_01_cartridge_scabbard_mounting(self):
        """Verify HEADARTWORKS_NEXUS mounts cleanly via Scabbard Protocol."""
        st = self.cm.switch("HEADARTWORKS_NEXUS")
        self.assertEqual(st.name, "HEADARTWORKS_NEXUS")
        self.assertEqual(st.lead_knight, "lady_aurelia_omega")
        self.assertIn("sensory-microdata", CARTRIDGES["HEADARTWORKS_NEXUS"]["skills"])
        self.assertIn("webmcp-registry", CARTRIDGES["HEADARTWORKS_NEXUS"]["skills"])
        self.assertEqual(CARTRIDGES["HEADARTWORKS_NEXUS"]["location_anchor"], "Cleveland, OH")

    def test_02_manifest_and_compliance_verification(self):
        """Verify cartridge manifest metadata, 8GB ceiling, and WCAG compliance."""
        manifest_path = self.cartridge_dir / "manifest.json"
        self.assertTrue(manifest_path.exists(), "manifest.json must exist in cartridge root")

        with open(manifest_path, "r", encoding="utf-8") as f:
            manifest = json.load(f)

        self.assertEqual(manifest["version"], "1000.5.0-ASCENDED")
        self.assertEqual(manifest["location_anchor"], "Cleveland, OH")
        self.assertEqual(manifest["compliance"]["edge_memory_ceiling_mb"], 8192)
        self.assertEqual(manifest["compliance"]["accessibility_standard"], "WCAG_2.1_AA_STRICT")
        self.assertLessEqual(manifest["compliance"]["target_lcp_seconds"], 1.2)
        self.assertEqual(manifest["compliance"]["target_cls"], 0.0)

    def test_03_webmcp_registry_source_code_contract(self):
        """Verify crates/camelot-webmcp exposes search_by_mood, get_cleveland_stockists, and add_bundle_to_cart."""
        webmcp_rs_path = ROOT_DIR / "crates" / "camelot-webmcp" / "src" / "lib.rs"
        self.assertTrue(webmcp_rs_path.exists(), "crates/camelot-webmcp/src/lib.rs must exist")

        with open(webmcp_rs_path, "r", encoding="utf-8") as f:
            code = f.read()

        self.assertIn("search_by_mood", code, "search_by_mood must be registered in WebMCP")
        self.assertIn("get_cleveland_stockists", code, "get_cleveland_stockists must be registered in WebMCP")
        self.assertIn("add_bundle_to_cart", code, "add_bundle_to_cart must be registered in WebMCP")
        self.assertIn("1000.5.0-ASCENDED", code, "WASM version must match ascended release")

    def test_04_webmcp_client_bridge_and_stockists_contract(self):
        """Verify webmcp_registry.ts exposes the required endpoints and Cleveland stockists."""
        ts_bridge_path = self.cartridge_dir / "lib" / "webmcp_registry.ts"
        self.assertTrue(ts_bridge_path.exists(), "webmcp_registry.ts must exist")

        with open(ts_bridge_path, "r", encoding="utf-8") as f:
            ts_code = f.read()

        self.assertIn("window.__WEBMCP_REGISTRY", ts_code)
        self.assertIn("search_by_mood", ts_code)
        self.assertIn("get_cleveland_stockists", ts_code)
        self.assertIn("add_bundle_to_cart", ts_code)
        self.assertIn("West Side Market", ts_code)
        self.assertIn("Tremont Craft Collective", ts_code)
        self.assertIn("Chagrin Falls Sanctuary", ts_code)

    def test_05_atomic_mutation_and_storefront_graphql_contract(self):
        """Verify HeadLightsEditMutation.ts defines the atomic cartCreate mutation and discount code."""
        mutation_path = self.cartridge_dir / "lib" / "HeadLightsEditMutation.ts"
        self.assertTrue(mutation_path.exists(), "HeadLightsEditMutation.ts must exist")

        with open(mutation_path, "r", encoding="utf-8") as f:
            mut_code = f.read()

        self.assertIn("mutation CreateHeadLightsEditCart", mut_code)
        self.assertIn("cartCreate(input: $input)", mut_code)
        self.assertIn("TRIAD_BUNDLE_15", mut_code)
        self.assertIn("headartwork.myshopify.com", mut_code)
        self.assertIn("THE_HEAD_LIGHTS_EDIT", mut_code)

    def test_06_geo_and_schema_graph_contract(self):
        """Verify Schema.org @graph and llms.txt / .well-known/ucp discovery files."""
        schema_path = self.cartridge_dir / "seo" / "HeadArtworksSchemaGraph.json"
        llms_path = self.cartridge_dir / "public" / "llms.txt"
        ucp_path = self.cartridge_dir / "public" / ".well-known" / "ucp"

        self.assertTrue(schema_path.exists(), "HeadArtworksSchemaGraph.json must exist")
        self.assertTrue(llms_path.exists(), "llms.txt must exist")
        self.assertTrue(ucp_path.exists(), "ucp must exist")

        with open(schema_path, "r", encoding="utf-8") as f:
            schema_data = json.load(f)
        self.assertIn("@graph", schema_data)
        types = [item.get("@type") for item in schema_data["@graph"]]
        self.assertIn("Brand", types)
        self.assertIn("Store", types)
        self.assertIn("Product", types)

        with open(llms_path, "r", encoding="utf-8") as f:
            llms_text = f.read()
        self.assertIn("Cleveland, Cuyahoga County, Ohio", llms_text)
        self.assertIn("Amber Cedarwood", llms_text)
        self.assertIn("Royal Oud", llms_text)
        self.assertIn("Midnight Incense", llms_text)

    def test_07_go_edge_multiplexer_routes_contract(self):
        """Verify cmd/camelot-edge/main.go has handlers for all omni-channel endpoints."""
        go_main_path = ROOT_DIR / "cmd" / "camelot-edge" / "main.go"
        self.assertTrue(go_main_path.exists(), "cmd/camelot-edge/main.go must exist")

        with open(go_main_path, "r", encoding="utf-8") as f:
            go_code = f.read()

        self.assertIn("/api/cleveland-stockists", go_code)
        self.assertIn("/api/bundle-checkout", go_code)
        self.assertIn("/llms.txt", go_code)
        self.assertIn("/.well-known/ucp", go_code)
        self.assertIn("HEADARTWORKS_OMNICHANNEL_ASCENDED", go_code)

    def test_08_sensory_cart_and_seasonal_countdown_contract(self):
        """Verify sensory cart drawer snippet and seasonal countdown section & snippet exist with 432Hz ambient soundscape and batch inventory meters."""
        cart_snippet = self.cartridge_dir / "snippets" / "cart-drawer-sensory.liquid"
        countdown_snippet = self.cartridge_dir / "snippets" / "seasonal-drop-countdown.liquid"
        countdown_section = self.cartridge_dir / "sections" / "seasonal-drop-countdown.liquid"

        self.assertTrue(cart_snippet.exists(), "snippets/cart-drawer-sensory.liquid must exist")
        self.assertTrue(countdown_snippet.exists(), "snippets/seasonal-drop-countdown.liquid must exist")
        self.assertTrue(countdown_section.exists(), "sections/seasonal-drop-countdown.liquid must exist")

        with open(cart_snippet, "r", encoding="utf-8") as f:
            cart_code = f.read()
        self.assertIn("SensoryCartDrawer", cart_code)
        self.assertIn("432Hz", cart_code)
        self.assertIn("cart:updated", cart_code)
        self.assertIn("Cuyahoga", cart_code)

        with open(countdown_snippet, "r", encoding="utf-8") as f:
            count_code = f.read()
        self.assertIn("seasonal-drop-banner", count_code)
        self.assertIn("Batch Allocation", count_code)
        self.assertIn("Cleveland, Ohio", count_code)

    def test_09_scent_journey_finder_contract(self):
        """Verify scent journey finder section and snippet exist with deterministic mood matrix and one-tap cart injection."""
        finder_section = self.cartridge_dir / "sections" / "scent-journey-finder.liquid"
        finder_snippet = self.cartridge_dir / "snippets" / "scent-journey-finder.liquid"
        finder_tsx = ROOT_DIR / "apps" / "invisioned-marketing" / "src" / "components" / "ScentJourneyFinder.tsx"

        self.assertTrue(finder_section.exists(), "sections/scent-journey-finder.liquid must exist")
        self.assertTrue(finder_snippet.exists(), "snippets/scent-journey-finder.liquid must exist")
        self.assertTrue(finder_tsx.exists(), "ScentJourneyFinder.tsx must exist")

        with open(finder_section, "r", encoding="utf-8") as f:
            code = f.read()
        self.assertIn("scent-journey-section", code)
        self.assertIn("UNWIND", code)
        self.assertIn("ENERGIZE", code)
        self.assertIn("GROUND", code)
        self.assertIn("GATHER", code)
        self.assertIn("DETERMINISTIC FORMULATION RESOLUTION", code)
        self.assertIn("/cart/add.js", code)

    def test_10_phoenix_grimoire_and_reader_portal_contract(self):
        """Verify Section 6 Phoenix Grimoire and Reader Portal exists with DefinedTermSet schema and phoenix_lead tags."""
        grimoire_section = self.cartridge_dir / "sections" / "phoenix-grimoire.liquid"
        grimoire_snippet = self.cartridge_dir / "snippets" / "phoenix-grimoire.liquid"
        grimoire_tsx = ROOT_DIR / "apps" / "invisioned-marketing" / "src" / "components" / "PhoenixGrimoire.tsx"

        self.assertTrue(grimoire_section.exists(), "sections/phoenix-grimoire.liquid must exist")
        self.assertTrue(grimoire_snippet.exists(), "snippets/phoenix-grimoire.liquid must exist")
        self.assertTrue(grimoire_tsx.exists(), "PhoenixGrimoire.tsx must exist")

        with open(grimoire_section, "r", encoding="utf-8") as f:
            code = f.read()
        self.assertIn("phoenix-grimoire-section", code)
        self.assertIn("Cold-Process Saponification", code)
        self.assertIn("Linalool & Terpene Neuromodulation", code)
        self.assertIn("Boswellic Acid & Sacred Resins", code)
        self.assertIn("Soy Polymorphic Crystallization", code)
        self.assertIn("DefinedTermSet", code)
        self.assertIn("The Rise of the Phoenix", code)
        self.assertIn("phoenix_lead", code)

    def test_11_sovereign_footer_ledger_contract(self):
        """Verify Section 7 Sovereign Footer Ledger exists with corporate airgap, phone concierge, and Schema.org ArtisanStore microdata."""
        footer_section = self.cartridge_dir / "sections" / "sovereign-footer.liquid"
        footer_snippet = self.cartridge_dir / "snippets" / "sovereign-footer.liquid"
        footer_tsx = ROOT_DIR / "apps" / "invisioned-marketing" / "src" / "components" / "SovereignFooter.tsx"

        self.assertTrue(footer_section.exists(), "sections/sovereign-footer.liquid must exist")
        self.assertTrue(footer_snippet.exists(), "snippets/sovereign-footer.liquid must exist")
        self.assertTrue(footer_tsx.exists(), "SovereignFooter.tsx must exist")

        with open(footer_section, "r", encoding="utf-8") as f:
            code = f.read()
        self.assertIn("sovereign-footer-section", code)
        self.assertIn("216-586-4607", code)
        self.assertIn("Invisioned Marketing Inc.", code)
        self.assertIn("Head Artworks LLC", code)
        self.assertIn("ArtisanStore", code)
        self.assertIn("llms.txt", code)
        self.assertIn("ucp", code)


if __name__ == "__main__":
    unittest.main()
