//! stdin/stdout contract used by the Python Lukas Ω node diagnostic shim.
//!
//! Request: `{"op": "parse_pantheon" | "resolve_tissues" | "evaluate_posts"
//!          | "architecture_digest" | "compare" | "format_summary", ...}`
//! Response: the operation's JSON result on stdout. Exit 2 on a malformed
//! request or unknown op; 0 otherwise.

use std::io::Read;

use serde_json::{json, Map, Value};

use camelot_node_diagnostic::{
    architecture_digest, build_report, compare, evaluate_posts, format_summary, parse_pantheon,
    resolve_tissues,
};

fn text<'a>(req: &'a Value, key: &str) -> &'a str {
    req.get(key).and_then(|v| v.as_str()).unwrap_or("")
}

fn objects(req: &Value, key: &str) -> Map<String, Value> {
    req.get(key)
        .and_then(Value::as_object)
        .cloned()
        .unwrap_or_default()
}

fn array(req: &Value, key: &str) -> Vec<Value> {
    req.get(key)
        .and_then(Value::as_array)
        .cloned()
        .unwrap_or_default()
}

fn main() {
    let mut raw = String::new();
    if let Err(err) = std::io::stdin().read_to_string(&mut raw) {
        eprintln!("node-diagnostic: cannot read request: {err}");
        std::process::exit(2);
    }

    let req: Value = match serde_json::from_str(&raw) {
        Ok(value) => value,
        Err(err) => {
            eprintln!("node-diagnostic: invalid JSON request: {err}");
            std::process::exit(2);
        }
    };

    let out = match text(&req, "op") {
        "parse_pantheon" => json!({"knights": parse_pantheon(text(&req, "text"))}),
        "resolve_tissues" => {
            let knights = array(&req, "knights");
            let available: Vec<String> = array(&req, "available")
                .iter()
                .filter_map(|name| name.as_str().map(str::to_string))
                .collect();
            json!({"tissues": resolve_tissues(&knights, &available)})
        }
        "evaluate_posts" => {
            let knights = array(&req, "knights");
            let count = |key: &str| req.get(key).and_then(Value::as_u64).unwrap_or(0) as usize;
            evaluate_posts(
                &knights,
                &objects(&req, "tissues"),
                &objects(&req, "ports"),
                count("tissue_files"),
                count("cartridges"),
            )
        }
        "build_report" => build_report(&req),
        "detect_caller" => json!({
            "caller": camelot_node_diagnostic::detect_caller(
                req.get("caller").and_then(Value::as_str),
                req.get("env").and_then(Value::as_object),
            ),
        }),
        "architecture_digest" => {
            json!({"sha256": architecture_digest(&objects(&req, "directories"))})
        }
        "compare" => compare(
            req.get("previous").filter(|value| value.is_object()),
            req.get("architecture").unwrap_or(&Value::Null),
            req.get("knights").unwrap_or(&Value::Null),
        ),
        "format_summary" => json!({
            "summary": format_summary(
                req.get("knights").unwrap_or(&Value::Null),
                req.get("architecture").unwrap_or(&Value::Null),
                req.get("comparison").unwrap_or(&Value::Null),
            ),
        }),
        other => {
            eprintln!("node-diagnostic: unknown op '{other}'");
            std::process::exit(2);
        }
    };

    println!("{out}");
}
