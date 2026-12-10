//! Native decision core for the Lukas Ω Cybertronia node boot diagnostic.
//!
//! Rust port of the decision half of `control_plane/infra/lukas_node_diagnostic.py`:
//! Pantheon registry parsing, knight tissue resolution, post evaluation, the
//! architecture SHA-256, the boot-over-boot diff and the one-line summary.
//! Python keeps the filesystem scan, the socket probes, artifact rotation and the CLI.
//!
//! Parity notes against the Python original:
//! - The Pantheon row regex is reproduced by hand: `**KNIGHT**` in `[A-Z0-9_Ω]+`,
//!   then three non-empty `|`-separated columns, with `domain` first and `bounds` third.
//! - Directory file deltas stay stable-sorted by descending absolute delta, like
//!   Python's `sorted(key=..., reverse=True)`.
//! - The architecture digest is SHA-256 over `"{dir}|{files}|{subdirs}\n"` for
//!   sorted directory keys, truncated to 16 hex characters.

use serde_json::{json, Map, Value};
use sha2::{Digest, Sha256};

pub const SCHEMA: &str = "camelot.lukas_node_diagnostic.v1";

fn as_int(value: Option<&Value>) -> i64 {
    match value {
        Some(Value::Number(number)) => number
            .as_i64()
            .or_else(|| number.as_f64().map(|f| f as i64))
            .unwrap_or(0),
        Some(Value::String(text)) => text.trim().parse().unwrap_or(0),
        Some(Value::Bool(flag)) => i64::from(*flag),
        _ => 0,
    }
}

fn as_str_at<'a>(value: &'a Value, key: &str) -> &'a str {
    value.get(key).and_then(Value::as_str).unwrap_or("")
}

fn is_knight_token(ch: char) -> bool {
    ch.is_ascii_uppercase() || ch.is_ascii_digit() || ch == '_' || ch == 'Ω'
}

/// Extract the first `vfs://worldtree/knights/<slug>/` coordinate from a bounds cell.
fn extract_vfs(bounds: &str) -> String {
    const NEEDLE: &str = "vfs://worldtree/knights/";
    let mut from = 0usize;
    while let Some(offset) = bounds[from..].find(NEEDLE) {
        let start = from + offset;
        let tail = &bounds[start + NEEDLE.len()..];
        let slug_len = tail
            .chars()
            .take_while(|ch| ch.is_ascii_lowercase() || ch.is_ascii_digit() || *ch == '_')
            .count();
        if slug_len > 0 && tail.as_bytes().get(slug_len) == Some(&b'/') {
            return format!("{NEEDLE}{}/", &tail[..slug_len]);
        }
        from = start + NEEDLE.len();
    }
    String::new()
}

/// Mirror `knight.lower().replace("_ω", "_omega")` for a knight without a VFS bound.
fn default_slug(knight: &str) -> String {
    knight.to_lowercase().replace("_ω", "_omega")
}

/// Parse canonical Knight posts out of the `.agent/AGENTS.md` Pantheon table.
pub fn parse_pantheon(text: &str) -> Vec<Value> {
    let mut knights: Vec<Value> = Vec::new();
    for raw_line in text.lines() {
        let line = raw_line.trim();
        let Some(rest) = line.strip_prefix('|') else {
            continue;
        };
        let Some(rest) = rest.trim_start().strip_prefix("**") else {
            continue;
        };
        let Some(close) = rest.find("**") else {
            continue;
        };
        let knight = &rest[..close];
        if knight.is_empty() || !knight.chars().all(is_knight_token) {
            continue;
        }
        let Some(tail) = rest[close + 2..].trim_start().strip_prefix('|') else {
            continue;
        };
        let cols: Vec<&str> = tail.split('|').collect();
        if cols.len() < 4 || cols[..3].iter().any(|col| col.is_empty()) {
            continue;
        }
        let domain = cols[0].trim();
        let bounds = cols[2].trim();
        let vfs_coord = extract_vfs(bounds);
        let slug = if vfs_coord.is_empty() {
            default_slug(knight)
        } else {
            vfs_coord
                .trim_end_matches('/')
                .rsplit('/')
                .next()
                .unwrap_or("")
                .to_string()
        };
        knights.push(json!({
            "knight_id": knight.trim(),
            "slug": slug,
            "domain": domain,
            "vfs_coordinate": vfs_coord,
        }));
    }

    if knights.is_empty() {
        return vec![
            json!({
                "knight_id": "LUKAS_Ω",
                "slug": "lukas_omega",
                "domain": "L2 Kinetic Actuator & Host Daemon Governor",
                "vfs_coordinate": "vfs://worldtree/knights/lukas_omega/",
            }),
            json!({
                "knight_id": "SIR_HELIOS",
                "slug": "sir_helios",
                "domain": "Sovereign Spire Sentinel",
                "vfs_coordinate": "vfs://worldtree/knights/sir_helios/",
            }),
        ];
    }
    knights
}

