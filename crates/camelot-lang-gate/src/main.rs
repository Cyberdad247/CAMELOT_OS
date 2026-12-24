// SPDX-License-Identifier: MIT
//! Camelot-OS Native Pentad + Vulkan 1.4 Language Law Gate (C++20, Rust, Zig, Go, Mojo, Vulkan).
//!
//! Enforces Global Law 6 (Hard No-Python Mandate — NO LOC loophole):
//! - Blocks ANY newly added `.py` file anywhere in the repository (even 1 LOC).
//! - Directs authors to Native Pentad (C++20, Rust, Zig, Go, Mojo), Vulkan 1.4
//!   GPU compute (WGSL/GLSL/SPIR-V), or non-Python alternatives (TypeScript,
//!   PowerShell/sh, WASM).
//! - Legacy `.py` modifications/deletions (`M`/`D`) remain allowed for migration.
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

const NATIVE_PENTAD_HINT: &str =
    "Use Native Pentad (C++20, Rust, Zig, Go, Mojo), Vulkan 1.4 (WGSL/GLSL/SPIR-V), or non-Python alternatives (TypeScript, PowerShell/sh, WASM).";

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
    // Hard No-Python Mandate (Global Law 6): reject ANY newly added `.py` file
    // regardless of directory or line count (no 200 LOC loophole).
    let is_added = status.starts_with('A');
    if !is_added {
        return None;
    }

    let loc_label = line_count
        .map(|n| format!(" ({n} LOC)"))
        .unwrap_or_default();

    for zone in FORBIDDEN_PY_ZONES {
        if path.starts_with(zone) {
            return Some(Violation {
                path,
                reason: format!(
                    "Global Law 6 violation: new Python file{loc_label} forbidden in hot-path zone `{zone}`. {NATIVE_PENTAD_HINT}"
                ),
            });
        }
    }

    Some(Violation {
        path,
        reason: format!(
            "Global Law 6 violation: new Python file{loc_label} forbidden repo-wide (no LOC exception). {NATIVE_PENTAD_HINT}"
        ),
    })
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
        println!("camelot-lang-gate [--check] — Enforce Hard No-Python Mandate (C++20, Rust, Zig, Go, Mojo + Vulkan 1.4; alt: TS/PS1/sh/WASM)");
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
    fn allows_native_pentad_and_alternatives_everywhere() {
        for p in [
            "01_KERNEL/mojo_simd/leech.mojo",
            "04_KINETIC/camelot-disk-guard/src/main.zig",
            "04_KINETIC/lukas-node-diag/main.cpp",
            "01_KERNEL/senses/bifrost_go_sidecar/teleport.go",
            "crates/camelot-supervisor/src/lib.rs",
            "control_plane/infra/glue.ts",
            "scripts/check_health.ps1",
            "scripts/check_health.sh",
            "kinetic_edge/module.wasm",
            "04_KINETIC/openmontage_vulkan/kernel.wgsl",
            "01_KERNEL/core/vulkan/reduce.comp",
            "01_KERNEL/core/vulkan/pass.glsl",
            "01_KERNEL/core/vulkan/kernel.spv",
            "01_KERNEL/core/vulkan/shader.vert",
            "01_KERNEL/core/vulkan/shader.frag",
        ] {
            assert_eq!(evaluate_entry("A", p, Some(500)), None);
        }
    }

    #[test]
    fn blocks_new_python_everywhere_no_loc_exception() {
        for (p, loc) in [
            ("control_plane/infra/tiny_shim.py", 1),
            ("control_plane/infra/thin_shim.py", 120),
            ("control_plane/infra/heavy_engine.py", 260),
            ("squires/helper.py", 15),
            ("scripts/new_tool.py", 20),
            ("tests/test_new_feature.py", 400),
        ] {
            let v = evaluate_entry("A", p, Some(loc));
            assert!(v.is_some(), "expected rejection for new Python file {p}");
            assert!(v.unwrap().reason.contains("no LOC exception"));
        }
    }

    #[test]
    fn allows_legacy_python_edits_and_deletions() {
        assert_eq!(evaluate_entry("M", "01_KERNEL/legacy.py", Some(900)), None);
        assert_eq!(evaluate_entry("D", "control_plane/old_module.py", None), None);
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
