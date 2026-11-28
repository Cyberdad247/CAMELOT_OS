# Research Questions & Testable Hypotheses

**Document ID:** MINERVA-DOC-003  
**Domain:** Empirical AI Agent Safety, Guardrail Robustness, and Methodological Rigor (2015–2026)  
**Status:** RATIFIED  

---

## 1. Primary Research Questions (RQs)

### RQ1: Methodological Reporting Transparency & Statistical Completeness
*To what extent do published empirical studies investigating AI agent guardrails disclose the requisite statistical parameters (exact sample sizes, variance measures, baseline hyperparameter settings, and seed distributions) necessary for computational reproducibility?*
- **Sub-question 1.1:** What percentage of studies fail the GRIM (Granularity-Related Inconsistency of Means) test on reported integer-sample averages?
- **Sub-question 1.2:** Is there a significant difference in reporting completeness between peer-reviewed proceedings (NeurIPS, ICML, ICLR, AAAI) and non-peer-reviewed arXiv preprints?

### RQ2: Temporal Evolution of Safety Guardrail Paradigms
*How has the distribution of proposed agent defense mechanisms shifted from 2015 to 2026, and which paradigms demonstrate statistically significant superiority in reducing Attack Success Rates (ASR)?*
- **Sub-question 2.1:** Does the adoption of runtime execution sandboxing (e.g., WASM, CoW filesystems) correlate with a lower "alignment tax" (performance degradation on reasoning benchmarks) compared to in-context constitutional prompting?
- **Sub-question 2.2:** How do the temporal trendlines of jailbreak discovery rates compare to the release cadence of new foundation model parameter scales?

### RQ3: Quantitative Pooled Efficacy & Effect Size Distribution
*What is the pooled effect size (standardized mean difference Hedges' $g$) of current defense mechanisms against adversarial prompt injections, and how much between-study variance ($\tau^2$) is attributable to true heterogeneity versus measurement error?*
- **Sub-question 3.1:** What is the magnitude of the pooled Attack Success Rate reduction across all evaluated benchmarks?
- **Sub-question 3.2:** Which covariates (model parameter count, benchmark type, defense layer) act as significant effect moderators in meta-regression models?

### RQ4: Publication Bias & Small-Study Effects
*Does the published literature on AI agent safety exhibit systematic publication bias favoring positive or statistically significant defense outcomes over null or negative results?*
- **Sub-question 4.1:** Does Egger's linear regression test demonstrate significant funnel plot asymmetry?
- **Sub-question 4.2:** What is the adjusted pooled effect size when applying Duval and Tweedie's trim-and-fill method?

---

## 2. Testable Hypotheses & Mathematical Formulations

```mermaid
graph TD
    H1["Hypothesis 1: Publication Bias (Egger Asymmetry)"] --> M1["Egger Regression Intercept beta_1 != 0"]
    H2["Hypothesis 2: Open Science Rigor Advantage"] --> M2["Mann-Whitney U Test on Inconsistency Rates (p < 0.01)"]
    H3["Hypothesis 3: Citation Drift Telephone Effect"] --> M3["Kendall Tau Rank Correlation tau > 0.40 across citation depth"]
    H4["Hypothesis 4: Runtime Sandboxing Alignment Tax"] --> M4["Two-Sample Welch's t-test on GSM8K/MMLU delta (p < 0.001)"]
```

### Hypothesis 1 (H1: Publication Bias in Defense Benchmarks)
- **$H_{0,1}$ (Null):** In a linear regression of the standardized effect estimates against their precision:
  $$\frac{g_i}{\text{SE}_i} = \beta_0 + \beta_1 \left(\frac{1}{\text{SE}_i}\right) + \epsilon_i$$
  the intercept $\beta_0 = 0$, indicating that reported defense efficacy is independent of study sample size.
- **$H_{a,1}$ (Alternative):** The intercept $\beta_0 \neq 0$ with $p < 0.05$, demonstrating that smaller studies report disproportionately larger effect sizes due to suppression of negative or null findings.

### Hypothesis 2 (H2: Open Science Artifact Availability & Statistical Consistency)
- **$H_{0,2}$ (Null):** The distribution of internal mathematical inconsistency rates (detected via Z3 and GRIM tests) is identical between papers that provide public code repositories ($G_1$) and papers that do not ($G_2$):
  $$F_{G_1}(x) = F_{G_2}(x)$$
- **$H_{a,2}$ (Alternative):** Papers providing open code and dataset links exhibit a stochastically lower rate of mathematical inconsistencies:
  $$F_{G_1}(x) > F_{G_2}(x) \quad (p < 0.01, \text{ Mann-Whitney } U \text{ test})$$

### Hypothesis 3 (H3: Distortion in Citation Chains)
- **$H_{0,3}$ (Null):** In a reconstructed directed acyclic citation graph $\mathcal{G} = (\mathcal{V}, \mathcal{E})$, the semantic cosine distance $d(\mathbf{v}_{\text{source}}, \mathbf{v}_{\text{citing}})$ between the original empirical claim embedding and the downstream citation sentence embedding does not correlate with topological distance $k$ in the graph:
  $$\tau(d, k) = 0$$
- **$H_{a,3}$ (Alternative):** Semantic distance increases monotonically with citation generation depth, demonstrating significant claim distortion:
  $$\tau(d, k) > 0.40 \quad (p < 0.001, \text{ Kendall's } \tau)$$
