// SPDX-License-Identifier: MIT
//! Camelot-OS Native Pentad Language Law Gate (Mojo, C++, Zig, Go, Rust).
//!
//! Enforces Global Law 6:
//! - Blocks any NEW `.py` files in hot-path zones (`01_KERNEL/`, `04_KINETIC/`,
//!   `kinetic_edge/`, `crates/`).
//! - Caps NEW `.py` glue shims in `control_plane/` and `squires/` at 200 LOC.
//! - Zero external dependencies (pure Rust stdlib) for sub-10ms pre-commit checks.

use std::env;
use std::fs;
use std::path::Path;
use std::process::{Command, ExitCode};

const FORBIDDEN_PY_ZONES: &[&str] = &[
    "01_KERNEL/",
    "04_KINETIC/",
    "kinetic_edge/",
    "crates/",
];

const CAPPED_PY_ZONES: &[&str] = &[
    "control_plane/",
    "squires/",
];

const MAX_NEW_GLUE_LOC: usize = 200;

#[derive(Debug, PartialEq, Eq)]
pub struct Violation {
    pub path: String,
    pub reason: String,
}

pub fn normalize_path(raw: &str) -> String {
    raw.replace('\\', "/").trim_start_matches("./").to_string()
}

pub fn evaluate_entry(status: &str, raw_path: &str, line_count: Option<usize>) -> Option<Violation> {
    let path = normalize_path(raw_path);
    let lower = path.to_ascii_lowercase();

    // Immutable SPARK.md Guard: mathematically embedded Knight essence may never be altered or deleted.
    if lower.ends_with("/spark.md") || lower == "spark.md" {
        let is_mutation = status.starts_with('M') || status.starts_with('D') || status.starts_with('R');
        if is_mutation {
            return Some(Violation {
                path,
                reason: "SPARK Immutability Law violation: SPARK.md holds immutable Knight essence and cannot be modified or deleted.".to_string(),
            });
        }
        return None;
    }

    if !path.ends_with(".py") {
        return None;
    }
    // Only newly added Python files are blocked/capped; deletions/edits to legacy code pass.
    let is_added = status.starts_with('A');
    if !is_added {
        return None;
    }
    // Ignore tests
    if path.starts_with("tests/") || path.contains("/tests/") {
        return None;
    }

    for zone in FORBIDDEN_PY_ZONES {
        if path.starts_with(zone) {
            return Some(Violation {
                path,
                reason: format!(
                    "Global Law 6 violation: new Python file forbidden in hot-path zone `{zone}`. Use Native Pentad (Mojo, C++, Zig, Go, Rust)."
                ),
            });
        }
    }

    for zone in CAPPED_PY_ZONES {
        if path.starts_with(zone) {
            if let Some(loc) = line_count {
                if loc > MAX_NEW_GLUE_LOC {
                    return Some(Violation {
                        path,
                        reason: format!(
                            "Global Law 6 violation: new Python shim in `{zone}` is {loc} LOC (cap {MAX_NEW_GLUE_LOC} LOC). Migrate heavy logic to Mojo/C++/Zig/Go/Rust."
                        ),
                    });
                }
            }
        }
    }

    None
}

fn count_lines(repo_root: &Path, rel_path: &str) -> Option<usize> {
    let content = fs::read_to_string(repo_root.join(rel_path)).ok()?;
    Some(content.lines().count())
}

fn run_git_staged_check(repo_root: &Path) -> Result<Vec<Violation>, String> {
    let output = Command::new("git")
        .args(["diff", "--cached", "--name-status"])
        .current_dir(repo_root)
        .output()
        .map_err(|e| format!("failed to run git diff --cached: {e}"))?;

    if !output.status.success() {
        return Err(format!(
            "git diff --cached failed: {}",
            String::from_utf8_lossy(&output.stderr)
        ));
    }

    let stdout = String::from_utf8_lossy(&output.stdout);
    let mut violations = Vec::new();

    for line in stdout.lines() {
        let mut parts = line.split_whitespace();
        let Some(status) = parts.next() else { continue };
        let Some(path) = parts.next() else { continue };
        let loc = count_lines(repo_root, path);
        if let Some(v) = evaluate_entry(status, path, loc) {
            violations.push(v);
        }
    }

    Ok(violations)
}

