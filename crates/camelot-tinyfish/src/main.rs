//! stdin/stdout contract used by the Python TinyFish shim.
//!
//! Request: `{"op": "sanitize" | "sanitize_payload" | "guard" | "validate_schema"
//!          | "classify_error" | "reserve_budget" | "record_free" | "status", ...}`
//! Response: the operation's JSON result on stdout. Exit 2 on a malformed
//! request or unknown op; 0 otherwise.

use std::io::Read;

use serde_json::{json, Value};

fn text<'a>(req: &'a Value, key: &str) -> &'a str {
    req.get(key).and_then(|v| v.as_str()).unwrap_or("")
}

fn u64_of(req: &Value, key: &str, fallback: u64) -> u64 {
    req.get(key).and_then(|v| v.as_u64()).unwrap_or(fallback)
}

fn main() {
    let mut raw = String::new();
    if let Err(err) = std::io::stdin().read_to_string(&mut raw) {
        eprintln!("camelot-tinyfish: cannot read request: {err}");
        std::process::exit(2);
    }

    let req: Value = match serde_json::from_str(&raw) {
        Ok(v) => v,
        Err(err) => {
            eprintln!("camelot-tinyfish: invalid JSON request: {err}");
            std::process::exit(2);
        }
    };

    let out = match text(&req, "op") {
        "sanitize" => json!({
            "text": camelot_web_sanitize::sanitize_untrusted_web(text(&req, "text")),
        }),
        "sanitize_payload" => json!({
            "payload": camelot_tinyfish::sanitize_payload(req.get("payload").unwrap_or(&Value::Null)),
        }),
        "guard" => json!({
            "blocked": camelot_tinyfish::privacy_blocked(text(&req, "text")),
        }),
        "validate_schema" => {
            let schema = req.get("schema").cloned().unwrap_or(Value::Null);
            let bytes = u64_of(&req, "encoded_bytes", 0) as usize;
            match camelot_tinyfish::validate_output_schema(&schema, bytes) {
                Ok(()) => json!({"ok": true, "error": Value::Null}),
                Err(err) => json!({"ok": false, "error": err}),
            }
        }
        "classify_error" => camelot_tinyfish::classify_api_error(text(&req, "message")),
        "reserve_budget" => camelot_tinyfish::reserve_agent_budget(
            req.get("state").cloned().unwrap_or_else(|| json!({})),
            u64_of(&req, "requested_steps", 0),
            req.get("max_daily_steps").and_then(Value::as_u64),
        ),
        "record_free" => camelot_tinyfish::record_free_usage(
            req.get("state").cloned().unwrap_or_else(|| json!({})),
            u64_of(&req, "search_delta", 0),
            u64_of(&req, "fetch_url_delta", 0),
        ),
        "status" => camelot_tinyfish::adapter_status(
            req.get("sdk_available").and_then(Value::as_bool).unwrap_or(false),
            req.get("sdk_version").and_then(Value::as_str),
            req.get("key_present").and_then(Value::as_bool).unwrap_or(false),
        ),
        other => {
            eprintln!("camelot-tinyfish: unknown op '{other}'");
            std::process::exit(2);
        }
    };

    println!("{out}");
}
