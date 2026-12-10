---
@context: "https://camelot-os.dev/ukg/v10001/vfs/pre-flight"
@type: "Sovereign_VFS_Preflight_Manifest"
id: "VFS_PREFLIGHT_DISTILLATION_NEXUS"
layer: "L0_BOOT_VERIFICATION"
authority: "SIR_SENTINEL ⊕ SIR_OCTAVIAN"
status: "LOCKED_AND_ARMED"
---

# 🛡️ PRE-FLIGHT.MD — HARDWARE, NETWORK & VFS ATTESTATION GATE

## 1. HARDWARE SCARCITY & CGROUPS V2 CLAMP
- [ ] **Host Memory Ceiling:** Strict 8.0 GB RAM boundary on Edge (`vashawns-s26-ultra` / local PC). Distributed nodes clamped to \(\le 4.0\text{ GB}\) max.
- [ ] **Control Plane Budget:** Linux `cgroups v2` clamp active; total resident memory of kernel/orchestrator \(\le 16\text{ MB}\) (`MemoryMax=7.2G` for full node slice).
- [ ] **Valerian GC Tripwire:** At 90% RAM utilization (7.2 GB), trigger immediate `MADV_DONTNEED` heap eviction and flush cold contexts to NVMe.
- [ ] **Scratch Space:** Ephemeral `tmpfs` mounted via `memfd_create` at `/runtime/camelot/tasks/{task_id}/tmp/` with zero disk leakage.

## 2. NETWORK & TRANSPORT ENCLAVE
- [ ] **Bifrost Mesh Overlay:** `tailscale0` dark mesh authenticated over post-quantum `ML-KEM-768` + `ML-DSA-65` mTLS (Zero public ports exposed).
- [ ] **Egress Vault Partitioning:** Untrusted web foraging (`Lady_Apis`) and MCP scrapers locked inside network namespace `ip netns add egress_vault`.

## 3. ISOMORPHIC FILETREE AUDIT (LADY MNEMOSYNE)
- [ ] **Zero Path Traversal:** Absolute rejection of any relative paths containing parent traversals (`..`) or root escapes.
- [ ] **Source Admission:** Verified 1:1 CRDT synchronization between local VFS and NotebookLM Cloudbrain (`World Tree` root `a0a4bfb9-e847-4c38-be39-7aee398f0795`) in \(<72\mu\text{s}\).

## 4. GATE POLICY VERDICT
*HALT execution if any single assertion fails. Do not burn inference tokens on an uncalibrated environment.*
