// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Invisioned Marketing Inc. All rights reserved.
// Camelot Apex OS — Glass Fabric KAREN CLI (Capture-Ingest-Audit)
//
// Usage:
//   camelot-karen --once [--dry-run] [--force] [--home DIR]
//   camelot-karen --watch [--interval SECONDS] [--home DIR]

use std::fs;
use std::path::PathBuf;
use std::time::Duration;

use camelot_karen::{default_home, GlassKaren, KarenConfig};

fn main() {
    let args: Vec<String> = std::env::args().collect();
    let has = |flag: &str| args.iter().any(|a| a == flag);
    let opt = |name: &str| -> Option<String> {
        args.iter()
            .position(|a| a == name)
            .and_then(|i| args.get(i + 1).cloned())
    };

    let home = opt("--home").map(PathBuf::from).unwrap_or_else(default_home);
    let interval_s: u64 = opt("--interval")
        .and_then(|v| v.parse().ok())
        .unwrap_or(15);
    let cfg = KarenConfig::for_home(&home);

    let mut karen = match GlassKaren::open(cfg) {
        Ok(k) => k,
        Err(e) => {
            eprintln!("[KAREN FATAL] open failed: {}", e);
            std::process::exit(1);
        }
    };

    if has("--watch") {
        let pidfile = karen.config().pidfile_path.clone();
        if let Some(parent) = pidfile.parent() {
            let _ = fs::create_dir_all(parent);
        }
        let _ = fs::write(&pidfile, std::process::id().to_string());
        eprintln!(
            "[KAREN] watching {} (interval {}s, min-append {}s)",
            karen.config().deltas_path.display(),
            interval_s,
            karen.config().min_interval_s
        );
        karen.run_watch(Duration::from_secs(interval_s));
        return;
    }

    let dry_run = has("--dry-run");
    let force = has("--force");
    match karen.process_once(dry_run, force) {
        Ok(report) => {
            println!(
                "{}",
                serde_json::to_string_pretty(&report).unwrap_or_default()
            );
            std::process::exit(if report.status == "DEGRADED" { 1 } else { 0 });
        }
        Err(e) => {
            eprintln!("[KAREN] poll failed: {}", e);
            std::process::exit(1);
        }
    }
}
