# Changelog: Project Minerva Scientific Paper Analysis Engine

All notable changes to the Project Minerva specification and pipeline are documented in this file.
The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/), adhering to Semantic Versioning.

---

## [2.0.0] - 2026-10-25
### Added
- Expanded full-scale technical documentation for all 17 Global Documents, 5 Modular Component Packages, and Vertical Slice Study 001.
- Mathematical formalization of the Causal Claim Triplet $\mathcal{C} = \langle \mathcal{T}, \mathcal{I}, \mathcal{O}, \Delta, \sigma, \mathcal{P} \rangle$.
- Invariant checking algorithms for degrees of freedom ($t^2 = F$), GRIM integer mean tests, and SPRITE distributions.
- Canonical HTMX hypermedia routes in `apps/bifrost/src/htmx_router.ts` mounted at `/htmx/minerva`.
- Real-time interactive meta-analysis calculation endpoint with ASCII/SVG forest plot generation.
- Audio synthesis brief endpoint streaming Aoede S2S multi-speaker conversations.
- Provenance ledger alignment and cryptographic SHA-256 synchronization.

## [1.0.0] - 2026-10-25
### Added
- Initial project scaffolding, baseline specifications, and architecture manifests.
