// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Invisioned Marketing Inc. All rights reserved.
// Camelot-OS: World Tree Speech Schema Bootstrapper via Rust (notify)

use notify::{Config, Event, EventKind, RecommendedWatcher, RecursiveMode, Watcher};
use notify::event::CreateKind;
use std::env;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::mpsc::channel;

const SPEECH_TEMPLATE: &str = r#"---
base_pitch: 
modulation_range: 
pacing_rules: 
cultural_keywords:
  - 
regional_slang:
  - 
rhythmic_vibe: 
---
"#;

fn find_target_dir() -> PathBuf {
    let mut curr = env::current_dir().unwrap_or_else(|_| PathBuf::from("."));
    for _ in 0..6 {
        let wt = curr.join("world_tree");
        if wt.exists() || curr.join("PROVENANCE_LEDGER.md").exists() {
            return wt;
        }
        if let Some(parent) = curr.parent() {
            curr = parent.to_path_buf();
        } else {
            break;
        }
    }
    PathBuf::from("./world_tree")
}

fn main() -> notify::Result<()> {
    let args: Vec<String> = env::args().collect();
    let is_dry_run = args.iter().any(|a| a == "--dry-run");
    let is_test = args.iter().any(|a| a == "--test");

    let target_dir = find_target_dir();

    // Ensure the root node exists before binding the watcher
    fs::create_dir_all(&target_dir).expect("[FATAL] Failed to initialize World Tree root directory");

    if is_test {
        println!("[TEST-BOOTSTRAPPER-RS] Testing speech bootstrapper logic...");
        let tmp = tempfile::tempdir().expect("Failed to create tempdir");
        let test_dir = tmp.path().join("test_knight");
        fs::create_dir_all(&test_dir).unwrap();
        bootstrap_speech_md(&test_dir);
        let speech_file = test_dir.join("speech.md");
        assert!(speech_file.exists(), "speech.md must exist");
        let content = fs::read_to_string(&speech_file).unwrap();
        assert_eq!(content, SPEECH_TEMPLATE);
        // Verify zero-entropy non-overwrite
        fs::write(&speech_file, "custom_speech").unwrap();
        bootstrap_speech_md(&test_dir);
        let content_after = fs::read_to_string(&speech_file).unwrap();
        assert_eq!(content_after, "custom_speech");
        println!("[TEST-BOOTSTRAPPER-RS PASS] Invariants verified cleanly.");
        return Ok(());
    }

    if is_dry_run {
        println!("[ACTIVE] Rust Speech Bootstrapper dry-run passed for: {:?}", target_dir);
        return Ok(());
    }

    // Establish a Multi-Producer, Single-Consumer (MPSC) channel for event telemetry
    let (tx, rx) = channel();
    let mut watcher = RecommendedWatcher::new(tx, Config::default())?;

    watcher.watch(&target_dir, RecursiveMode::Recursive)?;
    println!("[ACTIVE] Rust Watcher bound to {:?}. Monitoring for new Knight architectures...", target_dir);

    // Blocking loop to ingest filesystem events
    for res in rx {
        match res {
            Ok(event) => handle_event(event),
            Err(e) => println!("[ERROR] Watcher telemetry failure: {:?}", e),
        }
    }

    Ok(())
}

fn handle_event(event: Event) {
    // Isolate creation events with deterministic pattern matching
    match event.kind {
        EventKind::Create(CreateKind::Folder) | EventKind::Create(CreateKind::Any) => {
            for path in event.paths {
                if path.is_dir() {
                    bootstrap_speech_md(&path);
                }
            }
        }
        _ => {} // Drop non-creation telemetry to maintain zero entropy
    }
}

fn bootstrap_speech_md(dir_path: &Path) {
    let file_path = dir_path.join("speech.md");

    // Zero-entropy check: Enforce structural immutability if the file exists
    if !file_path.exists() {
        match fs::write(&file_path, SPEECH_TEMPLATE) {
            Ok(_) => println!("[SUCCESS] Bootstrapped persona schema: {:?}", file_path),
            Err(e) => println!("[FAIL] Kinetic write error at {:?}: {}", file_path, e),
        }
    }
}
