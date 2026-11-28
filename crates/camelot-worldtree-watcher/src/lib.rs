// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Invisioned Marketing Inc. All rights reserved.
// Camelot Apex OS — World Tree Watcher & Persona Speech Bootstrapper (Rust + notify)
//
// Rule 7 Zero Hot-Path Bloat: 100% Native Rust daemon.
// Global Law 03: Strictly bound to <15 MB RSS (well beneath 4096 MB node ceiling).

use std::fs::{self, OpenOptions};
use std::io::Write;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::Arc;
use std::time::Duration;

use chrono::Utc;
use notify::{Config, Event, EventKind, RecommendedWatcher, RecursiveMode, Watcher};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};

pub const SPEECH_TEMPLATE: &str = r#"---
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

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct WorldTreeEvent {
    pub timestamp: String,
    pub event_type: String,
    pub file_path: String,
    pub vfs_path: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub sha256: Option<String>,
    pub size_bytes: u64,
    pub source: String,
}

pub struct WatcherConfig {
    pub root_dirs: Vec<PathBuf>,
    pub deltas_log_path: Option<PathBuf>,
    pub debounce_duration: Duration,
}

impl Default for WatcherConfig {
    fn default() -> Self {
        Self {
            root_dirs: vec![PathBuf::from("./world_tree")],
            deltas_log_path: None,
            debounce_duration: Duration::from_millis(150),
        }
    }
}

pub struct WorldTreeWatcher {
    config: WatcherConfig,
    events_captured: Arc<AtomicU64>,
}

impl WorldTreeWatcher {
    pub fn new(config: WatcherConfig) -> Self {
        Self {
            config,
            events_captured: Arc::new(AtomicU64::new(0)),
        }
    }

    pub fn events_count(&self) -> u64 {
        self.events_captured.load(Ordering::SeqCst)
    }

    pub fn bootstrap_speech_md(dir_path: &Path) -> Result<bool, std::io::Error> {
        let file_path = dir_path.join("speech.md");
        // Zero-entropy check: Ensure we don't overwrite existing configurations
        if !file_path.exists() {
            fs::write(&file_path, SPEECH_TEMPLATE)?;
            eprintln!("[SUCCESS] Bootstrapped persona schema: {}", file_path.display());
            Ok(true)
        } else {
            Ok(false)
        }
    }

    pub fn resolve_vfs_path(path: &Path) -> String {
        let s = path.to_string_lossy().replace('\\', "/");
        if s.contains("03_VAULT/runtime_state/open_notebook/") {
            let file_name = path.file_name().and_then(|n| n.to_str()).unwrap_or("");
            if file_name.ends_with("_tissue.json") {
                let knight = file_name.trim_end_matches("_tissue.json");
                return format!("vfs://worldtree/knights/{}/tether.json", knight);
            }
            return format!("vfs://worldtree/tissue/{}", file_name);
        }
        if s.contains("03_VAULT/UKG/nodes/") {
            let file_name = path.file_name().and_then(|n| n.to_str()).unwrap_or("");
            return format!("vfs://worldtree/crystals/{}", file_name);
        }
        if let Some(idx) = s.find("vfs/") {
            let sub = &s[idx + 4..];
            return format!("vfs://worldtree/{}", sub);
        }
        if s.contains("world_tree/") || s.contains("./world_tree") {
            let file_name = path.file_name().and_then(|n| n.to_str()).unwrap_or("");
            return format!("vfs://worldtree/knights/{}", file_name);
        }
        format!(
            "vfs://worldtree/generic/{}",
            path.file_name().and_then(|n| n.to_str()).unwrap_or("unknown")
        )
    }

    pub fn compute_sha256(path: &Path) -> Option<(String, u64)> {
        let data = fs::read(path).ok()?;
        let mut hasher = Sha256::new();
        hasher.update(&data);
        let hash = hex::encode(hasher.finalize());
        Some((hash, data.len() as u64))
    }

    pub fn append_graph_delta(log_path: &Path, ev: &WorldTreeEvent) -> Result<(), std::io::Error> {
        if let Some(parent) = log_path.parent() {
            fs::create_dir_all(parent)?;
        }
        let mut file = OpenOptions::new().create(true).append(true).open(log_path)?;
        let json = serde_json::to_string(ev)
            .map_err(|e| std::io::Error::new(std::io::ErrorKind::Other, e))?;
        writeln!(file, "{}", json)?;
        Ok(())
    }

