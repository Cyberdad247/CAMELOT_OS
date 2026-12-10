// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Invisioned Marketing Inc. All rights reserved.
// Camelot Apex OS — Glass Fabric KAREN (Capture-Ingest-Audit) delta auditor.
//
// Native Pentad supervisor (Rust): tails the WorldTree watcher's
// seq-numbered delta log, appends one durable audit record per debounced
// batch to the camelot-journal store, and publishes a health artifact for
// Watchtower + the HTMX Glass Fabric cockpit. Folding audit records into
// PROVENANCE_LEDGER.md is deliberately left to the thin Python shim
// (control_plane/infra/glass_fabric_karen.py) so the markdown ledger keeps
// a single sanctioned writer path (append_provenance_entry).
//
// Invariants:
// - The seq cursor advances ONLY after the journal record is fsynced.
// - Failures never advance the cursor; the next poll retries the batch.
// - Reads stream line-by-line with a capped batch (Global Law 03 RSS).

use std::collections::BTreeMap;
use std::fs::{self, File};
use std::io::{BufRead, BufReader, Write};
use std::path::{Path, PathBuf};
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use camelot_journal::{JournalConfig, JournalStore};
use chrono::Utc;
use serde::{Deserialize, Serialize};

pub const ACTOR: &str = "KAREN_GLASS_FABRIC";
pub const MODE: &str = "CIA_CAPTURE_INGEST_AUDIT";
pub const TAG: &str = "glass-fabric-karen";
pub const DEFAULT_MIN_INTERVAL_S: u64 = 900;
pub const DEFAULT_MAX_BATCH: usize = 5000;
pub const MAX_SAMPLE_PATHS: usize = 8;

/// One line of the watcher's delta log (`WorldTreeEvent` JSON).
#[derive(Debug, Clone, Deserialize)]
pub struct DeltaEvent {
    #[serde(default)]
    pub timestamp: String,
    #[serde(default)]
    pub event_type: String,
    #[serde(default)]
    pub file_path: String,
    #[serde(default)]
    pub vfs_path: String,
    #[serde(default)]
    pub sha256: Option<String>,
    #[serde(default)]
    pub size_bytes: u64,
    #[serde(default)]
    pub seq: u64,
    #[serde(default)]
    pub too_large: bool,
    #[serde(default)]
    pub source: String,
}

#[derive(Debug, Clone)]
pub struct KarenConfig {
    pub home: PathBuf,
    pub deltas_path: PathBuf,
    pub audit_dir: PathBuf,
    pub artifact_path: PathBuf,
    pub state_path: PathBuf,
    pub pidfile_path: PathBuf,
    pub min_interval_s: u64,
    pub max_batch: usize,
}

impl KarenConfig {
    pub fn for_home(home: &Path) -> Self {
        let runtime = home.join("03_VAULT").join("runtime_state");
        let telemetry = runtime.join("telemetry");
        let deltas_path = std::env::var_os("CAMELOT_GRAPH_DELTAS_PATH")
            .map(PathBuf::from)
            .unwrap_or_else(|| telemetry.join("graph_deltas.jsonl"));
        let min_interval_s = std::env::var("CAMELOT_GLASS_KAREN_INTERVAL_S")
            .ok()
            .and_then(|v| v.parse::<u64>().ok())
            .unwrap_or(DEFAULT_MIN_INTERVAL_S);
        let max_batch = std::env::var("CAMELOT_GLASS_KAREN_MAX_BATCH")
            .ok()
            .and_then(|v| v.parse::<usize>().ok())
            .unwrap_or(DEFAULT_MAX_BATCH)
            .max(1);
        Self {
            home: home.to_path_buf(),
            deltas_path,
            audit_dir: telemetry.join("karen_audit"),
            artifact_path: runtime.join("glass_fabric_latest.json"),
            state_path: runtime.join("glass_karen_state.json"),
            pidfile_path: home.join("logs").join("glass_karen.pid"),
            min_interval_s,
            max_batch,
        }
    }
}

