// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Invisioned Marketing Inc. All rights reserved.
// Camelot Apex OS — World Tree Watcher & Persona Speech Bootstrapper (Rust + notify)
//
// Rule 7 Zero Hot-Path Bloat: 100% Native Rust daemon.
// Global Law 03: Strictly bound to <15 MB RSS (well beneath 4096 MB node ceiling).

use std::collections::HashMap;
use std::fs::{self, File, OpenOptions};
use std::io::{Read, Write};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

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

/// Files larger than this are recorded with size only (no SHA-256 pass).
pub const MAX_HASH_BYTES: u64 = 8 * 1024 * 1024;
/// Delta segment size cap; rotation keeps `MAX_LOG_SEGMENTS` files total.
pub const MAX_LOG_BYTES: u64 = 8 * 1024 * 1024;
pub const MAX_LOG_SEGMENTS: usize = 8;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct WorldTreeEvent {
    pub timestamp: String,
    pub event_type: String,
    pub file_path: String,
    pub vfs_path: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub sha256: Option<String>,
    pub size_bytes: u64,
    #[serde(default)]
    pub seq: u64,
    #[serde(default)]
    pub too_large: bool,
    pub source: String,
}

pub struct WatcherConfig {
    pub root_dirs: Vec<PathBuf>,
    pub deltas_log_path: Option<PathBuf>,
    pub debounce_duration: Duration,
    /// Extra paths never emitted as deltas (self-observation guard).
    pub ignore_paths: Vec<PathBuf>,
    /// SHA-256 byte cap; larger files are size-only (`too_large`).
    pub max_hash_bytes: u64,
}

impl Default for WatcherConfig {
    fn default() -> Self {
        Self {
            root_dirs: vec![PathBuf::from("./world_tree")],
            deltas_log_path: None,
            debounce_duration: Duration::from_millis(150),
            ignore_paths: vec![],
            max_hash_bytes: MAX_HASH_BYTES,
        }
    }
}

#[derive(Clone)]
struct EmitState {
    deltas_log_path: Option<PathBuf>,
    ignore_paths: Vec<PathBuf>,
    max_hash_bytes: u64,
    debounce_duration: Duration,
    next_seq: Arc<AtomicU64>,
    events_captured: Arc<AtomicU64>,
    last_seen: Arc<Mutex<HashMap<(String, String), Instant>>>,
}

impl EmitState {
    fn is_ignored(&self, path: &Path) -> bool {
        let name = path.file_name().and_then(|n| n.to_str()).unwrap_or("");
        if name.starts_with('.') || name.ends_with('~') || name.ends_with(".tmp") {
            return true;
        }
        if let Some(log) = &self.deltas_log_path {
            if paths_equal(path, log) || is_log_segment(path, log) {
                return true;
            }
        }
        self.ignore_paths.iter().any(|p| paths_equal(path, p))
    }

    fn emit(&self, path: &Path, event_type: &str) {
        let file_path = path.to_string_lossy().replace('\\', "/");
        {
            let now = Instant::now();
            let mut map = self.last_seen.lock().unwrap();
            let key = (file_path.clone(), event_type.to_string());
            if let Some(t) = map.get(&key) {
                if now.duration_since(*t) < self.debounce_duration {
                    return;
                }
            }
            map.insert(key, now);
            if map.len() > 4096 {
                let horizon = self.debounce_duration * 10;
                map.retain(|_, t| now.duration_since(*t) < horizon);
            }
        }
        let (sha, size, too_large) = if event_type != "REMOVE" && path.is_file() {
            match WorldTreeWatcher::compute_sha256_capped(path, self.max_hash_bytes) {
                Some((h, sz)) => (Some(h), sz, false),
                None => {
                    let sz = fs::metadata(path).map(|m| m.len()).unwrap_or(0);
                    (None, sz, sz > self.max_hash_bytes)
                }
            }
        } else {
            (None, 0, false)
        };
        let seq = self.next_seq.fetch_add(1, Ordering::SeqCst) + 1;
        let ev = WorldTreeEvent {
            timestamp: Utc::now().to_rfc3339(),
            event_type: event_type.to_string(),
            file_path,
            vfs_path: WorldTreeWatcher::resolve_vfs_path(path),
            sha256: sha,
            size_bytes: size,
            seq,
            too_large,
            source: "worldtree_watcher_rust".to_string(),
        };
        self.events_captured.fetch_add(1, Ordering::SeqCst);
        if let Some(log) = &self.deltas_log_path {
            if let Err(e) = WorldTreeWatcher::append_graph_delta(log, &ev) {
                eprintln!("[WorldTreeWatcher-RS] delta append failed: {}", e);
            }
        }
        eprintln!(
            "[WorldTreeWatcher-RS] {} -> {} ({} bytes)",
            event_type, ev.vfs_path, size
        );
    }
}