    pub fn handle_event(&self, event: Event) {
        for path in &event.paths {
            // Check if directory creation -> bootstrap speech.md
            if path.is_dir() {
                if let EventKind::Create(_) = event.kind {
                    let _ = Self::bootstrap_speech_md(path);
                }
            }

            // Skip editor / temporary files
            let file_name = path.file_name().and_then(|n| n.to_str()).unwrap_or("");
            if file_name.starts_with('.') || file_name.ends_with('~') || file_name.ends_with(".tmp") {
                continue;
            }

            let event_type = match event.kind {
                EventKind::Create(_) => "CREATE",
                EventKind::Modify(_) => "MODIFY",
                EventKind::Remove(_) => "REMOVE",
                _ => "ACCESS",
            };

            let (sha, size) = if event_type != "REMOVE" && path.is_file() {
                Self::compute_sha256(path).unwrap_or(("N/A".to_string(), 0))
            } else {
                ("N/A".to_string(), 0)
            };

            let vfs_coord = Self::resolve_vfs_path(path);
            let wt_event = WorldTreeEvent {
                timestamp: Utc::now().to_rfc3339(),
                event_type: event_type.to_string(),
                file_path: path.to_string_lossy().replace('\\', "/"),
                vfs_path: vfs_coord.clone(),
                sha256: if sha == "N/A" { None } else { Some(sha) },
                size_bytes: size,
                source: "worldtree_watcher_rust".to_string(),
            };

            self.events_captured.fetch_add(1, Ordering::SeqCst);

            if let Some(ref log_path) = self.config.deltas_log_path {
                let _ = Self::append_graph_delta(log_path, &wt_event);
            }

            eprintln!(
                "[WorldTreeWatcher-RS] {} -> {} ({} bytes)",
                event_type, vfs_coord, size
            );
        }
    }

    pub fn start_watcher(&self) -> notify::Result<RecommendedWatcher> {
        let events_captured = Arc::clone(&self.events_captured);
        let deltas_log = self.config.deltas_log_path.clone();

        let mut watcher = RecommendedWatcher::new(
            move |res: notify::Result<Event>| match res {
                Ok(event) => {
                    for path in &event.paths {
                        if path.is_dir() {
                            if let EventKind::Create(_) = event.kind {
                                let _ = Self::bootstrap_speech_md(path);
                            }
                        }

                        let file_name = path.file_name().and_then(|n| n.to_str()).unwrap_or("");
                        if file_name.starts_with('.') || file_name.ends_with('~') || file_name.ends_with(".tmp") {
                            continue;
                        }

                        let event_type = match event.kind {
                            EventKind::Create(_) => "CREATE",
                            EventKind::Modify(_) => "MODIFY",
                            EventKind::Remove(_) => "REMOVE",
                            _ => "ACCESS",
                        };

                        let (sha, size) = if event_type != "REMOVE" && path.is_file() {
                            Self::compute_sha256(path).unwrap_or(("N/A".to_string(), 0))
                        } else {
                            ("N/A".to_string(), 0)
                        };

                        let vfs_coord = Self::resolve_vfs_path(path);
                        let wt_event = WorldTreeEvent {
                            timestamp: Utc::now().to_rfc3339(),
                            event_type: event_type.to_string(),
                            file_path: path.to_string_lossy().replace('\\', "/"),
                            vfs_path: vfs_coord.clone(),
                            sha256: if sha == "N/A" { None } else { Some(sha) },
                            size_bytes: size,
                            source: "worldtree_watcher_rust".to_string(),
                        };

                        events_captured.fetch_add(1, Ordering::SeqCst);

                        if let Some(ref log_path) = deltas_log {
                            let _ = Self::append_graph_delta(log_path, &wt_event);
                        }

                        eprintln!(
                            "[WorldTreeWatcher-RS] {} -> {} ({} bytes)",
                            event_type, vfs_coord, size
                        );
                    }
                }
                Err(e) => eprintln!("[WorldTreeWatcher-RS ERROR]: {:?}", e),
            },
            Config::default(),
        )?;

        for dir in &self.config.root_dirs {
            if dir.exists() {
                watcher.watch(dir, RecursiveMode::Recursive)?;
                eprintln!("[WorldTreeWatcher-RS] Monitoring: {}", dir.display());
            }
        }

        Ok(watcher)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use tempfile::tempdir;

    #[test]
    fn test_bootstrap_speech_md_fresh() {
        let dir = tempdir().unwrap();
        let knight_dir = dir.path().join("sir_gawain");
        fs::create_dir_all(&knight_dir).unwrap();

        let created = WorldTreeWatcher::bootstrap_speech_md(&knight_dir).unwrap();
        assert!(created, "Expected speech.md to be created");

        let content = fs::read_to_string(knight_dir.join("speech.md")).unwrap();
        assert_eq!(content, SPEECH_TEMPLATE);
    }

    #[test]
    fn test_bootstrap_speech_md_zero_entropy_non_overwrite() {
        let dir = tempdir().unwrap();
        let knight_dir = dir.path().join("sir_kay");
        fs::create_dir_all(&knight_dir).unwrap();

        let speech_path = knight_dir.join("speech.md");
        let custom_config = "--- custom speech config ---";
        fs::write(&speech_path, custom_config).unwrap();

        let created = WorldTreeWatcher::bootstrap_speech_md(&knight_dir).unwrap();
        assert!(!created, "Expected existing speech.md to NOT be overwritten");

        let after = fs::read_to_string(&speech_path).unwrap();
        assert_eq!(after, custom_config);
    }

    #[test]
    fn test_resolve_vfs_path() {
        let p1 = Path::new("03_VAULT/runtime_state/open_notebook/sir_helios_tissue.json");
        assert_eq!(
            WorldTreeWatcher::resolve_vfs_path(p1),
            "vfs://worldtree/knights/sir_helios/tether.json"
        );

        let p2 = Path::new("03_VAULT/UKG/nodes/VKG_ALPHA.json");
        assert_eq!(
            WorldTreeWatcher::resolve_vfs_path(p2),
            "vfs://worldtree/crystals/VKG_ALPHA.json"
        );
    }
}