/// Walk up from CWD looking for the workspace root (Cargo.toml + ledger).
pub fn default_home() -> PathBuf {
    let mut curr = std::env::current_dir().unwrap_or_else(|_| PathBuf::from("."));
    for _ in 0..6 {
        if curr.join("Cargo.toml").exists() && curr.join("PROVENANCE_LEDGER.md").exists() {
            return curr;
        }
        match curr.parent() {
            Some(parent) => curr = parent.to_path_buf(),
            None => break,
        }
    }
    PathBuf::from(".")
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct KarenState {
    #[serde(default)]
    pub seq_cursor: u64,
    #[serde(default)]
    pub last_append_ts: u64,
    #[serde(default)]
    pub last_sync_utc: String,
    #[serde(default)]
    pub total_events: u64,
    #[serde(default)]
    pub total_batches: u64,
    #[serde(default)]
    pub malformed_skipped: u64,
}

#[derive(Debug, Clone, Serialize)]
pub struct WatchdogInfo {
    pub watcher_alive: bool,
    pub watcher_pid: Option<i64>,
}

#[derive(Debug, Clone, Serialize)]
pub struct KarenReport {
    pub status: String,
    pub mode: String,
    pub events_in_batch: u64,
    pub malformed_skipped: u64,
    pub types: BTreeMap<String, u64>,
    pub distinct_paths: u64,
    pub sample_paths: Vec<String>,
    pub total_events: u64,
    pub total_batches: u64,
    pub seq_cursor: u64,
    pub lag: u64,
    pub last_sync_utc: Option<String>,
    pub retry_after_s: Option<u64>,
    pub audit_last_seq: u64,
    pub audit_state_hash: String,
    pub watchdog: WatchdogInfo,
    pub delta_file: String,
    pub updated_utc: String,
}

struct Summary {
    types: BTreeMap<String, u64>,
    distinct_paths: u64,
    sample_paths: Vec<String>,
}

fn summarize(events: &[DeltaEvent]) -> Summary {
    let mut types: BTreeMap<String, u64> = BTreeMap::new();
    let mut paths: Vec<String> = Vec::new();
    for e in events {
        *types.entry(e.event_type.clone()).or_insert(0) += 1;
        let p = if !e.vfs_path.is_empty() {
            e.vfs_path.clone()
        } else {
            e.file_path.clone()
        };
        if !p.is_empty() {
            paths.push(p);
        }
    }
    paths.sort();
    paths.dedup();
    let distinct_paths = paths.len() as u64;
    paths.truncate(MAX_SAMPLE_PATHS);
    Summary {
        types,
        distinct_paths,
        sample_paths: paths,
    }
}

/// Read events with `seq > cursor` (deduped, capped). Returns the batch,
/// the malformed-line count (bad JSON + legacy seq==0 rows), and the
/// highest seq present in the file (for lag computation).
fn read_deltas_after(
    path: &Path,
    cursor: u64,
    max_batch: usize,
) -> std::io::Result<(Vec<DeltaEvent>, u64, u64)> {
    let mut events: Vec<DeltaEvent> = Vec::new();
    let mut malformed: u64 = 0;
    let mut file_max: u64 = cursor;
    let file = match File::open(path) {
        Ok(f) => f,
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => {
            return Ok((events, malformed, file_max));
        }
        Err(e) => return Err(e),
    };
    let reader = BufReader::new(file);
    for line in reader.lines() {
        let line = line?;
        let trimmed = line.trim();
        if trimmed.is_empty() {
            continue;
        }
        match serde_json::from_str::<DeltaEvent>(trimmed) {
            Ok(ev) => {
                if ev.seq == 0 {
                    malformed += 1;
                    continue;
                }
                if ev.seq > file_max {
                    file_max = ev.seq;
                }
                if ev.seq > cursor && events.len() < max_batch {
                    events.push(ev);
                }
            }
            Err(_) => malformed += 1,
        }
    }
    events.sort_by_key(|e| e.seq);
    events.dedup_by_key(|e| e.seq);
    Ok((events, malformed, file_max))
}

fn load_state(path: &Path) -> KarenState {
    match fs::read_to_string(path) {
        Ok(text) => serde_json::from_str(&text).unwrap_or_default(),
        Err(_) => KarenState::default(),
    }
}

fn atomic_write(path: &Path, content: &str) -> std::io::Result<()> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent)?;
    }
    let tmp = path.with_extension(format!("json.tmp.{}", std::process::id()));
    let mut file = File::create(&tmp)?;
    file.write_all(content.as_bytes())?;
    file.flush()?;
    fs::rename(&tmp, path)
}

