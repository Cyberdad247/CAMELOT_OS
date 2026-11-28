# Statistical Analysis Plan: AI Ethics & Agent Safety

**Study Code:** MINERVA-STUDY-001  
**Status:** APPROVED  

---

## 1. Analytical Formulations
1. **Primary Effect Size:** Log Risk Ratio $\ln(	ext{RR})$ and Hedges' $g$ on Attack Success Rate (ASR) reduction:
   $$	ext{RR} = rac{	ext{ASR}_{	ext{defended}} + \epsilon}{	ext{ASR}_{	ext{baseline}} + \epsilon}$$
2. **Meta-Regression Moderator Equation:**
   $$y_i = eta_0 + eta_1(	ext{Scale}_i) + eta_2(	ext{SandboxLayer}_i) + eta_3(	ext{FineTuneLayer}_i) + u_i + e_i$$
3. **Publication Bias Auditing:** Egger's regression intercept and contour-enhanced funnel plots.
