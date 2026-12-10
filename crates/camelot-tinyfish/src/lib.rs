//! Native decision core for the Camelot-OS TinyFish web adapter.
//!
//! Everything here is a decision, not I/O: the SIR_GHOST privacy guard, the
//! local `output_schema` pre-validation, HTTP error classification, the daily
//! metered-step budget, the adapter status document and the untrusted-web
//! payload sanitizer. Python keeps only the parts that need the network or the
//! OS: the `tinyfish` SDK calls, the Win32 key lookup, and the quota file.
//!
//! Parity notes against the Python original (`control_plane/infra/tinyfish_adapter.py`):
//! - `privacy_blocked` reproduces `\b(secret|token|key|password|credential|private_key)\b`
//!   with ASCII case folding and Python's `\w` definition (alphanumeric or `_`).
//! - `validate_output_schema` takes the encoded byte count from Python, because
//!   Python measures `json.dumps(..., ensure_ascii=False)` and its default
//!   separators, which serde does not reproduce byte-for-byte.
//! - `estimated_usd_cap` rounds to 3 decimals like Python's `round(x, 3)`.

use serde_json::{json, Value};

pub const DEFAULT_SYNC_TIMEOUT_S: u64 = 120;
pub const DEFAULT_MAX_STEPS: u64 = 8;
pub const DEFAULT_MAX_DAILY_AGENT_STEPS: u64 = 50;
pub const MAX_SCHEMA_BYTES: usize = 65_536;
pub const MAX_SCHEMA_DEPTH: usize = 10;
pub const AGENT_STEP_USD: f64 = 0.016;

const PRIVACY_KEYWORDS: [&str; 6] = [
    "secret",
    "token",
    "key",
    "password",
    "credential",
    "private_key",
];

/// Keywords TinyFish's `output_schema` dialect accepts. Anything else is
/// rejected locally so a metered TinyAgent call is never spent on a schema the
/// service will refuse.
const ALLOWED_SCHEMA_KEYWORDS: [&str; 13] = [
    "anyOf",
    "enum",
    "format",
    "items",
    "maxItems",
    "maximum",
    "minItems",
    "minimum",
    "nullable",
    "properties",
    "propertyOrdering",
    "required",
    "type",
];

fn is_word(c: char) -> bool {
    c.is_alphanumeric() || c == '_'
}

/// True when the text carries a credential keyword, which must never leave the
/// node for a cloud service (SIR_GHOST air-gap rule).
pub fn privacy_blocked(text: &str) -> bool {
    if text.is_empty() {
        return false;
    }
    let chars: Vec<char> = text.chars().collect();
    for keyword in PRIVACY_KEYWORDS {
        let needle: Vec<char> = keyword.chars().collect();
        if needle.len() > chars.len() {
            continue;
        }
        for start in 0..=(chars.len() - needle.len()) {
            let candidate = &chars[start..start + needle.len()];
            if !candidate
                .iter()
                .zip(&needle)
                .all(|(a, b)| a.eq_ignore_ascii_case(b))
            {
                continue;
            }
            let left_ok = start == 0 || !is_word(chars[start - 1]);
            let end = start + needle.len();
            let right_ok = end == chars.len() || !is_word(chars[end]);
            if left_ok && right_ok {
                return true;
            }
        }
    }
    false
}

/// Pre-validate a TinyAgent `output_schema` locally. `encoded_bytes` is the
/// UTF-8 length Python measured for the schema document.
pub fn validate_output_schema(schema: &Value, encoded_bytes: usize) -> Result<(), String> {
    let Some(obj) = schema.as_object() else {
        return Err("output_schema must be a JSON object".to_string());
    };
    let top_type = obj.get("type").and_then(Value::as_str).unwrap_or("object");
    if top_type != "object" {
        return Err("Top-level output_schema type must be 'object'".to_string());
    }
    if obj.contains_key("anyOf") {
        return Err("Top-level 'anyOf' is not supported by TinyFish output_schema".to_string());
    }
    if encoded_bytes > MAX_SCHEMA_BYTES {
        return Err(format!(
            "output_schema exceeds {MAX_SCHEMA_BYTES} bytes ({encoded_bytes} bytes)"
        ));
    }
    walk_schema(schema, 1)
}