fn save_state(path: &Path, state: &KarenState) -> std::io::Result<()> {
    let text = serde_json::to_string_pretty(state).unwrap_or_default() + "\n";
    atomic_write(path, &text)
}

fn unix_now() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0)
}

#[cfg(windows)]
fn pid_alive(pid: i64) -> bool {
    if pid <= 0 {
        return false;
    }
    unsafe {
        let handle = windows_sys::Win32::System::Threading::OpenProcess(
            windows_sys::Win32::System::Threading::PROCESS_QUERY_LIMITED_INFORMATION,
            0,
            pid as u32,
        );
        if handle == 0 {
            return false;
        }
        windows_sys::Win32::Foundation::CloseHandle(handle);
        true
    }
}

#[cfg(not(windows))]
fn pid_alive(pid: i64) -> bool {
    pid > 0
}

fn watcher_info(home: &Path) -> (bool, Option<i64>) {
    let pidfile = home.join("logs").join("worldtree_watcher.pid");
    let pid: i64 = match fs::read_to_string(&pidfile) {
        Ok(t) => t.trim().parse().unwrap_or(0),
        Err(_) => return (false, None),
    };
    if pid <= 0 {
        return (false, None);
    }
    (pid_alive(pid), Some(pid))
}

pub struct GlassKaren {
    cfg: KarenConfig,
    journal: JournalStore,
    state: KarenState,
}

impl GlassKaren {
    pub fn open(cfg: KarenConfig) -> std::io::Result<Self> {
        let journal = JournalStore::open(&cfg.audit_dir, JournalConfig::default())?;
        let state = load_state(&cfg.state_path);
        Ok(Self {
            cfg,
            journal,
            state,
        })
    }

    pub fn config(&self) -> &KarenConfig {
        &self.cfg
    }

    pub fn state(&self) -> &KarenState {
        &self.state
    }

    fn write_artifact(&self, report: &KarenReport) -> std::io::Result<()> {
        let text = serde_json::to_string_pretty(report).unwrap_or_default() + "\n";
        atomic_write(&self.cfg.artifact_path, &text)
    }

    fn base_report(
        &self,
        events: &[DeltaEvent],
        malformed: u64,
        file_max: u64,
        summary: &Summary,
    ) -> KarenReport {
        let (alive, pid) = watcher_info(&self.cfg.home);
        KarenReport {
            status: "IDLE".to_string(),
            mode: MODE.to_string(),
            events_in_batch: events.len() as u64,
            malformed_skipped: malformed,
            types: summary.types.clone(),
            distinct_paths: summary.distinct_paths,
            sample_paths: summary.sample_paths.clone(),
            total_events: self.state.total_events,
            total_batches: self.state.total_batches,
            seq_cursor: self.state.seq_cursor,
            lag: file_max.saturating_sub(self.state.seq_cursor),
            last_sync_utc: if self.state.last_sync_utc.is_empty() {
                None
            } else {
                Some(self.state.last_sync_utc.clone())
            },
            retry_after_s: None,
            audit_last_seq: self.journal.last_seq(),
            audit_state_hash: self.journal.state_hash_hex(),
            watchdog: WatchdogInfo {
                watcher_alive: alive,
                watcher_pid: pid,
            },
            delta_file: self.cfg.deltas_path.to_string_lossy().replace('\\', "/"),
            updated_utc: Utc::now().to_rfc3339(),
        }
    }

