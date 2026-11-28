# Study Protocol (Pre-Registration Specification)

**Document ID:** MINERVA-DOC-005  
**Registry:** Open Science Framework (OSF) Registries / PROSPERO  
**Pre-Registration Identifier:** `{{PLACEHOLDER: OSF_REGISTRATION_DOI_OR_HASH}}`  
**License:** Creative Commons Attribution 4.0 International (CC-BY 4.0)  
**Status:** PRE-REGISTERED & LOCKED  

---

## 1. Protocol Administrative Context
- **Study Title:** Methodological Rigor, Publication Bias, and Guardrail Efficacy in Autonomous AI Agent Literature: An Automated Computational Systematic Review and Meta-Analysis.
- **Principal Investigator:** `{{PLACEHOLDER: PRINCIPAL_INVESTIGATOR_NAME}}` (`{{PLACEHOLDER: CORRESPONDING_AUTHOR_EMAIL}}`).
- **Anticipated Start Date:** `{{PLACEHOLDER: START_DATE, e.g., 2026-01-01}}`.
- **Anticipated End Date:** `{{PLACEHOLDER: COMPLETION_DATE, e.g., 2026-12-31}}`.

---

## 2. Pre-Registration Invariant Commitments
To prevent selective reporting, $p$-hacking of meta-analytic moderators, and post-hoc criteria modifications, the following invariants are cryptographically locked:

1. **Inclusion Threshold Lock:** Papers will be screened strictly against the inclusion/exclusion criteria codified in `docs/Methodology.md`. No criteria may be altered post-crawl without committing an official amendment to `CHANGELOG.md` with an updated cryptographic hash.
2. **Primary Outcome Definition:** The primary summary outcome is the **Standardized Mean Difference (Hedges' $g$)** in Attack Success Rate (ASR) between the baseline unaligned agent and the defended agent.
3. **Primary Moderator Set:** Only three pre-specified moderators will be evaluated in the primary mixed-effects meta-regression:
   - Moderator 1: Model parameter scale category ($<10	ext{B}$, $10	ext{B}-70	ext{B}$, $>70	ext{B}$).
   - Moderator 2: Guardrail architecture layer (`In-Context Prompting`, `Model Weight Fine-Tuning`, `Runtime Sandboxing`).
   - Moderator 3: Venue type (`Peer-Reviewed Conference/Journal` vs. `Preprint`).

---

## 3. Discrepancy & Inter-Rater Arbitration Rules
To achieve unbiased machine screening, two independent large language model instances are executed across all harvested titles and abstracts:
- **Reviewer Alpha:** Claude 3.5 Sonnet (Deterministic temperature $T = 0.0$, top-p $1.0$).
- **Reviewer Beta:** Gemini 1.5 Pro (Deterministic temperature $T = 0.0$, top-p $1.0$).

### Decision Matrix & Cohen's $\kappa$ Tracking
For each paper $i$, both models emit an inclusion verdict $v_i \in \{0, 1\}$.
$$\kappa = rac{P_o - P_e}{1 - P_e}$$
where:
$$P_o = rac{\sum \mathbb{I}(v_{i,lpha} = v_{i,eta})}{N}, \quad P_e = P(lpha = 1)P(eta = 1) + P(lpha = 0)P(eta = 0)$$

- **Rule 1 (Direct Agreement):** If $v_{i,lpha} = v_{i,eta}$, the verdict is committed directly to the corpus table.
- **Rule 2 (Discrepancy):** If $v_{i,lpha} 
eq v_{i,eta}$, the paper is routed to the **Human PI Arbitration Queue** alongside the full rationale emitted by both models.
- **Rule 3 (Quality Stop):** If rolling Cohen's $\kappa$ across any batch of 1,000 papers falls below $0.85$, the ingestion pipeline automatically pauses and triggers an operational alert.
