//! stdin/stdout contract used by the Python shim.
//!
//! Request: `{"op": "ingest" | "plan_outbox" | "apply_outbox", ...}`
//! Response: the operation's JSON result on stdout. Exit 2 on a malformed
//! request or unknown op; 0 otherwise.

use std::io::Read;

use serde_json::{json, Value};

fn array(req: &Value, key: &str) -> Vec<Value> {
    req.get(key)
        .and_then(|v| v.as_array())
        .cloned()
        .unwrap_or_default()
}

fn text<'a>(req: &'a Value, key: &str) -> &'a str {
    req.get(key).and_then(|v| v.as_str()).unwrap_or("")
}

fn main() {
    let mut raw = String::new();
    if let Err(err) = std::io::stdin().read_to_string(&mut raw) {
        eprintln!("mnemosyne-squires: cannot read request: {err}");
        std::process::exit(2);
    }

    let req: Value = match serde_json::from_str(&raw) {
        Ok(v) => v,
        Err(err) => {
            eprintln!("mnemosyne-squires: invalid JSON request: {err}");
            std::process::exit(2);
        }
    };

    let out = match text(&req, "op") {
        "ingest" => camelot_mnemosyne_squires::plan_ingest(
            text(&req, "title"),
            text(&req, "content"),
            &array(&req, "routes"),
            &array(&req, "deliveries"),
            text(&req, "content_hash"),
            text(&req, "now"),
            text(&req, "stamp"),
            text(&req, "routed_dir"),
        ),
        "plan_outbox" => camelot_mnemosyne_squires::plan_outbox(
            &array(&req, "deliveries"),
            req.get("batch_size").and_then(|v| v.as_u64()).unwrap_or(10) as usize,
            req.get("dry_run").and_then(|v| v.as_bool()).unwrap_or(false),
        ),
        "apply_outbox" => {
            let mut deliveries = array(&req, "deliveries");
            camelot_mnemosyne_squires::apply_outbox(
                &mut deliveries,
                &array(&req, "results"),
                text(&req, "now"),
                req.get("max_retries").and_then(|v| v.as_u64()).unwrap_or(3) as usize,
            )
        }
        other => {
            eprintln!("mnemosyne-squires: unknown op '{other}'");
            json!({"ok": false, "error": format!("unknown op: {other}")})
        }
    };

    println!("{}", serde_json::to_string(&out).unwrap());
    if out.get("ok").and_then(|v| v.as_bool()) == Some(false) {
        std::process::exit(2);
    }
}