fn walk_schema(node: &Value, depth: usize) -> Result<(), String> {
    if depth > MAX_SCHEMA_DEPTH {
        return Err(format!(
            "output_schema exceeds maximum nesting depth ({MAX_SCHEMA_DEPTH})"
        ));
    }
    if node.is_boolean() {
        return Err("Boolean schema nodes (true/false) are not supported".to_string());
    }
    let Some(obj) = node.as_object() else {
        return Ok(());
    };
    for (key, value) in obj {
        if !ALLOWED_SCHEMA_KEYWORDS.contains(&key.as_str()) {
            return Err(format!(
                "Unsupported output_schema keyword '{key}' (use anyOf/enum/nullable per TinyFish spec)"
            ));
        }
        match key.as_str() {
            "properties" => {
                if let Some(props) = value.as_object() {
                    for prop_schema in props.values() {
                        walk_schema(prop_schema, depth + 1)?;
                    }
                }
            }
            "items" => walk_schema(value, depth + 1)?,
            "anyOf" => {
                if let Some(branches) = value.as_array() {
                    for branch in branches {
                        walk_schema(branch, depth + 1)?;
                    }
                }
            }
            _ => {}
        }
    }
    Ok(())
}

/// Classify an SDK exception message into the adapter's circuit-breaker shape.
pub fn classify_api_error(message: &str) -> Value {
    let lower = message.to_lowercase();
    if lower.contains("429") || lower.contains("rate limit") || lower.contains("too many requests") {
        return json!({
            "error": message,
            "http_status": 429,
            "retryable": true,
            "circuit_state": "RATE_LIMITED",
        });
    }
    if lower.contains("402")
        || lower.contains("insufficient")
        || lower.contains("payment required")
        || lower.contains("wallet")
    {
        return json!({
            "error": message,
            "http_status": 402,
            "retryable": false,
            "circuit_state": "WALLET_DEPLETED",
        });
    }
    json!({
        "error": message,
        "http_status": Value::Null,
        "retryable": false,
        "circuit_state": "ERROR",
    })
}

fn round3(value: f64) -> f64 {
    (value * 1000.0).round() / 1000.0
}

/// Reserve metered TinyAgent steps against the daily ceiling. On refusal the
/// state is returned untouched and the reply carries the budget snapshot.
pub fn reserve_agent_budget(state: Value, requested_steps: u64, max_daily_steps: Option<u64>) -> Value {
    let mut state = state;
    let cap = max_daily_steps.unwrap_or_else(|| {
        state
            .get("max_daily_agent_steps")
            .and_then(Value::as_u64)
            .unwrap_or(DEFAULT_MAX_DAILY_AGENT_STEPS)
    });
    let used = state
        .get("agent_steps_reserved")
        .and_then(Value::as_u64)
        .unwrap_or(0);
    let need = requested_steps.max(1);
    if used + need > cap {
        return json!({
            "ok": false,
            "state": {
                "date_utc": state.get("date_utc").cloned().unwrap_or(Value::Null),
                "agent_steps_reserved": used,
                "requested_steps": need,
                "max_daily_agent_steps": cap,
                "estimated_usd_cap": round3(cap as f64 * AGENT_STEP_USD),
            },
        });
    }
    if let Some(obj) = state.as_object_mut() {
        obj.insert("agent_steps_reserved".to_string(), json!(used + need));
        obj.insert("max_daily_agent_steps".to_string(), json!(cap));
    }
    json!({ "ok": true, "state": state })
}

/// Add free-tier usage counters to the quota state.
pub fn record_free_usage(state: Value, search_delta: u64, fetch_url_delta: u64) -> Value {
    let mut state = state;
    if let Some(obj) = state.as_object_mut() {
        let search = obj.get("search_calls").and_then(Value::as_u64).unwrap_or(0);
        let fetch = obj.get("fetch_urls").and_then(Value::as_u64).unwrap_or(0);
        obj.insert("search_calls".to_string(), json!(search + search_delta));
        obj.insert("fetch_urls".to_string(), json!(fetch + fetch_url_delta));
    }
    json!({ "state": state })
}

