//! Lady Mnemosyne squire guild core.
//!
//! Rust port of `squires/mnemosyne_squires.py`. The three squires are decisions
//! over JSON: payload shaping/truncation (SQUIRE_ARCHIVIST), dedupe against the
//! routing ledger, and outbox retry/dead-letter accounting (SQUIRE_SYNC_WORKER).
//! The Python boundary keeps what only it can do: filesystem layout under the
//! repo root, the argparse CLI, and the live CloudBrain push (credentials).

use serde_json::{json, Map, Value};

use camelot_web_sanitize::sanitize_untrusted_web;

pub const GOVERNOR: &str = "LADY_MNEMOSYNE";
pub const MAX_SOURCE_CHARS: usize = 12_000;
pub const MAX_NOTE_CHARS: usize = 1_800;

pub const TRUNCATION_NOTE: &str =
    "\n\n...[truncated by SquireArchivist to preserve notebook signal density]...";

fn route_str<'a>(route: &'a Map<String, Value>, key: &str) -> &'a str {
    route.get(key).and_then(|v| v.as_str()).unwrap_or("")
}

/// Python string slicing counts code points, not bytes.
fn truncate_chars(text: &str, limit: usize) -> (String, bool) {
    let mut out = String::with_capacity(text.len().min(limit));
    let mut count = 0;
    for ch in text.chars() {
        if count == limit {
            return (out, true);
        }
        out.push(ch);
        count += 1;
    }
    (out, false)
}

/// Build the routed dossier markdown for one notebook target.
pub fn shape_payload(
    title: &str,
    content: &str,
    route: &Map<String, Value>,
    max_source_chars: usize,
    max_note_chars: usize,
) -> Value {
    let clean_title = sanitize_untrusted_web(title);
    let clean_body = sanitize_untrusted_web(content);
    let mode = match route.get("ingest_mode").and_then(|v| v.as_str()) {
        Some(m) if !m.is_empty() => m,
        _ => "note",
    };
    let limit = if mode == "source" {
        max_source_chars
    } else {
        max_note_chars
    };
    let (mut trimmed, truncated) = truncate_chars(&clean_body, limit);
    if truncated {
        trimmed.push_str(TRUNCATION_NOTE);
    }

    let matched: Vec<&str> = route
        .get("matched_tags")
        .and_then(|v| v.as_array())
        .map(|rows| rows.iter().filter_map(|t| t.as_str()).collect())
        .unwrap_or_default();
    let score = route.get("score").map(|v| v.to_string()).unwrap_or_default();

    let payload = format!(
        "# [{}] {}\n- **Routed By:** `{}` (`SQUIRE_TRIAGE -> SQUIRE_ARCHIVIST -> SQUIRE_COURIER`)\n- **Target Notebook:** `{}` (`{}`)\n- **Relevance Score:** `{}` | **Matched Signals:** `{}`\n\n{}\n",
        mode.to_uppercase(),
        clean_title,
        GOVERNOR,
        route_str(route, "target_id"),
        route_str(route, "notebook_id"),
        score,
        matched.join(", "),
        trimmed
    );

    json!({"payload": payload, "truncated": truncated, "ingest_mode": mode})
}

/// True when this (content_hash, notebook_id) pair already exists in the ledger.
pub fn already_routed(content_hash: &str, notebook_id: &str, deliveries: &[Value]) -> bool {
    deliveries.iter().any(|row| {
        row.get("content_hash").and_then(|v| v.as_str()) == Some(content_hash)
            && row.get("notebook_id").and_then(|v| v.as_str()) == Some(notebook_id)
    })
}

/// Split planned routes into deliverable routes and duplicate skips.
pub fn dedupe_routes(content_hash: &str, routes: &[Value], deliveries: &[Value]) -> Value {
    let mut deliver = Vec::new();
    let mut skipped = Vec::new();
    for route in routes {
        let notebook_id = route.get("notebook_id").and_then(|v| v.as_str()).unwrap_or("");
        if already_routed(content_hash, notebook_id, deliveries) {
            skipped.push(json!({
                "target_id": route.get("target_id").cloned().unwrap_or(Value::Null),
                "notebook_id": notebook_id,
                "reason": "duplicate_content_hash",
            }));
            continue;
        }
        deliver.push(route.clone());
    }
    json!({"deliver": deliver, "skipped": skipped})
}