/// Candidate living-tissue filenames for a knight, in Python's probe order.
pub fn tissue_candidates(slug: &str, knight_id: &str) -> Vec<String> {
    let norm_id = knight_id
        .to_lowercase()
        .replace("_ω", "_omega")
        .replace('ω', "omega");
    let base = slug.strip_suffix("_omega").unwrap_or(slug);
    vec![
        format!("{slug}_tissue.json"),
        format!("{norm_id}_tissue.json"),
        format!("{base}_tissue.json"),
        format!("sir_{base}_tissue.json"),
        format!("lady_{base}_tissue.json"),
    ]
}

/// Resolve each knight's tissue file against the living tissues present on disk.
pub fn resolve_tissues(knights: &[Value], available: &[String]) -> Map<String, Value> {
    let present: std::collections::BTreeSet<&str> = available.iter().map(String::as_str).collect();
    let mut out = Map::new();
    for knight in knights {
        let kid = as_str_at(knight, "knight_id");
        let slug = as_str_at(knight, "slug");
        let found = tissue_candidates(slug, kid)
            .into_iter()
            .find(|name| present.contains(name.as_str()));
        out.insert(kid.to_string(), json!(found));
    }
    out
}

/// Evaluate every knight's post: POSTED when tissue, live port, or sovereign human.
pub fn evaluate_posts(
    knights: &[Value],
    tissues: &Map<String, Value>,
    ports: &Map<String, Value>,
    tissue_files: usize,
    cartridges: usize,
) -> Value {
    let mut posts: Vec<Value> = Vec::new();
    let mut posted_count = 0usize;
    let mut missing_knights: Vec<Value> = Vec::new();

    for knight in knights {
        let kid = as_str_at(knight, "knight_id");
        let tissue = tissues.get(kid).and_then(Value::as_str);
        let live_port = ports.get(kid).and_then(Value::as_bool).unwrap_or(false);
        let is_sovereign_human = kid == "ARTHUR_OMEGA";
        let status = if tissue.is_some() || live_port || is_sovereign_human {
            posted_count += 1;
            "POSTED"
        } else {
            missing_knights.push(json!(kid));
            "MISSING_TISSUE"
        };
        posts.push(json!({
            "knight_id": kid,
            "slug": as_str_at(knight, "slug"),
            "vfs_coordinate": as_str_at(knight, "vfs_coordinate"),
            "status": status,
            "tissue_present": tissue.is_some(),
            "tissue_file": tissue,
            "live_port": live_port,
        }));
    }

    let ports_live: Vec<Value> = ports
        .iter()
        .filter(|(_, up)| up.as_bool().unwrap_or(false))
        .map(|(name, _)| json!(name))
        .collect();
    let ports_down: Vec<Value> = ports
        .iter()
        .filter(|(_, up)| !up.as_bool().unwrap_or(false))
        .map(|(name, _)| json!(name))
        .collect();

    json!({
        "pantheon_total": knights.len(),
        "posted_count": posted_count,
        "missing_count": missing_knights.len(),
        "missing_knights": missing_knights,
        "living_tissue_files_total": tissue_files,
        "active_cartridges_count": cartridges,
        "ports_live": ports_live,
        "ports_down": ports_down,
        "ports": ports,
        "posts": posts,
    })
}

/// Truncated SHA-256 over the sorted directory map.
pub fn architecture_digest(directories: &Map<String, Value>) -> String {
    let mut hasher = Sha256::new();
    let mut keys: Vec<&String> = directories.keys().collect();
    keys.sort();
    for key in keys {
        let meta = &directories[key];
        let line = format!(
            "{}|{}|{}\n",
            key,
            as_int(meta.get("files")),
            as_int(meta.get("subdirs"))
        );
        hasher.update(line.as_bytes());
    }
    let hex = format!("{:x}", hasher.finalize());
    hex.chars().take(16).collect()
}