fn main() -> ExitCode {
    let args: Vec<String> = env::args().skip(1).collect();
    let repo_root = env::current_dir().unwrap_or_else(|_| Path::new(".").to_path_buf());

    if args.iter().any(|a| a == "--help" || a == "-h") {
        println!("camelot-lang-gate [--check] — Enforce Native Pentad Language Law (Mojo, C++, Zig, Go, Rust)");
        return ExitCode::SUCCESS;
    }

    match run_git_staged_check(&repo_root) {
        Ok(violations) if violations.is_empty() => {
            println!("[NATIVE_PENTAD_GATE] PASS — 0 Python expulsion violations in staged diff.");
            ExitCode::SUCCESS
        }
        Ok(violations) => {
            eprintln!("[NATIVE_PENTAD_GATE] REJECTED — {} violation(s):", violations.len());
            for v in &violations {
                eprintln!("  - {}: {}", v.path, v.reason);
            }
            ExitCode::FAILURE
        }
        Err(err) => {
            eprintln!("[NATIVE_PENTAD_GATE] ERROR: {err}");
            ExitCode::FAILURE
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn blocks_new_python_in_hot_paths() {
        let v = evaluate_entry("A", "01_KERNEL/senses/new_daemon.py", Some(40));
        assert!(v.is_some());
        assert!(v.unwrap().reason.contains("01_KERNEL/"));

        let v2 = evaluate_entry("A", "crates\\foo\\bar.py", Some(10));
        assert!(v2.is_some());
    }

    #[test]
    fn allows_native_pentad_files_everywhere() {
        for p in [
            "01_KERNEL/mojo_simd/leech.mojo",
            "04_KINETIC/camelot-disk-guard/src/main.zig",
            "04_KINETIC/lukas-node-diag/main.cpp",
            "01_KERNEL/senses/bifrost_go_sidecar/teleport.go",
            "crates/camelot-supervisor/src/lib.rs",
        ] {
            assert_eq!(evaluate_entry("A", p, Some(500)), None);
        }
    }

    #[test]
    fn caps_new_control_plane_python_shims() {
        assert_eq!(evaluate_entry("A", "control_plane/infra/thin_shim.py", Some(120)), None);
        let heavy = evaluate_entry("A", "control_plane/infra/heavy_engine.py", Some(260));
        assert!(heavy.is_some());
        assert!(heavy.unwrap().reason.contains("260 LOC"));
    }

    #[test]
    fn ignores_tests_and_legacy_edits() {
        assert_eq!(evaluate_entry("A", "tests/test_new_feature.py", Some(400)), None);
        assert_eq!(evaluate_entry("M", "01_KERNEL/legacy.py", Some(900)), None);
    }

    #[test]
    fn blocks_spark_md_modification_and_deletion() {
        let m = evaluate_entry("M", ".agent/knights/lukas_omega/SPARK.md", None);
        assert!(m.is_some());
        assert!(m.unwrap().reason.contains("SPARK Immutability"));

        let d = evaluate_entry("D", "03_VAULT/runtime_state/open_notebook/knights/merlin_omega/SPARK.md", None);
        assert!(d.is_some());

        // SOUL.md and PHIAL-ENGINE.md upgrades remain allowed
        assert_eq!(evaluate_entry("M", ".agent/knights/lukas_omega/SOUL.md", None), None);
        assert_eq!(evaluate_entry("M", ".agent/knights/lukas_omega/PHIAL-ENGINE.md", None), None);
    }
}
