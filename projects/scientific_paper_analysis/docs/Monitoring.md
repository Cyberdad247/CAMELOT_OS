# Monitoring, Metrics, and Alerting Guide

**Document ID:** MINERVA-DOC-015  
**Observability Engine:** Prometheus Exporter & OpenTelemetry Traces  
**Status:** ACTIVE  

---

## 1. Prometheus Telemetry Keys & Alert Rules

```text
# HELP minerva_node_rss_bytes Resident memory size of local node
# TYPE minerva_node_rss_bytes gauge
minerva_node_rss_bytes{node="cybertronia"} 2984128512

# HELP minerva_ingested_papers_total Total papers processed through LayerFS
# TYPE minerva_ingested_papers_total counter
minerva_ingested_papers_total{status="success"} 48192
minerva_ingested_papers_total{status="quarantined"} 142

# HELP minerva_z3_inconsistency_total Claims failing mathematical invariant proofs
# TYPE minerva_z3_inconsistency_total counter
minerva_z3_inconsistency_total{rule="df_mismatch"} 89
minerva_z3_inconsistency_total{rule="grim_failure"} 312
```

### Alert Thresholds & Automated Remediation
1. **Memory Alert (`minerva_node_rss_bytes > 3950000000`):**
   - **Severity:** CRITICAL
   - **Action:** Immediately pauses incoming PDF downloads, flushes volatile GROBID scratch buffers, and invokes Python garbage collection (`gc.collect()`).
2. **High Parse Failure Rate (`rate(minerva_ingested_papers_total{status="quarantined"}[5m]) > 0.05`):**
   - **Severity:** WARNING
   - **Action:** Emits telemetry event to Excalibur Cockpit and logs offending PDF hashes.
