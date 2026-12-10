//! stdin/stdout contract used by the Python shim:
//! `{"title","content","explicit_tags","min_score","max_targets","targets":[...]}`
//! in, routing plan JSON out. Exit code 1 when routing is blocked.

use std::io::Read;

use camelot_mnemosyne_sort::{sort_source_material, NotebookTarget};

fn main() {
    let mut raw = String::new();
    if let Err(err) = std::io::stdin().read_to_string(&mut raw) {
        eprintln!("mnemosyne-sort: cannot read request: {err}");
        std::process::exit(2);
    }

    let req: serde_json::Value = match serde_json::from_str(&raw) {
        Ok(v) => v,
        Err(err) => {
            eprintln!("mnemosyne-sort: invalid JSON request: {err}");
            std::process::exit(2);
        }
    };

    let targets: Vec<NotebookTarget> = req
        .get("targets")
        .and_then(|v| v.as_array())
        .map(|rows| rows.iter().filter_map(NotebookTarget::from_json).collect())
        .unwrap_or_default();

    let explicit_tags: Vec<String> = req
        .get("explicit_tags")
        .and_then(|v| v.as_array())
        .map(|a| a.iter().filter_map(|t| t.as_str()).map(String::from).collect())
        .unwrap_or_default();

    // Sanitizing here keeps the tracked Python shim free of any dependency on
    // the (not-committed) TinyFish adapter while preserving its behaviour:
    // the original sanitized title and content before scoring.
    let raw_title = req.get("title").and_then(|v| v.as_str()).unwrap_or("");
    let raw_content = req.get("content").and_then(|v| v.as_str()).unwrap_or("");
    let (title, content) = if req.get("sanitize").and_then(|v| v.as_bool()).unwrap_or(false) {
        (
            camelot_web_sanitize::sanitize_untrusted_web(raw_title),
            camelot_web_sanitize::sanitize_untrusted_web(raw_content),
        )
    } else {
        (raw_title.to_string(), raw_content.to_string())
    };

    let out = sort_source_material(
        &targets,
        &title,
        &content,
        &explicit_tags,
        req.get("min_score").and_then(|v| v.as_f64()).unwrap_or(2.5),
        req.get("max_targets")
            .and_then(|v| v.as_u64())
            .unwrap_or(6) as usize,
        req.get("source_ingest_threshold")
            .and_then(|v| v.as_f64())
            .unwrap_or(6.0),
    );

    println!("{}", serde_json::to_string_pretty(&out).unwrap());
    if out.get("ok").and_then(|v| v.as_bool()) == Some(false) {
        std::process::exit(1);
    }
}
