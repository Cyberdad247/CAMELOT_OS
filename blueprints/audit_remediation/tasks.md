# Audit remediation task DAG

Frozen task specification. Status is recorded separately; do not tick or edit
this source after hashing.

| ID | Dependencies | Deliverable and completion gate |
|---|---|---|
| B0 | none | HEAD, branch, dirty inventory, original diff and affected-path snapshots |
| B1 | B0 | Four-file source contract accepted by Forge Law; rejection tests pass |
| S1 | B1 | Authenticated HTTP/WS ingress and compatible cockpit adapters; negative and positive tests |
| S2 | S1 | Trusted stored manifests and bound evidence; fixtures cannot issue production leases |
| Q1 | S2 | Correctness defects repaired; Biome 0 errors; Ruff <=460 and F821=0 |
| C1 | B1 | Project dependency audit and SBOM; scanner failures block; explicit expiring exceptions |
| H1 | B1 | Volatile producer output isolated and bounded; pending queue and legacy artifacts preserved |
| D1 | Q1,C1,H1 | Operational references match verified manifests and behavior |
| V1 | D1 | Integrated acceptance and current-candidate evidence all pass |
| R1 | V1 | Reviewable diff, receipts, limitations and recovery instructions |

## Implementation and ownership

- S1/S2 own Bifrost ingress, operator authority, and necessary cockpit callers.
  Write rejection tests first, observe failures, then implement. Treat browser
  transport and native clients as separate authentication interfaces.
- Q1 Python owns control_plane/ and tests/ lint fixes except H1 reader sections.
  Preserve import side effects; correct undefined names before sorting/import
  cleanup. Q1 JavaScript runs after S1/S2 for shared files. Never disable rules
  or raise thresholds to manufacture a pass.
- C1 owns the dependency-audit job and its policy checker. Scanner errors must
  remain distinct from known findings and never be suppressed with `|| true`.
- H1 owns graph-log writers/readers and outbox persistence. Preserve durable
  knowledge and existing logs; apply backpressure rather than discard pending
  queue items. Rotation does not authorize historical data deletion.
- D1 owns narrow documentation corrections. Do not regenerate governance files.

Logical independent branches may be prepared separately with disjoint file
ownership. Tests and builds run with bounded worker counts. Dependent tasks
remain blocked on failed gates. Reruns require unchanged input hashes or a new
candidate revision. A fresh receipt supersedes a prior result without erasing it.

## Recovery and handoff

Preserve the original dirty snapshot; never reset to HEAD to undo this mission.
Recover only task-owned edits from captured original bytes after checking for
later external changes. No automatic revert of another worker's changes.
Do not crystallize or execute a cartridge based on invented verification data.
Approval-bound execution, deployment, merge and service restart are distinct
from preparing and directly testing this reviewable change set.