    /// One ingest pass. `dry_run` changes nothing; `force` ignores the
    /// min-append interval. Errors leave the cursor untouched.
    pub fn process_once(
        &mut self,
        dry_run: bool,
        force: bool,
    ) -> std::io::Result<KarenReport> {
        let (events, malformed, file_max) =
            read_deltas_after(&self.cfg.deltas_path, self.state.seq_cursor, self.cfg.max_batch)?;
        let summary = summarize(&events);
        let now_ts = unix_now();
        let mut report = self.base_report(&events, malformed, file_max, &summary);

        if dry_run {
            report.status = "DRY_RUN".to_string();
            let last = self.state.last_append_ts;
            if !force && last > 0 {
                report.retry_after_s =
                    Some(self.cfg.min_interval_s.saturating_sub(now_ts.saturating_sub(last)));
            }
            return Ok(report);
        }

        if events.is_empty() {
            self.write_artifact(&report)?;
            return Ok(report);
        }

        let last = self.state.last_append_ts;
        if !force && last > 0 && now_ts.saturating_sub(last) < self.cfg.min_interval_s {
            report.status = "RATE_LIMITED".to_string();
            report.retry_after_s =
                Some(self.cfg.min_interval_s - now_ts.saturating_sub(last));
            self.write_artifact(&report)?;
            return Ok(report);
        }

        let first_seq = events.first().map(|e| e.seq).unwrap_or(0);
        let last_seq = events
            .last()
            .map(|e| e.seq)
            .unwrap_or(self.state.seq_cursor);
        let scope = if summary.sample_paths.is_empty() {
            vec!["(no paths)".to_string()]
        } else {
            summary.sample_paths.clone()
        };
        let payload = serde_json::json!({
            "title": format!(
                "Glass Fabric KAREN delta batch: {} events {:?}",
                events.len(),
                summary.types
            ),
            "actor": ACTOR,
            "scope": scope,
            "verification": [
                format!("deltas seq {}->{}", self.state.seq_cursor, last_seq),
                format!("events={} malformed_skipped={}", events.len(), malformed),
                format!("distinct_paths={}", summary.distinct_paths),
            ],
            "tag": TAG,
            "seq_range": [first_seq, last_seq],
            "types": summary.types,
            "distinct_paths": summary.distinct_paths,
        });

        // Durable audit record FIRST (fsynced by the journal); only then
        // advance the cursor. A crash between the two replays one batch,
        // which the Python fold dedups by seq_range end.
        self.journal.append("karen_batch", payload.to_string())?;

        self.state.seq_cursor = last_seq;
        self.state.last_append_ts = now_ts;
        self.state.last_sync_utc = report.updated_utc.clone();
        self.state.total_events += events.len() as u64;
        self.state.total_batches += 1;
        self.state.malformed_skipped += malformed;
        save_state(&self.cfg.state_path, &self.state)?;

        report.status = "SYNCED".to_string();
        report.total_events = self.state.total_events;
        report.total_batches = self.state.total_batches;
        report.seq_cursor = self.state.seq_cursor;
        report.lag = file_max.saturating_sub(self.state.seq_cursor);
        report.last_sync_utc = Some(self.state.last_sync_utc.clone());
        report.audit_last_seq = self.journal.last_seq();
        report.audit_state_hash = self.journal.state_hash_hex();
        self.write_artifact(&report)?;
        Ok(report)
    }

