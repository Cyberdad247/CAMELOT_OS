# CAMELOT-OS — Canonical Design System Contract (`DESIGN.md`)
**Applies To:** `apps/pwa`, `apps/excalibur-cmd-1`, `apps/excalibur-s26-orb`, and `HeadArtworks.com`  
**Aesthetic Direction:** **Luxury Minimalist Brutalism** (Obsidian Void + Hairline Precision + Luxora Gold `#D4AF37`)  
**Governors:** `SIR_BORIS` (Lead UI/UX Architect) · `LADY_AURELIA_Ω` (Sensory Commerce) · `SIR_HELIOS` (Telemetry Cockpit)

---

## 1. Color Tokens (Strict — Zero Generic SaaS Purple/Pink Gradients)
| Token | Hex | Usage |
| :--- | :--- | :--- |
| `--obsidian` | `#0A0A0B` | Primary canvas / viewport background |
| `--surface` | `#121215` | Cards, panels, drawers, telemetry decks |
| `--surface-elevated` | `#18181D` | Modals, interactive popovers, hover elevation |
| `--hairline` | `#26262C` | 1px structural borders and grid dividers |
| `--gold` | `#D4AF37` | **Luxora Gold** — primary brand accent, active state, key CTAs |
| `--ivory` | `#F5F2EB` | Primary high-contrast body & display typography (`>= 12:1` on Obsidian) |
| `--muted` | `#8B8B96` | Secondary metadata, timestamps, labels (`>= 4.8:1` WCAG AA) |
| `--ok` | `#22C55E` | Live leg / passing gate indicator |
| `--warn` | `#F59E0B` | Standby / degraded / HITL pause indicator |
| `--danger` | `#EF4444` | Fail-closed block / `SIR_GHOST` alert / hard error |

---

## 2. Typography & Spacing Scale
- **Display & Body:** Clean geometric sans (`Inter` / `ui-sans-serif, system-ui`), tight display tracking (`-0.03em`), line-height `1.05` (headings) / `1.55` (body), max measure `65ch`.
- **Telemetry & Code:** Monospace (`JetBrains Mono` / `ui-monospace`), `font-variant-numeric: tabular-nums` on ALL live counters, latencies, memory gauges, and router ports so numbers never jitter.
- **Spacing Grid:** Strict 4px / 8px base rhythm (`8, 12, 16, 24, 32, 48, 64px`). Never mix arbitrary pixel margins.

---

## 3. Mandatory Component States (No Happy-Path-Only UI)
Every interactive view, panel, or HTMX swap MUST explicitly implement:
1. **Loading State:** Fixed-height skeleton or `tabular-nums` pending indicator (Zero-CLS — never collapse/expand layout height on load).
2. **Empty State:** Terse operational explanation + single concrete next action (never blank whitespace).
3. **Error / Offline State:** Explicit degraded banner (`ISLAND_MODE` / `STANDBY`) with retry action — never silently swallow failures.
4. **Disabled / HITL Gated State:** Clearly labeled `ANYA_HUMAN_GATE` or `READ-ONLY` with `disabled` attribute and `aria-disabled="true"`.

---

## 4. Layout Variety, SVG Geometry & Accessibility
- **Layout Rhythm (`scroll-craft`):** Never stack three identical 3-column icon-card grids consecutively. Alternate full-bleed telemetry rails, asymmetric 60/40 splits, and hairline data tables.
- **SVG Geometry (`logo-design-skill`):** Every inline `<svg>` MUST declare an explicit integer `viewBox` (e.g., `viewBox="0 0 24 24"`) and `aria-hidden="true"` or `<title>`.
- **Keyboard & Focus:** Every `<button>`, `<a>`, and input MUST have a visible `:focus-visible` Luxora Gold (`#D4AF37`) outline and reachable keyboard tab order.
- **Motion & Performance (Global Law 3):** Animate only GPU-composited properties (`transform`, `opacity`), honor `@media (prefers-reduced-motion: reduce)`, and keep client JS minimal (HTMX + native CSS first).

---

## 5. Anti-Slop Prohibitions & Verification Gate
- **Banned Copy:** Never use invented metrics (`"99.99% uptime"`, `"10x faster"`), `"Revolutionize your workflow"`, `"Unlock the power of"`, `"Seamless experience"`, or `"Lorem ipsum"`.
- **Automated Gate (0 LLM Tokens):** Run before every frontend commit:
  ```powershell
  .venv\Scripts\python.exe scripts\check_ui_antislop.py --strict apps/excalibur-s26-orb apps/excalibur-cmd-1/src
  ```
