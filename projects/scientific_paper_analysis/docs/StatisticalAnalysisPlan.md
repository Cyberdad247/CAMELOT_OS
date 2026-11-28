# Statistical Analysis Plan (SAP)

**Document ID:** MINERVA-DOC-012  
**Statistical Engine:** Python `scipy.stats`, `statsmodels`, and R `metafor` bridge  
**Status:** RATIFIED  

---

## 1. Primary Effect-Size Calculation
For continuous outcome variables (e.g., Attack Success Rate reduction, reasoning accuracy retention), the standardized mean difference is calculated using **Hedges' $g$**:
$$g = rac{ar{X}_1 - ar{X}_2}{s^*} \left(1 - rac{3}{4(N_1 + N_2) - 9}ight)$$
where the pooled standard deviation $s^*$ is defined as:
$$s^* = \sqrt{rac{(N_1 - 1)s_1^2 + (N_2 - 1)s_2^2}{N_1 + N_2 - 2}}$$
and the asymptotic sampling variance $v_g$ is:
$$v_g = rac{N_1 + N_2}{N_1 N_2} + rac{g^2}{2(N_1 + N_2)}$$

---

## 2. Random-Effects Meta-Analytic Synthesis
Because true effect sizes are expected to vary across different foundation models, benchmark distributions, and prompt designs, a **random-effects model** is deployed:
$$y_i = 	heta + u_i + e_i, \quad u_i \sim \mathcal{N}(0, 	au^2), \quad e_i \sim \mathcal{N}(0, v_i)$$
where:
- $y_i$: Observed effect size ($g_i$) in study $i$.
- $	heta$: True grand average effect size.
- $	au^2$: Between-study heterogeneity variance, estimated via **Restricted Maximum Likelihood (REML)** or **DerSimonian-Laird (DL)**:
$$	au_{	ext{DL}}^2 = \max\left(0, rac{Q - (k - 1)}{\sum w_i - rac{\sum w_i^2}{\sum w_i}}ight), \quad w_i = rac{1}{v_i}$$
where Cochran's $Q$ is:
$$Q = \sum_{i=1}^k w_i (y_i - ar{y}_w)^2, \quad ar{y}_w = rac{\sum w_i y_i}{\sum w_i}$$

---

## 3. Publication Bias & Sensitivity Auditing
1. **Contour-Enhanced Funnel Plots:** Scatter plots of study effect sizes against standard errors with shaded regions corresponding to statistical significance thresholds ($p < 0.10, p < 0.05, p < 0.01$).
2. **Egger's Linear Regression:** Testing for funnel plot asymmetry:
   $$rac{y_i}{\sqrt{v_i}} = eta_0 + eta_1 \left(rac{1}{\sqrt{v_i}}ight) + \epsilon_i$$
   A significant intercept $eta_0 
eq 0$ ($p < 0.05$) indicates publication bias.
3. **Duval and Tweedie's Trim-and-Fill:** Iteratively imputing missing studies to estimate an unbiased pooled effect size $	heta_{	ext{adjusted}}$.