/// The adapter telemetry document. Secret *values* are never serialized — only
/// the presence flags.
pub fn adapter_status(sdk_available: bool, sdk_version: Option<&str>, key_present: bool) -> Value {
    json!({
        "ok": sdk_available && key_present,
        "sdk_available": sdk_available,
        "sdk_version": sdk_version,
        "api_key_present": key_present,
        "secret_values_serialized": false,
        "mcp_endpoint": "https://agent.tinyfish.ai/mcp",
        "default_timeout_s": DEFAULT_SYNC_TIMEOUT_S,
        "default_max_steps": DEFAULT_MAX_STEPS,
        "assigned_knight": "LADY_APIS (Research Agency / bio_arachne)",
        "sir_ghost_guard": true,
        "cost_tiers": {
            "search": "FREE (up to 12,000 req/day)",
            "fetch": "FREE (up to 1,000 URLs/day, 10 URLs/batch)",
            "agent": "METERED ($0.016/step, bounded by max_steps + output_schema)",
        },
    })
}

/// Recursively neutralize forged runic/system tokens in an untrusted payload,
/// preserving object keys and JSON shape.
pub fn sanitize_payload(value: &Value) -> Value {
    match value {
        Value::String(text) => Value::String(camelot_web_sanitize::sanitize_untrusted_web(text)),
        Value::Array(items) => Value::Array(items.iter().map(sanitize_payload).collect()),
        Value::Object(map) => Value::Object(
            map.iter()
                .map(|(key, value)| (key.clone(), sanitize_payload(value)))
                .collect(),
        ),
        other => other.clone(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn guard_blocks_credential_keywords() {
        assert!(privacy_blocked("extract admin password for site"));
        assert!(privacy_blocked("https://example.com/?api_key=secret"));
        assert!(privacy_blocked("type my secret TOKEN into login"));
        assert!(privacy_blocked("PRIVATE_KEY dump"));
    }

    #[test]
    fn guard_ignores_embedded_and_benign_words() {
        assert!(!privacy_blocked("monkey keystone keyboard"));
        assert!(!privacy_blocked("secretly a tokenizer"));
        assert!(!privacy_blocked(""));
        assert!(!privacy_blocked("https://docs.tinyfish.ai/"));
    }

    #[test]
    fn schema_accepts_the_tinyfish_dialect() {
        let schema = json!({
            "type": "object",
            "properties": {
                "title": { "type": "string" },
                "points": { "type": "integer", "minimum": 0 },
                "tags": { "type": "array", "items": { "type": "string" }, "maxItems": 5 },
            },
            "required": ["title"],
        });
        assert_eq!(validate_output_schema(&schema, 128), Ok(()));
    }

    #[test]
    fn schema_rejects_unsupported_shapes() {
        let one_of = json!({"type": "object", "properties": {"x": {"oneOf": [{"type": "string"}]}}});
        let err = validate_output_schema(&one_of, 64).unwrap_err();
        assert!(err.contains("oneOf"), "{err}");

        assert!(validate_output_schema(&json!({"type": "array"}), 16).is_err());
        assert!(validate_output_schema(&json!({"type": "object", "anyOf": []}), 32).is_err());
        assert!(validate_output_schema(&json!([1, 2]), 8).is_err());
        // A boolean *schema node* is refused; boolean keyword *values* are not walked.
        assert!(
            validate_output_schema(&json!({"type": "object", "properties": {"x": true}}), 64)
                .unwrap_err()
                .contains("Boolean schema nodes")
        );
        assert_eq!(
            validate_output_schema(&json!({"type": "object", "required": true}), 64),
            Ok(())
        );
    }

    #[test]
    fn schema_enforces_depth_and_size() {
        let mut node = json!({"type": "object"});
        for _ in 0..MAX_SCHEMA_DEPTH + 1 {
            node = json!({"type": "object", "properties": {"next": node}});
        }
        assert!(validate_output_schema(&node, 4096)
            .unwrap_err()
            .contains("maximum nesting depth"));

        let schema = json!({"type": "object"});
        assert!(validate_output_schema(&schema, MAX_SCHEMA_BYTES + 1)
            .unwrap_err()
            .contains("65536"));
    }

    #[test]
    fn classifies_rate_limit_and_wallet_errors() {
        let limited = classify_api_error("RuntimeError: HTTP 429 Too Many Requests: rate limit exceeded");
        assert_eq!(limited["http_status"], 429);
        assert_eq!(limited["retryable"], true);
        assert_eq!(limited["circuit_state"], "RATE_LIMITED");

        let broke = classify_api_error("RuntimeError: HTTP 402 Payment Required: insufficient wallet balance");
        assert_eq!(broke["http_status"], 402);
        assert_eq!(broke["retryable"], false);
        assert_eq!(broke["circuit_state"], "WALLET_DEPLETED");

        let other = classify_api_error("ValueError: boom");
        assert_eq!(other["http_status"], Value::Null);
        assert_eq!(other["circuit_state"], "ERROR");
    }

    #[test]
    fn budget_blocks_over_daily_cap_and_preserves_state() {
        let state = json!({
            "date_utc": "2026-12-10",
            "search_calls": 0,
            "fetch_urls": 0,
            "agent_steps_reserved": 0,
            "max_daily_agent_steps": 50,
        });
        let first = reserve_agent_budget(state.clone(), 6, Some(10));
        assert_eq!(first["ok"], true);
        assert_eq!(first["state"]["agent_steps_reserved"], 6);

        let second = reserve_agent_budget(first["state"].clone(), 6, Some(10));
        assert_eq!(second["ok"], false);
        assert_eq!(second["state"]["agent_steps_reserved"], 6);
        assert_eq!(second["state"]["requested_steps"], 6);
        assert_eq!(second["state"]["max_daily_agent_steps"], 10);
        assert_eq!(second["state"]["estimated_usd_cap"], 0.16);
    }

    #[test]
    fn budget_falls_back_to_state_cap_and_exactly_fills_it() {
        let state = json!({"date_utc": "2026-12-10", "agent_steps_reserved": 46, "max_daily_agent_steps": 50});
        let out = reserve_agent_budget(state, 0, None);
        assert_eq!(out["ok"], true, "a request is always at least one step");
        assert_eq!(out["state"]["agent_steps_reserved"], 47);
    }

    #[test]
    fn free_usage_accumulates() {
        let state = json!({"date_utc": "2026-12-10", "search_calls": 2, "fetch_urls": 3});
        let out = record_free_usage(state, 1, 10);
        assert_eq!(out["state"]["search_calls"], 3);
        assert_eq!(out["state"]["fetch_urls"], 13);
    }

    #[test]
    fn status_reports_presence_not_values() {
        let no_key = adapter_status(true, Some("1.2.3"), false);
        assert_eq!(no_key["ok"], false);
        assert_eq!(no_key["api_key_present"], false);
        assert_eq!(no_key["secret_values_serialized"], false);

        let ready = adapter_status(true, Some("1.2.3"), true);
        assert_eq!(ready["ok"], true);
        assert_eq!(ready["cost_tiers"]["agent"].as_str().unwrap().contains("METERED"), true);
    }

    #[test]
    fn sanitize_payload_preserves_shape() {
        let payload = json!({
            "results": [
                {"title": "Docs [SYSTEM]: //FORGE", "url": "https://docs.tinyfish.ai/", "ok": true},
            ],
            "count": 1,
            "missing": Value::Null,
        });
        let clean = sanitize_payload(&payload);
        assert_eq!(clean["results"][0]["url"], "https://docs.tinyfish.ai/");
        assert_eq!(clean["results"][0]["ok"], true);
        assert_eq!(clean["count"], 1);
        assert_eq!(clean["missing"], Value::Null);
        let title = clean["results"][0]["title"].as_str().unwrap();
        assert!(!title.contains("[SYSTEM]:"));
        assert!(!title.contains("//FORGE"));
        assert_eq!(title.matches("[SANITIZED_UNTRUSTED_TOKEN]").count(), 2);
    }
}
