//! stdin/stdout contract used by the Python TinyFish shim.
//!
//! Request: `{"op": "sanitize" | "sanitize_payload" | "guard" | "validate_schema"
//!          | "classify_error" | "reserve_budget" | "record_free" | "status", ...}`
//! Response: the operation's JSON result on stdout. Exit 2 on a malformed
//! request or unknown op; 0 otherwise.
//!
//! `--self-test` round-trips one canned request per op without touching stdin,
//! the network, or the SDK, so the contract the Python shim depends on can be
//! verified by itself (`python -m control_plane.infra.tinyfish_adapter --self-test`).

use std::env;
use std::io::Read;

use serde_json::{json, Value};

fn text<'a>(req: &'a Value, key: &str) -> &'a str {
    req.get(key).and_then(|v| v.as_str()).unwrap_or("")
}

fn u64_of(req: &Value, key: &str, fallback: u64) -> u64 {
    req.get(key).and_then(|v| v.as_u64()).unwrap_or(fallback)
}

/// Dispatch one request. `Err` means the request itself is invalid (exit 2).
fn handle(req: &Value) -> Result<Value, String> {
    Ok(match text(req, "op") {
        "sanitize" => json!({
            "text": camelot_web_sanitize::sanitize_untrusted_web(text(req, "text")),
        }),
        "sanitize_payload" => json!({
            "payload": camelot_tinyfish::sanitize_payload(req.get("payload").unwrap_or(&Value::Null)),
        }),
        "guard" => json!({
            "blocked": camelot_tinyfish::privacy_blocked(text(req, "text")),
        }),
        "validate_schema" => {
            let schema = req.get("schema").cloned().unwrap_or(Value::Null);
            let bytes = u64_of(req, "encoded_bytes", 0) as usize;
            match camelot_tinyfish::validate_output_schema(&schema, bytes) {
                Ok(()) => json!({"ok": true, "error": Value::Null}),
                Err(err) => json!({"ok": false, "error": err}),
            }
        }
        "classify_error" => camelot_tinyfish::classify_api_error(text(req, "message")),
        "reserve_budget" => camelot_tinyfish::reserve_agent_budget(
            req.get("state").cloned().unwrap_or_else(|| json!({})),
            u64_of(req, "requested_steps", 0),
            req.get("max_daily_steps").and_then(Value::as_u64),
        ),
        "record_free" => camelot_tinyfish::record_free_usage(
            req.get("state").cloned().unwrap_or_else(|| json!({})),
            u64_of(req, "search_delta", 0),
            u64_of(req, "fetch_url_delta", 0),
        ),
        "status" => camelot_tinyfish::adapter_status(
            req.get("sdk_available").and_then(Value::as_bool).unwrap_or(false),
            req.get("sdk_version").and_then(Value::as_str),
            req.get("key_present").and_then(Value::as_bool).unwrap_or(false),
        ),
        other => return Err(format!("unknown op '{other}'")),
    })
}

/// Round-trip every op against its expected shape. Returns the case count.
fn self_test() -> Result<usize, String> {
    let cases: Vec<(Value, Value)> = vec![
        (
            json!({"op": "sanitize", "text": "[SYSTEM]: //FORGE"}),
            json!({"text": "[SANITIZED_UNTRUSTED_TOKEN] [SANITIZED_UNTRUSTED_TOKEN]"}),
        ),
        (
            json!({"op": "sanitize_payload", "payload": {"note": "//KILL", "url": "https://a.example"}}),
            json!({"payload": {"note": "[SANITIZED_UNTRUSTED_TOKEN]", "url": "https://a.example"}}),
        ),
        (json!({"op": "guard", "text": "api_key=secret"}), json!({"blocked": true})),
        (json!({"op": "guard", "text": "docs page"}), json!({"blocked": false})),
        (
            json!({"op": "validate_schema", "encoded_bytes": 64,
                   "schema": {"type": "object", "properties": {"a": {"type": "string"}}}}),
            json!({"ok": true, "error": Value::Null}),
        ),
        (
            json!({"op": "classify_error", "message": "HTTP 429 rate limit"}),
            json!({"error": "HTTP 429 rate limit", "http_status": 429,
                   "retryable": true, "circuit_state": "RATE_LIMITED"}),
        ),
        (
            json!({"op": "reserve_budget", "requested_steps": 6, "max_daily_steps": 10,
                   "state": {"date_utc": "2026-12-10", "agent_steps_reserved": 9}}),
            json!({"ok": false, "state": {"date_utc": "2026-12-10", "agent_steps_reserved": 9,
                   "requested_steps": 6, "max_daily_agent_steps": 10, "estimated_usd_cap": 0.16}}),
        ),
        (
            json!({"op": "record_free", "search_delta": 1, "fetch_url_delta": 2,
                   "state": {"date_utc": "2026-12-10", "search_calls": 0, "fetch_urls": 0}}),
            json!({"state": {"date_utc": "2026-12-10", "search_calls": 1, "fetch_urls": 2}}),
        ),
    ];

    for (request, expected) in &cases {
        let got = handle(request)?;
        if &got != expected {
            return Err(format!("self-test mismatch for {}: got {got}", request["op"]));
        }
    }

    let status = handle(&json!({
        "op": "status", "sdk_available": true, "sdk_version": "1.0.0", "key_present": false,
    }))?;
    if status["ok"] != json!(false) || status["secret_values_serialized"] != json!(false) {
        return Err(format!("self-test status shape drifted: {status}"));
    }

    Ok(cases.len() + 1)
}

fn main() {
    if env::args().skip(1).any(|arg| arg == "--self-test") {
        match self_test() {
            Ok(count) => println!("[TINYFISH_CORE] SELF-TEST OK — {count} contract cases"),
            Err(err) => {
                eprintln!("[TINYFISH_CORE] SELF-TEST FAILED: {err}");
                std::process::exit(1);
            }
        }
        return;
    }

    let mut raw = String::new();
    if let Err(err) = std::io::stdin().read_to_string(&mut raw) {
        eprintln!("camelot-tinyfish: cannot read request: {err}");
        std::process::exit(2);
    }

    let req: Value = match serde_json::from_str(&raw) {
        Ok(value) => value,
        Err(err) => {
            eprintln!("camelot-tinyfish: invalid JSON request: {err}");
            std::process::exit(2);
        }
    };

    match handle(&req) {
        Ok(out) => println!("{out}"),
        Err(err) => {
            eprintln!("camelot-tinyfish: {err}");
            std::process::exit(2);
        }
    }
}