fn paths_equal(a: &Path, b: &Path) -> bool {
    match (fs::canonicalize(a), fs::canonicalize(b)) {
        (Ok(ca), Ok(cb)) => ca == cb,
        _ => {
            let norm = |p: &Path| p.to_string_lossy().replace('\\', "/").to_lowercase();
            norm(a) == norm(b)
        }
    }
}

fn is_log_segment(path: &Path, log: &Path) -> bool {
    let stem = match log.file_stem().and_then(|s| s.to_str()) {
        Some(v) => v,
        None => return false,
    };
    let ext = log.extension().and_then(|s| s.to_str()).unwrap_or("jsonl");
    let name = path.file_name().and_then(|n| n.to_str()).unwrap_or("");
    let prefix = format!("{}.", stem);
    let suffix = format!(".{}", ext);
    if !name.starts_with(&prefix) || !name.ends_with(&suffix) || name.len() <= prefix.len() + suffix.len() {
        return false;
    }
    let mid = &name[prefix.len()..name.len() - suffix.len()];
    !mid.is_empty() && mid.chars().all(|c| c.is_ascii_digit())
}

fn process_paths_event(state: &EmitState, event: &Event) {
    for path in &event.paths {
        if state.is_ignored(path) {
            continue;
        }
        if path.is_dir() && matches!(event.kind, EventKind::Create(_)) {
            let _ = WorldTreeWatcher::bootstrap_speech_md(path);
        }
        let event_type = match event.kind {
            EventKind::Create(_) => "CREATE",
            EventKind::Modify(_) => "MODIFY",
            EventKind::Remove(_) => "REMOVE",
            _ => "ACCESS",
        };
        state.emit(path, event_type);
    }
}

pub struct WorldTreeWatcher {
    config: WatcherConfig,
    events_captured: Arc<AtomicU64>,
    state: EmitState,
}