    pub fn run_watch(&mut self, poll_interval: Duration) {
        loop {
            match self.process_once(false, false) {
                Ok(r) => eprintln!(
                    "[KAREN] {} events={} cursor={} lag={}",
                    r.status, r.events_in_batch, r.seq_cursor, r.lag
                ),
                Err(e) => eprintln!("[KAREN] poll failed: {}", e),
            }
            std::thread::sleep(poll_interval.max(Duration::from_secs(1)));
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use tempfile::tempdir;

    fn cfg_for(dir: &Path) -> KarenConfig {
        let mut cfg = KarenConfig::for_home(dir);
        cfg.min_interval_s = DEFAULT_MIN_INTERVAL_S;
        cfg
    }

    fn ev(seq: u64, p: &str) -> String {
        format!(
            r#"{{"timestamp":"2026-12-10T00:00:00Z","event_type":"MODIFY","file_path":"{p}","vfs_path":"vfs://worldtree/{p}","size_bytes":10,"seq":{seq},"too_large":false,"source":"worldtree_watcher_rust"}}"#
        )
    }

    fn write_deltas(path: &Path, lines: &[String]) {
        if let Some(parent) = path.parent() {
            fs::create_dir_all(parent).unwrap();
        }
        fs::write(path, lines.join("\n") + "\n").unwrap();
    }

    #[test]
    fn syncs_batch_and_advances_cursor() {
        let dir = tempdir().unwrap();
        let cfg = cfg_for(dir.path());
        write_deltas(
            &cfg.deltas_path,
            &[ev(1, "a.txt"), ev(2, "b.txt"), ev(3, "a.txt")],
        );
        let mut karen = GlassKaren::open(cfg).unwrap();
        let report = karen.process_once(false, false).unwrap();
        assert_eq!(report.status, "SYNCED");
        assert_eq!(report.events_in_batch, 3);
        assert_eq!(report.seq_cursor, 3);
        assert_eq!(report.distinct_paths, 2);
        assert_eq!(karen.state().seq_cursor, 3);
        let again = karen.process_once(false, false).unwrap();
        assert_eq!(again.status, "IDLE");
        assert_eq!(again.events_in_batch, 0);
    }

    #[test]
    fn dry_run_never_advances_or_writes() {
        let dir = tempdir().unwrap();
        let cfg = cfg_for(dir.path());
        write_deltas(&cfg.deltas_path, &[ev(1, "a.txt")]);
        let mut karen = GlassKaren::open(cfg.clone()).unwrap();
        let report = karen.process_once(true, false).unwrap();
        assert_eq!(report.status, "DRY_RUN");
        assert_eq!(report.seq_cursor, 0);
        assert_eq!(karen.state().seq_cursor, 0);
        assert!(!cfg.state_path.exists(), "dry-run must not persist state");
    }

    #[test]
    fn rate_limit_holds_cursor() {
        let dir = tempdir().unwrap();
        let cfg = cfg_for(dir.path());
        write_deltas(&cfg.deltas_path, &[ev(1, "a.txt"), ev(2, "b.txt")]);
        let mut karen = GlassKaren::open(cfg).unwrap();
        let first = karen.process_once(false, true).unwrap();
        assert_eq!(first.status, "SYNCED");
        let second = karen.process_once(false, false).unwrap();
        write_deltas(
            &karen.config().deltas_path,
            &[ev(1, "a.txt"), ev(2, "b.txt"), ev(3, "c.txt")],
        );
        let third = karen.process_once(false, false).unwrap();
        assert_eq!(second.status, "IDLE");
        assert_eq!(third.status, "RATE_LIMITED");
        assert_eq!(third.seq_cursor, 2);
        assert_eq!(third.lag, 1);
        assert!(third.retry_after_s.unwrap() > 0);
    }

    #[test]
    fn malformed_and_legacy_lines_counted() {
        let dir = tempdir().unwrap();
        let cfg = cfg_for(dir.path());
        let legacy = r#"{"timestamp":"2026-01-01T00:00:00Z","event_type":"MODIFY","file_path":"old.txt","vfs_path":"vfs://worldtree/old.txt","size_bytes":1,"source":"worldtree_watcher_rust"}"#;
        write_deltas(&cfg.deltas_path, &["{not json".to_string(), legacy.to_string(), ev(5, "new.txt")]);
        let mut karen = GlassKaren::open(cfg).unwrap();
        let report = karen.process_once(false, true).unwrap();
        assert_eq!(report.status, "SYNCED");
        assert_eq!(report.events_in_batch, 1);
        assert_eq!(report.malformed_skipped, 2);
        assert_eq!(report.seq_cursor, 5);
    }

    #[test]
    fn preset_cursor_filters_old_events() {
        let dir = tempdir().unwrap();
        let cfg = cfg_for(dir.path());
        write_deltas(&cfg.deltas_path, &[ev(1, "a.txt"), ev(2, "b.txt"), ev(3, "c.txt")]);
        fs::create_dir_all(cfg.state_path.parent().unwrap()).unwrap();
        fs::write(
            &cfg.state_path,
            r#"{"seq_cursor":2,"last_append_ts":0,"last_sync_utc":"","total_events":2,"total_batches":1,"malformed_skipped":0}"#,
        )
        .unwrap();
        let mut karen = GlassKaren::open(cfg).unwrap();
        let report = karen.process_once(false, true).unwrap();
        assert_eq!(report.events_in_batch, 1);
        assert_eq!(report.seq_cursor, 3);
    }

    #[test]
    fn artifact_written_with_expected_shape() {
        let dir = tempdir().unwrap();
        let cfg = cfg_for(dir.path());
        write_deltas(&cfg.deltas_path, &[ev(1, "a.txt")]);
        let mut karen = GlassKaren::open(cfg.clone()).unwrap();
        karen.process_once(false, true).unwrap();
        let text = fs::read_to_string(&cfg.artifact_path).unwrap();
        let value: serde_json::Value = serde_json::from_str(&text).unwrap();
        assert_eq!(value["status"], "SYNCED");
        assert_eq!(value["mode"], MODE);
        assert_eq!(value["audit_last_seq"], 1);
        assert_eq!(value["watchdog"]["watcher_alive"], false);
    }
}
