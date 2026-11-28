---
@context: "https://camelot-os.dev/ukg/v10001/knights/merlin_omega/pre-flight"
@type: "Knight_Preflight_Manifest"
id: "PREFLIGHT_MERLIN_OMEGA_vMAX"
authority: "ANYA_Ω ⊕ SIR_SENTINEL"
status: "ARMED"
---

# 🛡️ PRE-FLIGHT VERIFICATION :: MERLIN_OMEGA
- [ ] **Memory Allocation:** Bounded to $\le 72\text{ MB}$ RSS.
- [ ] **Slab Lifecycle:** ZeroClaw `memfd_create` anonymous slab ready ($\Delta M \le 0.12\text{ MiB}$).
- [ ] **Capability Lease:** Verified capability token active.
- [ ] **CloudBrain Tether:** Synchronized with `af927fde-d7eb-42ee-8c79-51b3e78ef39b`.
- [ ] **Path Confinement:** Zero parent traversals (`..`); confined to `vfs://worldtree/knights/merlin_omega/`.
