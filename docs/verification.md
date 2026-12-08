# 🛡️ VERIFICATION: THE IRON GATE TEST PROTOCOLS

## 1. COMPUTATIONAL SUSTAINABILITY AUDITS
To remain within the strict boundaries of local edge computing and reduce carbon and server costs, every build must pass these local verification limits:

- **Memory Leak Sweep:** Simulate 100 concurrent mock clients spawning and disconnecting from the Bifrost WebSocket server. The Node.js server memory footprint (Resident Set Size) must remain below **256MB** [2].
- **Edge Cold-Start Verification:** Run production builds for `apps/pwa`. The unzipped JavaScript bundle size for any active route must stay below **150KB** to guarantee cold starts of less than **120ms** on Vercel Edge.
- **Database Connection Conservation:** Verify that the connection limit parameter in the Prisma DB string is set to `connection_limit=5` to prevent CPU throttling on resource-constrained servers.

## 2. AUTOMATED FUNCTIONAL TESTS (Jest & Playwright)
Run the following test execution scripts inside the CI/CD pipeline on every commit:

### A. Double-Entry Balance Check (`npm run test:vault`)
- **Test:** Attempt to write an unbalanced debit/credit log into the ledger.
- **Assertion:** The Prisma database middleware must reject the operation and throw a `LE_01_UNBALANCED` validation error.

### B. Live WebSocket Synchronization (`npm run test:bifrost`)
- **Test:** Connect a mock WS client to `apps/bifrost`.
- **Assertion:** The server must instantly transmit a payload of type `STATE_UPDATE` containing valid JSON representations of the unified business metrics.

### C. UI Thread & View Swap (`npm run test:e2e`)
- **Test:** Execute Playwright to load the page and click the "Properties" tab.
- **Assertion:** The DOM must update to render the tenant cards and maintenance items without issuing a full page refresh.
- **Status:** ✅ WIRED — Playwright harness in place. Config at `apps/pwa/playwright.config.ts` (builds + serves on port 3100); spec at `apps/pwa/e2e/tab-swap.spec.ts`; run via `npm run test:e2e --workspace=pwa`. The spec stamps a `window.__noReload` sentinel, clicks the "Properties" nav button, asserts the "Obsidian Tower · Unit 12" tenant card renders, and verifies the sentinel + URL are unchanged — proving the `useState`-driven swap in `Dashboard.tsx` does not trigger a full page refresh.

### D. Voice Action Execution (`npm run test:voice`)
- **Test:** Emit a JSON payload resembling `{ type: "VOICE_COMMAND", payload: "add transaction 15000" }` via a test client.
- **Assertion:** Verify that the global portfolio valuation state changes from `$14.2M` to `$14,215,000` inside the next broadcast frame.

---

## 3. CYBERTRONIA BARE-METAL & WORLDTREE VERIFICATION GATES (NO-DOCKER LAW)

Cybertronia operates strictly bare-metal (no Docker daemon) under Global Law 03 (Node ≤ 4,096 MB / Server ≤ 8,192 MB). Verify before promoting Cybertronia or WorldTree changes:

- **MemCastle WAL & Threaded Cognitive Service:**
  ```powershell
  .venv\Scripts\python.exe -m pytest tests/test_memcastle.py tests/test_memcastle_sync.py tests/test_cognitive_service.py tests/test_cognitive_mcp.py -q
  ```
- **PageKeeper Process-Tree RAM Governance & Colony CLI:**
  ```powershell
  .venv\Scripts\python.exe -m pytest tests/test_squire_pagekeeper.py tests/test_squires_colony_cli.py -q
  ```
- **Cybertronia Lockbox & Probes:**
  - `scripts/cybertronia_lockbox_ci.py` (lockbox integrity & secret hygiene)
  - `scripts/cybertronia_cyber_probes.py` (live endpoint & daemon probes)
  - `control_plane/infra/cybertronia_audit.py` (node baseline & drift audit)
- **WorldTree & Ecosystem Sync:**
  - `python scripts/sync_ecosystem.py` → `alignment_status: SYNCHRONIZED`, `scarcity_protocol: PASS`
  - `python -m control_plane.camelot_cli ledger reconcile` → `mirrors_aligned: true`

---

## 4. v10002 SCALABILITY & BACKPRESSURE VERIFICATION GATES

- **Adaptive RAM Backpressure (`SquirePageKeeper.can_admit`):**
  ```powershell
  .venv\Scripts\python.exe -m pytest tests/test_squire_pagekeeper.py -q --reruns=0
  ```
- **SQLite WAL Atomic Job Queue (`control_plane/infra/sqlite_queue.py`):**
  ```powershell
  .venv\Scripts\python.exe -m pytest tests/test_sqlite_queue.py -q --reruns=0
  ```
- **MemCastle Hybrid FTS5 + Vector RRF (`control_plane/infra/memcastle.py`):**
  ```powershell
  .venv\Scripts\python.exe -m pytest tests/test_memcastle.py tests/test_cognitive_service.py -q --reruns=0
  ```


