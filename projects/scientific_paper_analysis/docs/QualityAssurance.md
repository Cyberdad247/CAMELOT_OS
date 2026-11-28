# Quality Assurance, Validation, and Inter-Rater Reliability

**Document ID:** MINERVA-DOC-011  
**Quality Targets:** Extraction $F_1 \ge 0.92$, Cohen's $\kappa \ge 0.85$, Zero Critical Hallucinations  
**Status:** RATIFIED  

---

## 1. Gold-Standard Calibration Benchmark
To objectively calibrate the automated extraction pipeline, a stratified gold-standard corpus of **$N = 500$ papers** was independently hand-annotated by domain experts across four foundational dimensions:
1. **Bibliographic Metadata:** Exact title, publication year, author roster, publication venue, and DOI.
2. **Experimental Setup:** Base model evaluated, parameter size, benchmark dataset, sample size $N$, and evaluation metric.
3. **Quantitative Findings:** Baseline score, defended score, delta effect size, variance/SE, reported $p$-value, and degrees of freedom.
4. **Qualitative Assertions:** Primary author claim, reported failure modes, and noted limitations.

---

## 2. Statistical Metrics & Verification Formulas

### Precision, Recall, and $F_1$ Score
$$P = rac{	ext{TP}}{	ext{TP} + 	ext{FP}}, \quad R = rac{	ext{TP}}{	ext{TP} + 	ext{FN}}, \quad F_1 = 2 	imes rac{P 	imes R}{P + R}$$
- Target: $F_1 \ge 0.92$ on continuous numerical metrics; $F_1 \ge 0.95$ on bibliographic metadata.

### Inter-Rater Reliability (Cohen's $\kappa$)
$$\kappa = rac{P_o - P_e}{1 - P_e}$$
- Target: $\kappa \ge 0.85$ between independent screening models before automated inclusion. Any batch yielding $\kappa < 0.85$ triggers an automatic pipeline freeze.