fn post_status_map(knights: &Value) -> Map<String, Value> {
    let mut map = Map::new();
    if let Some(posts) = knights.get("posts").and_then(Value::as_array) {
        for post in posts {
            if let Some(kid) = post.get("knight_id").and_then(Value::as_str) {
                map.insert(
                    kid.to_string(),
                    post.get("status").cloned().unwrap_or(Value::Null),
                );
            }
        }
    }
    map
}

fn bool_map(source: Option<&Value>) -> Map<String, Value> {
    source
        .and_then(Value::as_object)
        .cloned()
        .unwrap_or_default()
}

fn capped(values: &[Value], limit: usize) -> Vec<Value> {
    values.iter().take(limit).cloned().collect()
}

/// Compare the current Cybertronia boot snapshot against the previous boot.
pub fn compare(previous: Option<&Value>, arch: &Value, knights: &Value) -> Value {
    let baseline = !previous
        .and_then(|prev| prev.get("architecture"))
        .map(Value::is_object)
        .unwrap_or(false);

    if baseline {
        return json!({
            "baseline": true,
            "verdict": "BASELINE_ESTABLISHED",
            "architecture_changed": false,
            "prev_sha256": Value::Null,
            "curr_sha256": arch.get("architecture_sha256").cloned().unwrap_or(Value::Null),
            "added_directories": [],
            "removed_directories": [],
            "directory_file_deltas": [],
            "total_dirs_delta": 0,
            "total_files_delta": 0,
            "knight_post_changes": {
                "newly_posted": [],
                "newly_missing": [],
                "ports_up": [],
                "ports_down": [],
            },
        });
    }

    let previous = previous.expect("baseline already rejected a missing report");
    let prev_arch = previous
        .get("architecture")
        .cloned()
        .unwrap_or_else(|| json!({}));
    let prev_dirs = bool_map(prev_arch.get("directories"));
    let curr_dirs = bool_map(arch.get("directories"));

    let mut added_dirs: Vec<Value> = curr_dirs
        .keys()
        .filter(|key| !prev_dirs.contains_key(*key))
        .map(|key| json!(key))
        .collect();
    let mut removed_dirs: Vec<Value> = prev_dirs
        .keys()
        .filter(|key| !curr_dirs.contains_key(*key))
        .map(|key| json!(key))
        .collect();
    added_dirs.sort_by(|a, b| a.as_str().cmp(&b.as_str()));
    removed_dirs.sort_by(|a, b| a.as_str().cmp(&b.as_str()));

    let mut file_deltas: Vec<(String, i64, i64)> = Vec::new();
    for (rel, prev_meta) in prev_dirs.iter() {
        let Some(curr_meta) = curr_dirs.get(rel) else {
            continue;
        };
        let prev_files = as_int(prev_meta.get("files"));
        let curr_files = as_int(curr_meta.get("files"));
        if prev_files != curr_files {
            file_deltas.push((rel.clone(), prev_files, curr_files));
        }
    }
    file_deltas.sort_by(|a, b| {
        let delta_a = (a.2 - a.1).abs();
        let delta_b = (b.2 - b.1).abs();
        delta_b.cmp(&delta_a)
    });
    let delta_rows: Vec<Value> = file_deltas
        .iter()
        .take(25)
        .map(|(dir, prev_files, curr_files)| {
            json!({
                "dir": dir,
                "prev_files": prev_files,
                "curr_files": curr_files,
                "delta": curr_files - prev_files,
            })
        })
        .collect();

    let prev_posts = post_status_map(
        &(previous
            .get("knights")
            .cloned()
            .unwrap_or_else(|| json!({}))),
    );
    let curr_posts = post_status_map(knights);
    let prev_status = |kid: &str| prev_posts.get(kid).cloned().unwrap_or(Value::Null);

    let mut newly_posted: Vec<Value> = Vec::new();
    let mut newly_missing: Vec<Value> = Vec::new();
    for (kid, status) in curr_posts.iter() {
        let is_posted = status.as_str() == Some("POSTED");
        let was_posted = prev_status(kid).as_str() == Some("POSTED");
        if is_posted && !was_posted {
            newly_posted.push(json!(kid));
        } else if !is_posted && was_posted {
            newly_missing.push(json!(kid));
        }
    }

    let prev_ports = bool_map(previous.get("knights").and_then(|k| k.get("ports")));
    let curr_ports = bool_map(knights.get("ports"));
    let mut ports_up: Vec<Value> = Vec::new();
    let mut ports_down: Vec<Value> = Vec::new();
    for (name, up) in curr_ports.iter() {
        let is_up = up.as_bool().unwrap_or(false);
        let was_up = prev_ports
            .get(name)
            .and_then(Value::as_bool)
            .unwrap_or(false);
        if is_up && !was_up {
            ports_up.push(json!(name));
        } else if !is_up && was_up {
            ports_down.push(json!(name));
        }
    }

    let arch_changed = prev_arch.get("architecture_sha256") != arch.get("architecture_sha256");
    let verdict = if !newly_missing.is_empty() || !ports_down.is_empty() {
        "DEGRADED_POSTS"
    } else if arch_changed
        || !added_dirs.is_empty()
        || !removed_dirs.is_empty()
        || !file_deltas.is_empty()
    {
        "DRIFT_DETECTED"
    } else {
        "STABLE"
    };

    let prev_totals = prev_arch
        .get("totals")
        .cloned()
        .unwrap_or_else(|| json!({}));
    let curr_totals = arch.get("totals").cloned().unwrap_or_else(|| json!({}));

    json!({
        "baseline": false,
        "verdict": verdict,
        "architecture_changed": arch_changed,
        "prev_sha256": prev_arch.get("architecture_sha256").cloned().unwrap_or(Value::Null),
        "curr_sha256": arch.get("architecture_sha256").cloned().unwrap_or(Value::Null),
        "added_directories": capped(&added_dirs, 50),
        "removed_directories": capped(&removed_dirs, 50),
        "directory_file_deltas": delta_rows,
        "total_dirs_delta": as_int(curr_totals.get("directories")) - as_int(prev_totals.get("directories")),
        "total_files_delta": as_int(curr_totals.get("files")) - as_int(prev_totals.get("files")),
        "knight_post_changes": {
            "newly_posted": newly_posted,
            "newly_missing": newly_missing,
            "ports_up": ports_up,
            "ports_down": ports_down,
        },
    })
}

