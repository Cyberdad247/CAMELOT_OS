# Low-Level Design Document (LLDD): CitationParsing Module

**Document ID:** MINERVA-LLDD-CITATIONPARSING  
**Component:** `pipeline/CitationParsing`  
**Status:** RATIFIED  

---

## 1. Internal Architecture & Dataflow

```mermaid
flowchart LR
    A["Raw Task Message"] --> B["Schema Validator (Pydantic / Zod)"]
    B --> C["CAS Memory Buffer (LayerFS)"]
    C --> D["CitationParsing Execution Core"]
    D --> E["Output Invariant Prover"]
    E --> F["Downstream Pipeline Bus"]
    D -.->|On Failure| G["Dead Letter Queue"]
```

---

## 2. Formal Data Structures & API Contracts

```typescript
export interface ICitationParsingPayload {
  taskId: string;
  sourcePaperSha256: string;
  sourceUri: string;
  ingestTimestamp: string;
  configuration: {
    strictValidation: boolean;
    timeoutSeconds: number;
    maxMemoryAllocMb: number;
  };
  data: Record<string, unknown>;
}

export interface ICitationParsingResult {
  taskId: string;
  sourcePaperSha256: string;
  executionDurationMs: number;
  status: 'SUCCESS' | 'WARNING_WITH_RECOVERY' | 'FATAL_QUARANTINED';
  outputArtifactUri: string;
  outputDigestSha256: string;
  confidenceScore: number;
  provenanceEntry: {
    workerId: string;
    kernelTimestamp: string;
    metrics: {
      rssMemoryDeltaMb: number;
      cpuCycles: number;
    };
  };
}
```

---

## 3. Circuit Breaker & Exponential Backoff Algorithm
The worker applies an exponential backoff retry loop with full jitter:
$$t_\text{retry} = \min(t_\text{max}, t_\text{base} \times 2^\text{attempt}) \times (1 + \text{random}(0, 0.2))$$
where $t_\text{base} = 500\text{ms}$, $t_\text{max} = 10\text{s}$, and maximum attempts $= 3$.
