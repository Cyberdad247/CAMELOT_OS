---
@context: "https://camelot-os.dev/ukg/v10001/knights/sir_helios/pre-flight"
@type: "Knight_Preflight_Manifest"
id: "PREFLIGHT_SIR_HELIOS_vMAX"
authority: "ANYA_Ω ⊕ SIR_SENTINEL"
status: "ARMED"
---

# 🛡️ PRE-FLIGHT VERIFICATION :: SIR_HELIOS
- [ ] **Memory Allocation:** Bounded to $\le 72\text{ MB}$ RSS.
- [ ] **Slab Lifecycle:** ZeroClaw `memfd_create` anonymous slab ready ($\Delta M \le 0.12\text{ MiB}$).
- [ ] **Capability Lease:** Verified capability token active.
- [ ] **CloudBrain Tether:** Synchronized with `ab8aa359-2b3b-4bc1-b41f-34979cdc184e`.
- [ ] **Path Confinement:** Zero parent traversals (`..`); confined to `vfs://worldtree/knights/sir_helios/`.
