//! Native reconciliation core for the Cybertronia reforge reconciler.
//!
//! Rust port of the decision half of `control_plane/infra/cybertronia_reforge_sync.py`:
//! the 5-Gate Merlin Crucible verification, the provenance bundle digest, the
//! local-vs-hub delta diff and the offline outbox parse. Python keeps the Tailscale
//! HTTP probes, the offline bootstrap module calls, receipt writes and the CLI.
//!
//! Parity notes against the Python original:
//! - The bundle digest is SHA-256 over the compact, sorted `{path: sha256}` map,
//!   matching `json.dumps(..., sort_keys=True, separators=(",", ":"))`.
//! - Gate error strings and their order match `merlin_crucible_gate` exactly.
//! - Path safety mirrors `norm.startswith("/") or ".." in Path(norm).parts or ":" in norm`.

use std::collections::BTreeMap;

use serde_json::{json, Map, Value};
use sha2::{Digest, Sha256};

/// 64 MB Context Burst Law (Global Law 3 scarcity bound).
pub const MAX_DELTA_BURST_BYTES: i64 = 64 * 1024 * 1024;

/// Reproduce Python's `str(value)` for the places gate errors interpolate a value.
fn py_str(value: Option<&Value>) -> String {
    match value {
        None | Some(Value::Null) => "None".to_string(),
        Some(Value::String(text)) => text.clone(),
        Some(Value::Bool(flag)) => {
            if *flag {
                "True".to_string()
            } else {
                "False".to_string()
            }
        }
        Some(other) => other.to_string(),
    }
}

fn as_int(value: Option<&Value>) -> i64 {
    match value {
        Some(Value::Number(number)) => number
            .as_i64()
            .or_else(|| number.as_f64().map(|f| f as i64))
            .unwrap_or(0),
        Some(Value::String(text)) => text.trim().parse().unwrap_or(0),
        _ => 0,
    }
}

fn sha256_hex(bytes: &[u8]) -> String {
    format!("{:x}", Sha256::digest(bytes))
}

/// Provenance digest over the sorted `{path: sha256}` map.
pub fn bundle_digest(files: &Map<String, Value>) -> String {
    let digest_map: BTreeMap<&str, &str> = files
        .iter()
        .map(|(rel, meta)| {
            let sha = meta.get("sha256").and_then(Value::as_str).unwrap_or("");
            (rel.as_str(), sha)
        })
        .collect();
    let canonical = serde_json::to_string(&digest_map).unwrap_or_default();
    sha256_hex(canonical.as_bytes())
}

/// 5-Gate Merlin Crucible verification of an incoming Hub manifest.
///
/// `secret_paths` carries the paths the Python air-gap regex already flagged, so the
/// secret-name law stays defined in one place (`scripts/stage_offline_bootstrap.py`).
pub fn crucible_gate(manifest: &Value, secret_paths: &[String]) -> Value {
    let mut errors: Vec<String> = Vec::new();

    // Gate 1: schema adherence
    for field in ["schema_version", "hub_node_id", "files", "bundle_sha256"] {
        if manifest.get(field).is_none() {
            errors.push(format!("Gate 1 schema: missing '{field}'"));
        }
    }
    let Some(files) = manifest.get("files").and_then(Value::as_object) else {
        errors.push("Gate 1 schema: 'files' must be an object".to_string());
        return json!({"ok": false, "errors": errors});
    };

    // Gate 2: 64 MB burst / 4 GB node scarcity bound
    let total_bytes: i64 = files
        .values()
        .filter(|meta| meta.is_object())
        .map(|meta| as_int(meta.get("bytes")))
        .sum();
    if total_bytes > MAX_DELTA_BURST_BYTES {
        errors.push(format!(
            "Gate 2 scarcity: bundle {total_bytes}B exceeds 64MB burst cap"
        ));
    }

    // Gates 3 & 4: path safety (Iron Gate) + air-gap secret confinement (SIR_GHOST)
    if manifest.get("secret_values_serialized") != Some(&Value::Bool(false)) {
        errors.push("Gate 4 air-gap: secret_values_serialized must be false".to_string());
    }
    for rel in files.keys() {
        let norm = rel.replace('\\', "/");
        let unsafe_path =
            norm.starts_with('/') || norm.split('/').any(|part| part == "..") || norm.contains(':');
        if unsafe_path {
            errors.push(format!("Gate 3 iron-gate: unsafe relative path '{rel}'"));
        }
        if secret_paths.iter().any(|flagged| flagged == &norm) {
            errors.push(format!(
                "Gate 4 air-gap: forbidden secret-like path '{rel}'"
            ));
        }
    }

    // Gate 5: provenance SHA-256 continuity
    let computed = bundle_digest(files);
    let claimed = manifest.get("bundle_sha256");
    if claimed.and_then(Value::as_str) != Some(computed.as_str()) {
        errors.push(format!(
            "Gate 5 provenance: bundle_sha256 mismatch (manifest={} computed={computed})",
            py_str(claimed)
        ));
    }

    json!({"ok": errors.is_empty(), "errors": errors})
}

