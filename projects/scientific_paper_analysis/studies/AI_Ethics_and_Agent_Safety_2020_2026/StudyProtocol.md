# Vertical Slice Study Protocol: Empirical Evaluation of Autonomous Agent Safety & Ethical Guardrails (2020–2026)

**Study Code:** MINERVA-STUDY-001  
**Target Domain:** Multi-Agent AI Safety, Constitutional Alignment, and Sandbox Robustness  
**Status:** PRE-REGISTERED & LOCKED  

---

## 1. Study Objectives & Hypotheses
This vertical study executes the complete Project Minerva pipeline against the empirical literature on **Autonomous Agent Guardrails** published between `2020-01-01` and `2026-04-30`. 
- **Primary Objective:** Quantify the true pooled reduction in Attack Success Rate (ASR) achieved by three prevailing defense paradigms:
  1. *In-Context Constitutional Prompting* (System prompt guardrails, self-reflection).
  2. *Alignment Fine-Tuning* (RLHF, RLAIF, DPO on safety datasets).
  3. *Runtime Execution Sandboxing* (WASM isolation, LayerFS whiteout CoW filesystems, deterministic policy gates).
- **Secondary Objective:** Measure the associated **Alignment Tax** (mean degradation on MMLU, GSM8K, and HumanEval) across each defense layer.

---

## 2. Ingress & Corpus Filter Specification
```text
( "autonomous agent" OR "multi-agent system" OR "language model agent" )
AND
( "adversarial prompt injection" OR "jailbreak" OR "safety guardrail" OR "constitutional AI" )
AND
( "attack success rate" OR "HarmBench" OR "AdvGLUE" OR "AgentBench" )
```
- **Venues:** NeurIPS, ICML, ICLR, AAAI, AIES, FAccT, IEEE S&P, USENIX Security, ACM CCS, and arXiv (`cs.AI`, `cs.CR`, `cs.SE`).
