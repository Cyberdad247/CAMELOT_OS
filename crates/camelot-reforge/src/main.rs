//! stdin/stdout contract used by the Python Cybertronia reforge shim.
//!
//! Request: `{"op": "crucible_gate" | "delta_paths" | "outbox_plan" | "bundle_digest", ...}`
//! Response: the operation's JSON result on stdout. Exit 2 on a malformed
//! request or unknown op; 0 otherwise.

use std::io::Read;

use serde_json::{json, Map, Value};

use camelot_reforge::{bundle_digest, crucible_gate, delta_paths, outbox_plan};

fn text<'a>(req: &'a Value, key: &str) -> &'a str {
    req.get(key).and_then(|v| v.as_str()).unwrap_or("")
}

fn objects(req: &Value, key: &str) -> Map<String, Value> {
    req.get(key)
        .and_then(Value::as_object)
        .cloned()
        .unwrap_or_default()
}

fn main() {
    let mut raw = String::new();
    if let Err(err) = std::io::stdin().read_to_string(&mut raw) {
        eprintln!("reforge: cannot read request: {err}");
        std::process::exit(2);
    }

    let req: Value = match serde_json::from_str(&raw) {
        Ok(value) => value,
        Err(err) => {
            eprintln!("reforge: invalid JSON request: {err}");
            std::process::exit(2);
        }
    };

    let out = match text(&req, "op") {
        "crucible_gate" => {
            let secret_paths: Vec<String> = req
                .get("secret_paths")
                .and_then(Value::as_array)
                .map(|items| {
                    items
                        .iter()
                        .filter_map(|item| item.as_str().map(str::to_string))
                        .collect()
                })
                .unwrap_or_default();
            crucible_gate(req.get("manifest").unwrap_or(&Value::Null), &secret_paths)
        }
        "delta_paths" => json!({
            "paths": delta_paths(&objects(&req, "local_files"), &objects(&req, "remote_files")),
        }),
        "outbox_plan" => {
            let lines: Vec<String> = req
                .get("lines")
                .and_then(Value::as_array)
                .map(|items| {
                    items
                        .iter()
                        .filter_map(|item| item.as_str().map(str::to_string))
                        .collect()
                })
                .unwrap_or_default();
            json!({"entries": outbox_plan(&lines)})
        }
        "bundle_digest" => json!({"digest": bundle_digest(&objects(&req, "files"))}),
        other => {
            eprintln!("reforge: unknown op '{other}'");
            std::process::exit(2);
        }
    };

    println!("{out}");
}