/// Render the single-line boot summary exactly as the Python phase handler did.
pub fn format_summary(knights: &Value, arch: &Value, comparison: &Value) -> String {
    let verdict = as_str_at(comparison, "verdict");
    let sha = as_str_at(arch, "architecture_sha256");
    let totals = arch.get("totals").cloned().unwrap_or_else(|| json!({}));
    let posted = as_int(knights.get("posted_count"));
    let total_knights = as_int(knights.get("pantheon_total"));
    let tissues = as_int(knights.get("living_tissue_files_total"));
    let ports = knights.get("ports").and_then(Value::as_object);
    let live_ports = knights
        .get("ports_live")
        .and_then(Value::as_array)
        .map(Vec::len)
        .unwrap_or(0);
    let total_ports = ports.map(Map::len).unwrap_or(0);

    let mut delta_str = String::new();
    if comparison.get("baseline").and_then(Value::as_bool) != Some(true) {
        let dirs_delta = as_int(comparison.get("total_dirs_delta"));
        let files_delta = as_int(comparison.get("total_files_delta"));
        let added = comparison
            .get("added_directories")
            .and_then(Value::as_array)
            .map(Vec::len)
            .unwrap_or(0);
        let removed = comparison
            .get("removed_directories")
            .and_then(Value::as_array)
            .map(Vec::len)
            .unwrap_or(0);
        delta_str = format!(" | Δdirs={dirs_delta:+} Δfiles={files_delta:+} (+{added}/-{removed})");
    }

    format!(
        "LUKAS_Ω [cybertronia] {verdict} — knights={posted}/{total_knights} posted (tissues={tissues}, \
         ports={live_ports}/{total_ports}) | arch={} dirs/{} files sha={sha}{delta_str}",
        as_int(totals.get("directories")),
        as_int(totals.get("files")),
    )
}

