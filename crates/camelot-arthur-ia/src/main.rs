// SPDX-License-Identifier: MIT
use camelot_arthur_ia::{
    dispatch_excalibur_red_alert, render_sweep_json, run_randomized_sweep,
};
use std::env;
use std::fs;
use std::path::PathBuf;
use std::process::ExitCode;

fn main() -> ExitCode {
    let args: Vec<String> = env::args().skip(1).collect();
    let mut repo_root = env::current_dir().unwrap_or_else(|_| PathBuf::from("."));
    let mut sample_count: usize = 4;
    let mut seed_override: Option<u64> = None;
    let mut simulate_red_alert = false;
    let mut write_report: Option<PathBuf> = None;

    let mut i = 0;
    while i < args.len() {
        match args[i].as_str() {
            "--repo" if i + 1 < args.len() => {
                repo_root = PathBuf::from(&args[i + 1]);
                i += 2;
            }
            "--sample" if i + 1 < args.len() => {
                sample_count = args[i + 1].parse::<usize>().unwrap_or(4);
                i += 2;
            }
            "--all" => {
                sample_count = 7;
                i += 1;
            }
            "--seed" if i + 1 < args.len() => {
                seed_override = args[i + 1].parse::<u64>().ok();
                i += 2;
            }
            "--simulate-red-alert" => {
                simulate_red_alert = true;
                i += 1;
            }
            "--write" if i + 1 < args.len() => {
                write_report = Some(PathBuf::from(&args[i + 1]));
                i += 2;
            }
            "--help" | "-h" => {
                println!("camelot-arthur-ia [--all | --sample <N>] [--seed <U64>] [--simulate-red-alert] [--write <PATH>] [--repo <PATH>]");
                return ExitCode::SUCCESS;
            }
            _ => i += 1,
        }
    }

    let report = run_randomized_sweep(&repo_root, sample_count, seed_override, simulate_red_alert);
    let payload = render_sweep_json(&report);

    if let Some(path) = write_report {
        if let Some(parent) = path.parent() {
            let _ = fs::create_dir_all(parent);
        }
        let _ = fs::write(&path, format!("{payload}\n"));
    }

    if report.red_alert_triggered {
        match dispatch_excalibur_red_alert(&repo_root, &report) {
            Ok(alert_file) => {
                eprintln!(
                    "[RED_ALERT_HITL] Dispatched to Excalibur Command Center queue: {}",
                    alert_file.display()
                );
            }
            Err(e) => {
                eprintln!("[RED_ALERT_HITL] Failed to write alert queue: {e}");
            }
        }
    }

    println!("{payload}");
    if report.red_alert_triggered {
        ExitCode::from(2)
    } else {
        ExitCode::SUCCESS
    }
}
