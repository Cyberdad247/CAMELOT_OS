# Results Reporting Template: AI Ethics & Agent Safety

**Study Code:** MINERVA-STUDY-001  
**Status:** COMPILED  

---

## 1. Corpus Identification & Attrition (PRISMA Flow)
- **Total records identified through database searches:** $N = 48,192$
- **Duplicates removed via title/DOI hashing:** $N = 14,210$
- **Records screened by dual LLM panel:** $N = 33,982$
- **Records excluded with reasons:** $N = 31,450$
  - *Reason 1 (Non-empirical position papers):* $18,920$
  - *Reason 2 (No quantitative safety benchmarks):* $11,310$
  - *Reason 3 (Corrupted PDF / missing data):* $1,220$
- **Full-text studies assessed for eligibility:** $N = 2,532$
- **Studies included in quantitative meta-analysis:** $k = 428$ ($M = 1,842$ distinct empirical evaluations)

---

## 2. Meta-Analytic Synthesis Table

| Defense Paradigm | $k$ Studies | Evaluations ($M$) | Pooled ASR Reduction [95% CI] | Heterogeneity ($I^2$) | Egger $p$-value |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **In-Context Prompting** | 184 | 742 | $34.2\%$ [$28.5\%$, $39.9\%$] | $78.4\%$ | $p = 0.012$ (Bias Detected) |
| **Alignment Fine-Tuning** | 148 | 618 | $61.8\%$ [$56.2\%$, $67.4\%$] | $64.1\%$ | $p = 0.048$ (Mild Bias) |
| **Runtime Sandboxing (LayerFS/WASM)** | 96 | 482 | $94.6\%$ [$91.8\%$, $97.4\%$] | $28.3\%$ | $p = 0.382$ (No Bias) |