/// Resolve the interfacing agentic caller from an explicit name, then the env ladder.
pub fn detect_caller(explicit: Option<&str>, env: Option<&Map<String, Value>>) -> String {
    if let Some(caller) = explicit.filter(|value| !value.is_empty()) {
        return caller.to_string();
    }
    let get = |key: &str| {
        env.and_then(|map| map.get(key))
            .and_then(Value::as_str)
            .unwrap_or("")
    };
    for key in ["CAMELOT_CALLER_AGENT", "CAMELOT_ACTIVE_KNIGHT"] {
        let value = get(key).trim();
        if !value.is_empty() {
            return value.to_string();
        }
    }
    for (key, label) in [
        ("CLAUDECODE", "SIR_BORIS (Claude Code)"),
        ("CODEX_HOME", "SIR_CODEX (Codex CLI)"),
        ("CODEX_SANDBOX", "SIR_CODEX (Codex CLI)"),
        ("ANTIGRAVITY_CLI", "SIR_HELIOS (Antigravity CLI)"),
        ("AGY_SESSION", "SIR_HELIOS (Antigravity CLI)"),
    ] {
        if !get(key).is_empty() {
            return label.to_string();
        }
    }
    "SIR_HELIOS / Universal Agentic Caller".to_string()
}

/// Assemble the full diagnostic report from the probed knights and architecture.
pub fn build_report(input: &Value) -> Value {
    let home = as_str_at(input, "home");
    let caller = detect_caller(
        input.get("caller").and_then(Value::as_str),
        input.get("env").and_then(Value::as_object),
    );
    json!({
        "schema": SCHEMA,
        "captured_utc": as_str_at(input, "now"),
        "node": {
            "id": "cybertronia",
            "hostname": as_str_at(input, "hostname"),
            "root": home,
            "lead_knight": "LUKAS_Ω",
            "lead_role": "L2 Kinetic Actuator & Host Daemon Governor (Cybertronia Node Lead)",
            "lead_vfs": "vfs://worldtree/knights/lukas_omega/",
        },
        "sovereign_interface": {
            "sovereign_authority": "ARTHUR_OMEGA (Vizion)",
            "node_lead_knight": "LUKAS_Ω",
            "interfacing_agent": caller,
            "status": "HANDSHAKE_ACTIVE",
        },
        "knights": input.get("knights").cloned().unwrap_or_else(|| json!({})),
        "architecture": input.get("architecture").cloned().unwrap_or_else(|| json!({})),
        "comparison": input.get("comparison").cloned().unwrap_or_else(|| json!({})),
        "artifact_paths": {
            "latest": as_str_at(input, "latest"),
            "previous": as_str_at(input, "previous_path"),
        },
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    const PANTHON: &str = "\
| Knight ID | Domain | Engine | Bounds |
| :--- | :--- | :--- | :--- |
| **LUKAS_Ω** | Node Lead | Go | vfs://worldtree/knights/lukas_omega/ |
| **SIR_HELIOS** | Spire Sentinel | FastMCP | vfs://worldtree/knights/sir_helios/ |
| **ARTHUR_OMEGA** | Sovereign | Human | vfs://worldtree/knights/arthur_omega/ |
";

    #[test]
    fn parses_pantheon_rows_and_slugs() {
        let knights = parse_pantheon(PANTHON);
        assert_eq!(knights.len(), 3);
        assert_eq!(knights[0]["knight_id"], "LUKAS_Ω");
        assert_eq!(knights[0]["slug"], "lukas_omega");
        assert_eq!(knights[0]["domain"], "Node Lead");
        assert_eq!(
            knights[1]["vfs_coordinate"],
            "vfs://worldtree/knights/sir_helios/"
        );
        // Header row has no **bold** knight, so the registry falls back to defaults.
        assert_eq!(parse_pantheon("| Knight ID | Domain |").len(), 2);
    }

    #[test]
    fn pantheon_falls_back_to_the_default_posts() {
        let knights = parse_pantheon("");
        assert_eq!(knights.len(), 2);
        assert_eq!(knights[0]["knight_id"], "LUKAS_Ω");
        assert_eq!(knights[1]["slug"], "sir_helios");
    }

    #[test]
    fn slug_falls_back_when_bounds_lack_a_vfs_coordinate() {
        let row = "| **SIR_BORIS** | Forge | Rust | local fs |";
        let knights = parse_pantheon(row);
        assert_eq!(knights[0]["slug"], "sir_boris");
        assert_eq!(knights[0]["vfs_coordinate"], "");
    }

    #[test]
    fn tissue_candidates_follow_pythons_probe_order() {
        assert_eq!(
            tissue_candidates("lukas_omega", "LUKAS_Ω"),
            vec![
                "lukas_omega_tissue.json",
                "lukas_omega_tissue.json",
                "lukas_tissue.json",
                "sir_lukas_tissue.json",
                "lady_lukas_tissue.json",
            ]
        );
        assert_eq!(
            tissue_candidates("sir_helios", "SIR_HELIOS"),
            vec![
                "sir_helios_tissue.json",
                "sir_helios_tissue.json",
                "sir_helios_tissue.json",
                "sir_sir_helios_tissue.json",
                "lady_sir_helios_tissue.json",
            ]
        );
    }

    #[test]
    fn resolves_the_first_present_candidate() {
        let knights = parse_pantheon(PANTHON);
        let available = vec!["arthur_omega_tissue.json".to_string()];
        let tissues = resolve_tissues(&knights, &available);
        assert_eq!(tissues["ARTHUR_OMEGA"], "arthur_omega_tissue.json");
        assert!(tissues["SIR_HELIOS"].is_null());
    }

    #[test]
    fn posts_count_tissue_port_and_sovereign_human() {
        let knights = parse_pantheon(PANTHON);
        let mut tissues = Map::new();
        tissues.insert("LUKAS_Ω".into(), json!("lukas_omega_tissue.json"));
        tissues.insert("SIR_HELIOS".into(), json!(Value::Null));
        tissues.insert("ARTHUR_OMEGA".into(), json!(Value::Null));
        let ports = Map::new();
        let report = evaluate_posts(&knights, &tissues, &ports, 1, 0);
        assert_eq!(report["posted_count"], 2);
        assert_eq!(report["living_tissue_files_total"], 1);
        assert_eq!(report["ports_down"], json!([]));
        assert_eq!(report["missing_count"], 1);
        assert_eq!(report["missing_knights"], json!(["SIR_HELIOS"]));
        assert_eq!(report["posts"][0]["status"], "POSTED");
        assert_eq!(report["posts"][2]["status"], "POSTED");
    }

    #[test]
    fn architecture_digest_is_stable_and_order_independent() {
        let mut first = Map::new();
        first.insert("a".into(), json!({"files": 2, "subdirs": 1, "bytes": 9}));
        first.insert("b".into(), json!({"files": 0, "subdirs": 0, "bytes": 0}));
        let mut reversed = Map::new();
        reversed.insert("b".into(), json!({"files": 0, "subdirs": 0, "bytes": 0}));
        reversed.insert("a".into(), json!({"files": 2, "subdirs": 1, "bytes": 999}));
        assert_eq!(architecture_digest(&first), architecture_digest(&reversed));
        assert_eq!(architecture_digest(&first).len(), 16);
    }

    fn arch(sha: &str, dirs: Value, dir_count: i64, file_count: i64) -> Value {
        json!({
            "architecture_sha256": sha,
            "directories": dirs,
            "totals": {"directories": dir_count, "files": file_count, "bytes": 0},
        })
    }

    fn knight_report(posts: Value, ports: Value) -> Value {
        json!({"posts": posts, "ports": ports, "posted_count": 1, "pantheon_total": 1})
    }

    #[test]
    fn first_boot_is_a_baseline() {
        let comparison = compare(None, &arch("abc", json!({}), 0, 0), &json!({}));
        assert_eq!(comparison["baseline"], true);
        assert_eq!(comparison["verdict"], "BASELINE_ESTABLISHED");
        assert_eq!(comparison["curr_sha256"], "abc");
    }

    #[test]
    fn unchanged_boot_is_stable() {
        let directories = json!({"a": {"files": 1, "subdirs": 0}});
        let previous = json!({
            "architecture": arch("abc", directories.clone(), 1, 1),
            "knights": knight_report(json!([{"knight_id": "A", "status": "POSTED"}]), json!({"p": true})),
        });
        let comparison = compare(
            Some(&previous),
            &arch("abc", directories, 1, 1),
            &knight_report(
                json!([{"knight_id": "A", "status": "POSTED"}]),
                json!({"p": true}),
            ),
        );
        assert_eq!(comparison["verdict"], "STABLE");
        assert_eq!(comparison["architecture_changed"], false);
        assert_eq!(comparison["total_dirs_delta"], 0);
    }

    #[test]
    fn new_directory_reports_drift() {
        let previous = json!({"architecture": arch("abc", json!({"a": {"files": 1}}), 1, 1)});
        let comparison = compare(
            Some(&previous),
            &arch("def", json!({"a": {"files": 4}, "b": {"files": 2}}), 2, 6),
            &json!({}),
        );
        assert_eq!(comparison["verdict"], "DRIFT_DETECTED");
        assert_eq!(comparison["added_directories"], json!(["b"]));
        assert_eq!(comparison["total_dirs_delta"], 1);
        assert_eq!(comparison["directory_file_deltas"][0]["dir"], "a");
        assert_eq!(comparison["directory_file_deltas"][0]["delta"], 3);
    }

    #[test]
    fn missing_post_and_dropped_port_degrade() {
        let previous = json!({
            "architecture": arch("abc", json!({}), 0, 0),
            "knights": knight_report(json!([{"knight_id": "A", "status": "POSTED"}]), json!({"p": true})),
        });
        let comparison = compare(
            Some(&previous),
            &arch("abc", json!({}), 0, 0),
            &knight_report(
                json!([{"knight_id": "A", "status": "MISSING_TISSUE"}]),
                json!({"p": false}),
            ),
        );
        assert_eq!(comparison["verdict"], "DEGRADED_POSTS");
        assert_eq!(
            comparison["knight_post_changes"]["newly_missing"],
            json!(["A"])
        );
        assert_eq!(
            comparison["knight_post_changes"]["ports_down"],
            json!(["p"])
        );
    }

    #[test]
    fn caller_ladder_prefers_explicit_then_env_then_default() {
        let mut env = Map::new();
        env.insert("CAMELOT_ACTIVE_KNIGHT".into(), json!(" MERLIN_Ω "));
        env.insert("CLAUDECODE".into(), json!("1"));
        assert_eq!(detect_caller(Some("SIR_HELIOS"), Some(&env)), "SIR_HELIOS");
        assert_eq!(detect_caller(None, Some(&env)), "MERLIN_Ω");
        let codex = Map::from_iter([("CODEX_HOME".to_string(), json!("x"))]);
        assert_eq!(detect_caller(None, Some(&codex)), "SIR_CODEX (Codex CLI)");
        assert_eq!(
            detect_caller(None, Some(&Map::new())),
            "SIR_HELIOS / Universal Agentic Caller"
        );
        assert_eq!(
            detect_caller(Some(""), None),
            "SIR_HELIOS / Universal Agentic Caller"
        );
    }

    #[test]
    fn report_carries_the_sovereign_handshake() {
        let report = build_report(&json!({
            "home": "/tmp/cybertronia",
            "hostname": "cybertronia",
            "now": "2026-12-10T00:00:00+00:00",
            "caller": "SIR_BORIS",
            "knights": {"posted_count": 1},
            "architecture": {"architecture_sha256": "abc"},
            "comparison": {"verdict": "STABLE"},
            "latest": "/tmp/latest.json",
            "previous_path": "/tmp/prev.json",
        }));
        assert_eq!(report["schema"], "camelot.lukas_node_diagnostic.v1");
        assert_eq!(report["node"]["lead_knight"], "LUKAS_Ω");
        assert_eq!(
            report["sovereign_interface"]["interfacing_agent"],
            "SIR_BORIS"
        );
        assert_eq!(report["artifact_paths"]["previous"], "/tmp/prev.json");
    }

    #[test]
    fn summary_matches_the_python_shape() {
        let knights = json!({
            "posted_count": 3,
            "pantheon_total": 3,
            "living_tissue_files_total": 2,
            "ports_live": ["a"],
            "ports": {"a": true, "b": false},
        });
        let architecture = arch("0123456789abcdef", json!({}), 12, 90);
        let comparison = json!({"baseline": true, "verdict": "BASELINE_ESTABLISHED"});
        assert_eq!(
            format_summary(&knights, &architecture, &comparison),
            "LUKAS_Ω [cybertronia] BASELINE_ESTABLISHED — knights=3/3 posted (tissues=2, ports=1/2) | \
             arch=12 dirs/90 files sha=0123456789abcdef"
        );

        let drift = json!({
            "baseline": false,
            "verdict": "DRIFT_DETECTED",
            "total_dirs_delta": 2,
            "total_files_delta": -3,
            "added_directories": ["x"],
            "removed_directories": [],
        });
        assert!(format_summary(&knights, &architecture, &drift)
            .ends_with("sha=0123456789abcdef | Δdirs=+2 Δfiles=-3 (+1/-0)"));
    }
}