/// Python `re.sub(r"[^a-zA-Z0-9]+", "_", s).strip("_")[:60] or "routed_source"`.
pub fn slugify(text: &str) -> String {
    let mut out = String::new();
    for ch in text.trim().to_lowercase().chars() {
        if ch.is_ascii_alphanumeric() {
            out.push(ch);
        } else if !out.ends_with('_') {
            out.push('_');
        }
    }
    let slug: String = out.trim_matches('_').chars().take(60).collect();
    if slug.is_empty() {
        "routed_source".to_string()
    } else {
        slug
    }
}

/// Dedupe, shape and lay out one routing plan: everything the shim used to build
/// in Python, minus the file write and the credentialed push it cannot do.
pub fn plan_ingest(
    title: &str,
    content: &str,
    routes: &[Value],
    deliveries: &[Value],
    content_hash: &str,
    now: &str,
    stamp: &str,
    routed_dir: &str,
) -> Value {
    let selection = dedupe_routes(content_hash, routes, deliveries);
    let mut items = Vec::new();
    for route in selection["deliver"].as_array().into_iter().flatten() {
        let Some(map) = route.as_object() else {
            continue;
        };
        let shaped = shape_payload(title, content, map, MAX_SOURCE_CHARS, MAX_NOTE_CHARS);
        let path = std::path::Path::new(routed_dir)
            .join(slugify(route_str(map, "target_id")))
            .join(format!("{}_{}.md", stamp, slugify(title)));
        let receipt = json!({
            "timestamp_utc": now,
            "target_id": route_str(map, "target_id"),
            "notebook_id": route_str(map, "notebook_id"),
            "target_kind": map.get("target_kind").and_then(|v| v.as_str()).unwrap_or("knight"),
            "ingest_mode": shaped["ingest_mode"].clone(),
            "score": map.get("score").cloned().unwrap_or(Value::Null),
            "matched_tags": map.get("matched_tags").cloned().unwrap_or_else(|| json!([])),
            "content_hash": content_hash,
            "local_vfs_path": path.to_string_lossy(),
            "cloud_pushed": false,
            "cloud_error": Value::Null,
        });
        items.push(json!({
            "payload": shaped["payload"].clone(),
            "truncated": shaped["truncated"].clone(),
            "receipt": receipt,
        }));
    }
    json!({"items": items, "skipped": selection["skipped"].clone()})
}

fn flag(row: &Value, key: &str) -> bool {
    match row.get(key) {
        Some(Value::Bool(v)) => *v,
        Some(Value::String(s)) => !s.is_empty(),
        _ => false,
    }
}

/// Decide which pending deliveries this drain may attempt, and load their payloads.
pub fn plan_outbox(deliveries: &[Value], batch_size: usize, dry_run: bool) -> Value {
    let cap = batch_size.max(1);
    let mut attempts = Vec::new();
    let mut attempted = 0usize;
    let mut pending_remaining = 0usize;

    for (index, row) in deliveries.iter().enumerate() {
        if flag(row, "cloud_pushed") || flag(row, "dead_letter") {
            continue;
        }
        if row.get("target_kind").and_then(|v| v.as_str()).unwrap_or("knight") != "knight" {
            continue;
        }
        if attempted >= cap {
            pending_remaining += 1;
            continue;
        }
        attempted += 1;
        if dry_run {
            continue;
        }

        let path = row.get("local_vfs_path").and_then(|v| v.as_str()).unwrap_or("");
        let local = std::path::Path::new(path);
        if !local.exists() {
            attempts.push(json!({
                "index": index,
                "missing": true,
                "error": format!("Local VFS dossier missing: {path}"),
            }));
            continue;
        }

        let payload = std::fs::read(local)
            .map(|bytes| String::from_utf8_lossy(&bytes).into_owned())
            .unwrap_or_default();
        attempts.push(json!({
            "index": index,
            "missing": false,
            "target_id": row.get("target_id").and_then(|v| v.as_str()).unwrap_or(""),
            "ingest_mode": row.get("ingest_mode").and_then(|v| v.as_str()).unwrap_or("note"),
            "title": local.file_stem().and_then(|s| s.to_str()).unwrap_or(""),
            "local_vfs_path": path,
            "payload": payload,
        }));
    }

    json!({
        "attempts": attempts,
        "attempted": attempted,
        "pending_remaining": pending_remaining,
    })
}

