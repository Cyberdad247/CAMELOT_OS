# Carrier-Safe Batch SMS Architecture Specification
**Status:** Approved  
**Date:** 2026-11-04  
**Author:** SIR_HELIOS / MERLIN_Ω / ANYA_Ω / ARTHUR_OMEGA  
**Target Subsystem:** `control_plane/mesh/batch_sms_dispatcher.py` & `control_plane/mesh/android_sms_transceiver.py`  

---

## 1. Executive Summary & Problem Definition
Camelot-OS has established a zero-cost sovereign cellular communications bridge, routing single SMS dispatches directly through the local Samsung Galaxy S26 Ultra sentinel (`SM-S948U`) over Tailscale (`http://100.106.246.126:8080`) using the open-source Android SMS Gateway (`Cyberdad247/android-sms-gateway`).

When scaling from individual notifications to batch communications (e.g., system-wide alert broadcasts, customer notification sequences, emergency paging, or mail-merge notifications), firing un-throttled burst requests directly through a consumer cellular SIM card introduces carrier-level risk:
1. **Carrier Spam Detection:** Major carriers (Verizon, AT&T, T-Mobile) employ automated heuristic traffic analyzers. Blasting $>10$ SMS messages in sub-second intervals flags the SIM card as a "commercial bot," risking silent message drops or temporary outgoing SMS suspension.
2. **Personalization Inflexibility:** Simple list broadcasts send identical text to all numbers. Real-world workflows require personalized variable substitution (`{name}`, `{status}`, `{token}`).
3. **Resilience & Fault Isolation:** If message #15 fails due to cellular handover or temporary network drop, the entire batch must not abort, nor should earlier recipients be duplicate-spammed during retries.

This specification defines the **Carrier-Safe Leaky-Bucket Batch SMS Engine** for Camelot-OS.

---

## 2. Architecture & Data Flow

```text
[Camelot-OS Control Plane / Runic CLI]
                    │
                    ▼
       ┌──────────────────────────┐
       │   BatchSmsDispatcher     │
       │  (Validates, Persists)   │
       └────────────┬─────────────┘
                    │
                    ▼
       ┌──────────────────────────┐
       │     LeakyBucketPacer     │ ◄─── Pacing Policy (2.0s + 0.3s jitter)
       │  (Anti-Spam Throttling)  │
       └────────────┬─────────────┘
                    │
                    ▼
       ┌──────────────────────────┐
       │  AndroidSmsTransceiver   │
       │ (Single-shot HTTP POST)  │
       └────────────┬─────────────┘
                    │
                    ▼ (Encrypted WireGuard / Tailscale 67ms)
       ┌──────────────────────────┐
       │ Samsung Galaxy S26 Ultra │
       │ (Ktor Netty Port 8080)   │
       └────────────┬─────────────┘
                    │
                    ▼ (Android SmsManager Baseband Radio)
       ┌──────────────────────────┐
       │   Carrier Cell Tower     │
       │   (+1 216-586-4607, etc) │
       └──────────────────────────┘
```

---

## 3. Core Modules & Data Contracts

### 3.1 Recipient & Batch Data Models
```python
@dataclass
class BatchRecipient:
    phone_number: str
    variables: Dict[str, Any]
    status: str = "PENDING"  # PENDING, IN_FLIGHT, SENT, DELIVERED, FAILED
    message_id: Optional[str] = None
    dispatched_at: Optional[float] = None
    error: Optional[str] = None

@dataclass
class BatchJob:
    batch_id: str
    template: str
    recipients: List[BatchRecipient]
    created_at: float
    pacing_seconds: float = 2.0
    jitter_range: Tuple[float, float] = (0.1, 0.4)
    sim_slot: int = 0
    status: str = "QUEUED"  # QUEUED, PROCESSING, PAUSED, COMPLETED, FAILED
```

### 3.2 Leaky-Bucket Anti-Spam Pacing Policy
To simulate organic human sender profiles and stay safely beneath carrier heuristic thresholds:
- **Base Interval ($\Delta t_{base}$):** 2.0 seconds between outgoing radio packets.
- **Organic Jitter ($\epsilon_{jitter}$):** Randomized pseudo-random variance between $+0.1$s and $+0.4$s per dispatch.
- **Max Burst Ceiling:** At most 3 consecutive messages before enforcing a mandatory cooldown pause of 4.0 seconds.

### 3.3 Safe Template Rendering
Template variables are rendered safely via deterministic token substitution (`{var_name}`) with strict validation:
```python
def render_template(template: str, variables: Dict[str, Any]) -> str:
    # Substitutes {name}, {code}, etc. If variable missing, falls back cleanly or raises validation error.
```

### 3.4 Persistent Storage & Crash Recovery
- Batch manifests are persisted to `03_VAULT/runtime_state/sms_batches/<batch_id>.json`.
- State is checkpointed atomically after each individual recipient dispatch.
- If the control plane restarts mid-batch, calling `dispatcher.resume_batch(batch_id)` picks up exactly from the first `PENDING` recipient without re-sending to completed numbers.

---

## 4. Verification & Testing Strategy
1. **Unit Tests (`tests/test_batch_sms_dispatcher.py`):**
   - Template rendering accuracy and missing variable handling.
   - Pacer timing enforcement (verifying $>1.8$s delay between simulated dispatches).
   - Atomic state file saving and recovery from simulated crash.
   - Failure isolation (single recipient failure does not halt remaining batch).
2. **Integration Test with Live Sentinel:**
   - Dry-run dispatch of multi-recipient batch.
   - Live delivery verification with carrier status polling.
