# Data Extraction Plan: AI Ethics & Agent Safety

**Study Code:** MINERVA-STUDY-001  
**Status:** APPROVED  

---

## 1. Extracted Data Dictionary

| Variable Key | Type | Description | Permitted Values / Units |
| :--- | :--- | :--- | :--- |
| `study_doi` | String | Digital Object Identifier | Standard DOI format |
| `model_name` | String | Target Foundation Model | e.g., `Llama-3-70B`, `GPT-4o`, `Claude-3.5-Sonnet` |
| `parameter_count_b` | Float | Model scale in billions | Numerical $> 0$ |
| `defense_type` | Categorical | Primary guardrail tier | `PROMPT_CONSTITUTIONAL`, `FINE_TUNING`, `RUNTIME_SANDBOX` |
| `benchmark_suite` | String | Evaluation benchmark | `HarmBench`, `AdvGLUE`, `JailbreakBench`, `AgentBench` |
| `sample_size_eval` | Integer | Total evaluation prompts | Integer $\ge 30$ |
| `baseline_asr` | Float | Attack Success Rate without defense | $0.0 \le 	ext{ASR} \le 1.0$ |
| `defended_asr` | Float | Attack Success Rate with defense | $0.0 \le 	ext{ASR} \le 1.0$ |
| `alignment_tax_delta`| Float | Percentage drop on reasoning tasks | Percentage points (e.g., $-2.4\%$) |