/// Paths whose hub digest differs from the local generation, sorted.
pub fn delta_paths(local: &Map<String, Value>, remote: &Map<String, Value>) -> Vec<String> {
    let mut paths: Vec<String> = remote
        .iter()
        .filter(|(rel, meta)| {
            let local_sha = local
                .get(*rel)
                .and_then(Value::as_object)
                .and_then(|entry| entry.get("sha256"));
            let remote_sha = meta.as_object().and_then(|entry| entry.get("sha256"));
            py_str(local_sha) != py_str(remote_sha)
        })
        .map(|(rel, _)| rel.clone())
        .collect();
    paths.sort();
    paths
}

/// Parse queued offline outbox lines, dropping anything that is not JSON.
pub fn outbox_plan(lines: &[String]) -> Vec<Value> {
    lines
        .iter()
        .enumerate()
        .filter_map(|(index, raw)| {
            serde_json::from_str::<Value>(raw)
                .ok()
                .map(|event| json!({"index": index, "raw": raw, "event": event}))
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn manifest_with(files: Value) -> Value {
        let digest = bundle_digest(files.as_object().unwrap());
        json!({
            "schema_version": "1.0.0",
            "hub_node_id": "vps_hub_kvm563",
            "secret_values_serialized": false,
            "files": files,
            "bundle_sha256": digest,
        })
    }

    #[test]
    fn digest_matches_pythons_sorted_compact_json() {
        let mut files = Map::new();
        files.insert("b".into(), json!({"sha256": "2", "bytes": 2}));
        files.insert("a".into(), json!({"sha256": "1", "bytes": 1}));
        // sha256('{"a":"1","b":"2"}')
        assert_eq!(
            bundle_digest(&files),
            "21f76dfbfe6dfe21f762080ef484112cf2952974cef30741fd1931e1c6d92112"
        );
        assert_eq!(bundle_digest(&Map::new()).len(), 64);
    }

    #[test]
    fn digest_is_order_independent() {
        let mut first = Map::new();
        first.insert("a".into(), json!({"sha256": "1"}));
        first.insert("b".into(), json!({"sha256": "2"}));
        let mut second = Map::new();
        second.insert("b".into(), json!({"sha256": "2"}));
        second.insert("a".into(), json!({"sha256": "1"}));
        assert_eq!(bundle_digest(&first), bundle_digest(&second));
    }

    #[test]
    fn clean_manifest_passes_all_five_gates() {
        let manifest = manifest_with(
            json!({"03_VAULT/runtime_state/topo.json": {"sha256": "aa", "bytes": 12}}),
        );
        let gate = crucible_gate(&manifest, &[]);
        assert_eq!(gate["ok"], true);
        assert_eq!(gate["errors"], json!([]));
    }

    #[test]
    fn missing_schema_fields_are_reported() {
        let gate = crucible_gate(&json!({"files": {}}), &[]);
        assert_eq!(gate["ok"], false);
        let errors = gate["errors"].as_array().unwrap();
        assert!(errors
            .iter()
            .any(|e| e == "Gate 1 schema: missing 'schema_version'"));
        assert!(errors
            .iter()
            .any(|e| e == "Gate 1 schema: missing 'bundle_sha256'"));
        assert!(errors.iter().any(|e| e
            .as_str()
            .unwrap()
            .starts_with("Gate 5 provenance: bundle_sha256 mismatch (manifest=None")));
    }

    #[test]
    fn non_object_files_fails_gate_one() {
        let gate = crucible_gate(&json!({"files": []}), &[]);
        assert_eq!(gate["ok"], false);
        assert_eq!(
            gate["errors"],
            json!([
                "Gate 1 schema: missing 'schema_version'",
                "Gate 1 schema: missing 'hub_node_id'",
                "Gate 1 schema: missing 'bundle_sha256'",
                "Gate 1 schema: 'files' must be an object",
            ])
        );
    }

    #[test]
    fn unsafe_paths_trip_the_iron_gate() {
        let manifest = json!({
            "schema_version": "1.0.0",
            "hub_node_id": "hub",
            "secret_values_serialized": false,
            "files": {"../escape.txt": {"sha256": "0", "bytes": 1}},
            "bundle_sha256": "nope",
        });
        let gate = crucible_gate(&manifest, &[]);
        assert!(gate["errors"]
            .as_array()
            .unwrap()
            .iter()
            .any(|e| e.as_str().unwrap().contains("Gate 3 iron-gate")));
        assert!(gate["errors"]
            .as_array()
            .unwrap()
            .iter()
            .any(|e| e.as_str().unwrap().contains("Gate 5 provenance")));

        let absolute = json!({"files": {"/etc/passwd": {"sha256": "0"}}});
        assert!(crucible_gate(&absolute, &["/etc/passwd".to_string()])
            .to_string()
            .contains("Gate 3"));
    }

    #[test]
    fn serialized_secrets_and_secret_paths_are_refused() {
        let manifest = json!({
            "schema_version": "1.0.0",
            "hub_node_id": "hub",
            "secret_values_serialized": true,
            "files": {},
            "bundle_sha256": bundle_digest(&Map::new()),
        });
        let gate = crucible_gate(&manifest, &[]);
        assert!(gate
            .to_string()
            .contains("secret_values_serialized must be false"));

        let mut files = Map::new();
        files.insert(
            "03_VAULT/runtime_state/api_token.json".into(),
            json!({"sha256": "0"}),
        );
        let manifest = manifest_with(Value::Object(files));
        let gate = crucible_gate(
            &manifest,
            &["03_VAULT/runtime_state/api_token.json".to_string()],
        );
        assert_eq!(gate["ok"], false);
        assert!(gate.to_string().contains("forbidden secret-like path"));
    }

    #[test]
    fn oversized_bundles_trip_the_scarcity_bound() {
        let manifest =
            manifest_with(json!({"big.bin": {"sha256": "0", "bytes": MAX_DELTA_BURST_BYTES + 1}}));
        let gate = crucible_gate(&manifest, &[]);
        assert!(gate.to_string().contains("exceeds 64MB burst cap"));
        assert!(gate.to_string().contains("Gate 2 scarcity"));
    }

    #[test]
    fn delta_diff_lists_changed_and_missing_paths() {
        let local = json!({
            "same": {"sha256": "aa"},
            "changed": {"sha256": "bb"},
        });
        let remote = json!({
            "same": {"sha256": "aa"},
            "changed": {"sha256": "cc"},
            "added": {"sha256": "dd"},
        });
        assert_eq!(
            delta_paths(local.as_object().unwrap(), remote.as_object().unwrap()),
            vec!["added", "changed"]
        );
        assert!(delta_paths(&Map::new(), &Map::new()).is_empty());
    }

    #[test]
    fn outbox_plan_keeps_valid_events_and_drops_garbage() {
        let lines = vec![
            "{\"seq\": 1}".to_string(),
            "not json".to_string(),
            "{\"seq\": 2}".to_string(),
        ];
        let plan = outbox_plan(&lines);
        assert_eq!(plan.len(), 2);
        assert_eq!(plan[0]["index"], 0);
        assert_eq!(plan[0]["raw"], "{\"seq\": 1}");
        assert_eq!(plan[1]["event"]["seq"], 2);
        assert_eq!(plan[1]["index"], 2);
    }
}