impl WorldTreeWatcher {
    pub fn new(config: WatcherConfig) -> Self {
        let events_captured = Arc::new(AtomicU64::new(0));
        let state = EmitState {
            deltas_log_path: config.deltas_log_path.clone(),
            ignore_paths: config.ignore_paths.clone(),
            max_hash_bytes: config.max_hash_bytes,
            debounce_duration: config.debounce_duration,
            next_seq: Arc::new(AtomicU64::new(0)),
            events_captured: Arc::clone(&events_captured),
            last_seen: Arc::new(Mutex::new(HashMap::new())),
        };
        Self {
            config,
            events_captured,
            state,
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
        Self::compute_sha256_capped(path, MAX_HASH_BYTES)
    }

    /// Streamed SHA-256 with a byte cap; `None` on IO error or when the file
    /// exceeds `max_bytes` (callers record the size from metadata instead).
    pub fn compute_sha256_capped(path: &Path, max_bytes: u64) -> Option<(String, u64)> {
        let mut file = File::open(path).ok()?;
        let mut hasher = Sha256::new();
        let mut buf = [0u8; 65_536];
        let mut total: u64 = 0;
        loop {
            let n = file.read(&mut buf).ok()?;
            if n == 0 {
                break;
            }
            total += n as u64;
            if total > max_bytes {
                return None;
            }
            hasher.update(&buf[..n]);
        }
        Some((hex::encode(hasher.finalize()), total))
    }

    pub fn segment_path(path: &Path, n: usize) -> PathBuf {
        let stem = path
            .file_stem()
            .and_then(|s| s.to_str())
            .unwrap_or("graph_deltas");
        let ext = path.extension().and_then(|s| s.to_str()).unwrap_or("jsonl");
        let parent = path.parent().unwrap_or(Path::new("."));
        parent.join(format!("{}.{}.{}", stem, n, ext))
    }

    fn rotate_segments(path: &Path, max_segments: usize) -> Result<(), std::io::Error> {
        if max_segments < 2 {
            return Err(std::io::Error::new(
                std::io::ErrorKind::Other,
                "bounded delta full: rotation disabled",
            ));
        }
        let last_backup = max_segments - 1;
        if Self::segment_path(path, last_backup).exists() {
            return Err(std::io::Error::new(
                std::io::ErrorKind::Other,
                format!("bounded delta full: {} segments retained", max_segments),
            ));
        }
        for i in (1..last_backup).rev() {
            let src = Self::segment_path(path, i);
            if src.exists() {
                fs::rename(&src, Self::segment_path(path, i + 1))?;
            }
        }
        fs::rename(path, Self::segment_path(path, 1))?;
        Ok(())
    }

    /// Append one line, rotating `<stem>.<n>.<ext>` segments when the current
    /// file would exceed `max_bytes`. Errors when every segment slot is taken
    /// so consumers must drain before more events are recorded.
    pub fn append_bounded_delta(
        path: &Path,
        line: &str,
        max_bytes: u64,
        max_segments: usize,
    ) -> Result<(), std::io::Error> {
        if let Some(parent) = path.parent() {
            fs::create_dir_all(parent)?;
        }
        let current_size = fs::metadata(path).map(|m| m.len()).unwrap_or(0);
        if current_size > 0 && current_size + line.len() as u64 > max_bytes {
            Self::rotate_segments(path, max_segments)?;
        }
        let mut file = OpenOptions::new().create(true).append(true).open(path)?;
        file.write_all(line.as_bytes())?;
        file.flush()
    }

    pub fn append_graph_delta(log_path: &Path, ev: &WorldTreeEvent) -> Result<(), std::io::Error> {
        let json = serde_json::to_string(ev)
            .map_err(|e| std::io::Error::new(std::io::ErrorKind::Other, e))?;
        Self::append_bounded_delta(
            log_path,
            &format!("{}\n", json),
            MAX_LOG_BYTES,
            MAX_LOG_SEGMENTS,
        )
    }

    pub fn handle_event(&self, event: Event) {
        process_paths_event(&self.state, &event);
    }

    pub fn start_watcher(&self) -> notify::Result<RecommendedWatcher> {
        let state = self.state.clone();
        let mut watcher = RecommendedWatcher::new(
            move |res: notify::Result<Event>| match res {
                Ok(event) => process_paths_event(&state, &event),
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
    fn bounded_delta_preserves_full_segments() {
        let dir = tempdir().unwrap();
        let path = dir.path().join("graph_deltas.rust.jsonl");
        WorldTreeWatcher::append_bounded_delta(&path, "{}\n", 3, 2).unwrap();
        WorldTreeWatcher::append_bounded_delta(&path, "{}\n", 3, 2).unwrap();
        assert!(WorldTreeWatcher::append_bounded_delta(&path, "{}\n", 3, 2).is_err());
        assert_eq!(fs::read_to_string(&path).unwrap(), "{}\n");
        assert_eq!(fs::read_to_string(dir.path().join("graph_deltas.rust.1.jsonl")).unwrap(), "{}\n");
    }

    #[test]
    fn ignore_filter_excludes_delta_log_and_segments() {
        let dir = tempdir().unwrap();
        let log = dir.path().join("graph_deltas.jsonl");
        let state = EmitState {
            deltas_log_path: Some(log.clone()),
            ignore_paths: vec![],
            max_hash_bytes: MAX_HASH_BYTES,
            debounce_duration: Duration::from_millis(150),
            next_seq: Arc::new(AtomicU64::new(0)),
            events_captured: Arc::new(AtomicU64::new(0)),
            last_seen: Arc::new(Mutex::new(HashMap::new())),
        };
        assert!(state.is_ignored(&log), "delta log itself must be ignored");
        assert!(state.is_ignored(&dir.path().join("graph_deltas.1.jsonl")));
        assert!(state.is_ignored(&dir.path().join("graph_deltas.jsonl.tmp")));
        assert!(state.is_ignored(&dir.path().join(".hidden")));
        assert!(!state.is_ignored(&dir.path().join("sir_helios_tissue.json")));
    }

    #[test]
    fn capped_hash_skips_oversized_files() {
        let dir = tempdir().unwrap();
        let p = dir.path().join("big.bin");
        fs::write(&p, vec![b'x'; 1024]).unwrap();
        assert!(WorldTreeWatcher::compute_sha256_capped(&p, 64).is_none());
        let ok = WorldTreeWatcher::compute_sha256_capped(&p, 4096).unwrap();
        assert_eq!(ok.1, 1024);
        assert_eq!(ok.0.len(), 64);
    }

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
