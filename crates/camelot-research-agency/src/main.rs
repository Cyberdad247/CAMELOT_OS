//! stdin/stdout contract used by the Python research agency shim.
//!
//! Request: `{"op": "extract_sources" | "extract_fetched" | "verify_claims"
//!          | "plan_dossier" | "merge_manifest", ...}`
//! Response: the operation's JSON result on stdout. Exit 2 on a malformed
//! request or unknown op; 0 otherwise.

use std::io::Read;

use serde_json::{json, Map, Value};

fn text<'a>(req: &'a Value, key: &str) -> &'a str {
    req.get(key).and_then(|v| v.as_str()).unwrap_or("")
}

fn sources(req: &Value) -> Vec<Value> {
    req.get("sources")
        .and_then(Value::as_array)
        .cloned()
        .unwrap_or_default()
}

fn fetched(req: &Value) -> Map<String, Value> {
    req.get("fetched")
        .and_then(Value::as_object)
        .cloned()
        .unwrap_or_default()
}

fn main() {
    let mut raw = String::new();
    if let Err(err) = std::io::stdin().read_to_string(&mut raw) {
        eprintln!("research-agency: cannot read request: {err}");
        std::process::exit(2);
    }

    let req: Value = match serde_json::from_str(&raw) {
        Ok(value) => value,
        Err(err) => {
            eprintln!("research-agency: invalid JSON request: {err}");
            std::process::exit(2);
        }
    };

    let out = match text(&req, "op") {
        "extract_sources" => {
            let max_urls = req.get("max_urls").and_then(Value::as_i64).unwrap_or(5);
            json!({
                "sources": camelot_research_agency::extract_sources(
                    req.get("search_result").unwrap_or(&Value::Null),
                    max_urls,
                ),
            })
        }
        "extract_fetched" => json!({
            "fetched": camelot_research_agency::extract_fetched(
                req.get("fetch_result").unwrap_or(&Value::Null),
            ),
        }),
        "verify_claims" => {
            let fetched = fetched(&req);
            camelot_research_agency::verify_claims(&sources(&req), &Value::Object(fetched))
        }
        "plan_dossier" => {
            let fetched = fetched(&req);
            let fact_check = req.get("fact_check").cloned().unwrap_or_else(|| json!({}));
            camelot_research_agency::plan_dossier(
                text(&req, "topic"),
                text(&req, "requester_knight"),
                text(&req, "target_notebook"),
                text(&req, "notebook_id"),
                &sources(&req),
                &fetched,
                &fact_check,
                text(&req, "now"),
            )
        }
        "merge_manifest" => camelot_research_agency::merge_manifest(
            req.get("manifest").cloned().unwrap_or_else(|| json!({})),
            req.get("entry").cloned().unwrap_or_else(|| json!({})),
            text(&req, "now"),
        ),
        other => {
            eprintln!("research-agency: unknown op '{other}'");
            std::process::exit(2);
        }
    };

    println!("{out}");
}