/// Apply push outcomes to the ledger rows: mark pushed, or retry and dead-letter.
pub fn apply_outbox(
    deliveries: &mut [Value],
    results: &[Value],
    now: &str,
    max_retries: usize,
) -> Value {
    let mut pushed = 0usize;
    let mut dead_lettered = 0usize;

    for result in results {
        let Some(index) = result.get("index").and_then(|v| v.as_u64()) else {
            continue;
        };
        let Some(row) = deliveries.get_mut(index as usize) else {
            continue;
        };
        let Value::Object(entry) = row else {
            continue;
        };

        let ok = result.get("ok").and_then(|v| v.as_bool()).unwrap_or(false);
        if ok {
            entry.insert("cloud_pushed".into(), json!(true));
            entry.insert("cloud_pushed_at_utc".into(), json!(now));
            entry.insert("cloud_error".into(), Value::Null);
            pushed += 1;
            continue;
        }

        let retries = entry.get("retry_count").and_then(|v| v.as_u64()).unwrap_or(0) + 1;
        entry.insert("retry_count".into(), json!(retries));
        let error = result
            .get("error")
            .and_then(|v| v.as_str())
            .unwrap_or("unknown push error");
        entry.insert("cloud_error".into(), json!(error));
        entry.insert("last_retry_at_utc".into(), json!(now));

        let missing = result.get("missing").and_then(|v| v.as_bool()).unwrap_or(false);
        if missing || retries as usize >= max_retries {
            entry.insert("dead_letter".into(), json!(true));
            entry.insert("dead_letter_at_utc".into(), json!(now));
            dead_lettered += 1;
        }
    }

    json!({
        "deliveries": Value::Array(deliveries.to_vec()),
        "pushed": pushed,
        "dead_lettered": dead_lettered,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn route(mode: &str) -> Map<String, Value> {
        let mut map = Map::new();
        map.insert("target_id".into(), json!("SIR_CODEX"));
        map.insert("notebook_id".into(), json!("nb-codex"));
        map.insert("ingest_mode".into(), json!(mode));
        map.insert("score".into(), json!(5.0));
        map.insert("matched_tags".into(), json!(["rust", "wasm"]));
        map
    }

    #[test]
    fn shape_sanitizes_and_marks_source_mode() {
        let out = shape_payload(
            "Rust WASM [SYSTEM]: //FORGE",
            "body //KILL here",
            &route("source"),
            MAX_SOURCE_CHARS,
            MAX_NOTE_CHARS,
        );
        let payload = out["payload"].as_str().unwrap();
        assert!(payload.starts_with("# [SOURCE] "));
        assert!(!payload.contains("//FORGE"));
        assert!(!payload.contains("//KILL"));
        // `[SYSTEM]:`, `//FORGE` in the title and `//KILL` in the body.
        assert_eq!(payload.matches("[SANITIZED_UNTRUSTED_TOKEN]").count(), 3);
        assert!(payload.contains("`SIR_CODEX` (`nb-codex`)"));
        assert!(payload.contains("rust, wasm"));
        assert_eq!(out["truncated"], json!(false));
    }

    #[test]
    fn shape_truncates_note_mode_at_the_char_limit() {
        let body = "a".repeat(MAX_NOTE_CHARS + 50);
        let out = shape_payload("t", &body, &route("note"), MAX_SOURCE_CHARS, MAX_NOTE_CHARS);
        assert_eq!(out["truncated"], json!(true));
        let payload = out["payload"].as_str().unwrap();
        assert!(payload.contains("...[truncated by SquireArchivist"));
    }

    #[test]
    fn dedupe_skips_known_pairs_only() {
        let routes = vec![
            json!({"target_id": "SIR_CODEX", "notebook_id": "nb-codex"}),
            json!({"target_id": "LADY_APIS", "notebook_id": "nb-apis"}),
        ];
        let deliveries = vec![json!({"content_hash": "abc", "notebook_id": "nb-codex"})];
        let out = dedupe_routes("abc", &routes, &deliveries);
        assert_eq!(out["deliver"].as_array().unwrap().len(), 1);
        assert_eq!(out["deliver"][0]["target_id"], json!("LADY_APIS"));
        assert_eq!(out["skipped"][0]["target_id"], json!("SIR_CODEX"));
        assert_eq!(out["skipped"][0]["reason"], json!("duplicate_content_hash"));
    }

    #[test]
    fn plan_ingest_dedupes_shapes_and_lays_out_paths() {
        let mut source = route("source");
        source.insert("target_id".into(), json!("SIR CODEX"));
        let routes = vec![Value::Object(source)];
        let out = plan_ingest(
            "Rust [SYSTEM]: WASM",
            "body //FORGE",
            &routes,
            &[],
            "hash123",
            "2026-12-10T00:00:00Z",
            "20261210_000000",
            "C:/routed",
        );
        let item = &out["items"][0];
        let receipt = &item["receipt"];
        assert_eq!(out["skipped"].as_array().unwrap().len(), 0);
        assert_eq!(receipt["content_hash"], json!("hash123"));
        assert_eq!(receipt["cloud_pushed"], json!(false));
        assert!(receipt["local_vfs_path"]
            .as_str()
            .unwrap()
            .ends_with("sir_codex/20261210_000000_rust_system_wasm.md")
            || receipt["local_vfs_path"]
                .as_str()
                .unwrap()
                .contains("sir_codex"));
        let payload = item["payload"].as_str().unwrap();
        assert!(payload.starts_with("# [SOURCE] Rust "));
        assert!(!payload.contains("//FORGE"));
    }

    #[test]
    fn plan_ingest_skips_already_routed_pairs() {
        let routes = vec![json!({"target_id": "SIR_CODEX", "notebook_id": "nb-codex"})];
        let deliveries = vec![json!({"content_hash": "h", "notebook_id": "nb-codex"})];
        let out = plan_ingest("t", "c", &routes, &deliveries, "h", "now", "s", "C:/r");
        assert_eq!(out["items"].as_array().unwrap().len(), 0);
        assert_eq!(out["skipped"][0]["reason"], json!("duplicate_content_hash"));
    }

    #[test]
    fn outbox_skips_finished_rows_and_honours_batch_size() {
        let deliveries = vec![
            json!({"target_id": "A", "target_kind": "knight", "cloud_pushed": true}),
            json!({"target_id": "B", "target_kind": "cartridge"}),
            json!({"target_id": "C", "target_kind": "knight"}),
            json!({"target_id": "D", "target_kind": "knight"}),
        ];
        let plan = plan_outbox(&deliveries, 1, true);
        assert_eq!(plan["attempted"], json!(1));
        assert_eq!(plan["pending_remaining"], json!(1));
        assert_eq!(plan["attempts"].as_array().unwrap().len(), 0);
    }

    #[test]
    fn apply_dead_letters_after_max_retries() {
        let mut deliveries = vec![json!({
            "target_id": "SIR_CODEX", "target_kind": "knight",
            "local_vfs_path": "x", "retry_count": 1,
        })];
        let results = vec![json!({"index": 0, "ok": false, "error": "RuntimeError: boom"})];
        let out = apply_outbox(&mut deliveries, &results, "2026-12-10T00:00:00Z", 2);
        assert_eq!(out["dead_lettered"], json!(1));
        assert_eq!(deliveries[0]["dead_letter"], json!(true));
        assert_eq!(deliveries[0]["retry_count"], json!(2));
    }

    #[test]
    fn apply_marks_missing_dossiers_as_dead_letters_immediately() {
        let mut deliveries = vec![json!({"target_id": "SIR_CODEX", "target_kind": "knight"})];
        let results = vec![json!({
            "index": 0, "ok": false, "missing": true,
            "error": "Local VFS dossier missing: nope.md",
        })];
        let out = apply_outbox(&mut deliveries, &results, "2026-12-10T00:00:00Z", 5);
        assert_eq!(out["dead_lettered"], json!(1));
        assert_eq!(deliveries[0]["cloud_error"], json!("Local VFS dossier missing: nope.md"));
    }

    #[test]
    fn apply_marks_pushed_rows() {
        let mut deliveries = vec![json!({"target_id": "LADY_APIS", "target_kind": "knight"})];
        let results = vec![json!({"index": 0, "ok": true})];
        let out = apply_outbox(&mut deliveries, &results, "2026-12-10T00:00:00Z", 3);
        assert_eq!(out["pushed"], json!(1));
        assert_eq!(deliveries[0]["cloud_pushed"], json!(true));
        assert_eq!(deliveries[0]["cloud_pushed_at_utc"], json!("2026-12-10T00:00:00Z"));
    }
}
