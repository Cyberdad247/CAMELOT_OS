//! `camelot-journal` — Sovereign fsynced append-only journal for Camelot-OS.
//!
//! Zero external dependencies (Rust stdlib only). Provides:
//! - Monotonic sequence records (`seq`, `ts_utc`, `kind`, `payload`)
//! - Atomic write + `sync_all()` + `fs::rename()` durability
//! - Automatic segment compaction (`<first>-<last>.jsonl`) on record-count or byte thresholds
//! - Periodic `snapshot.json` checkpointing (default every 20,000 records)
//! - Incremental `replay_from_snapshot()` loading only records with `seq > snapshot.seq`

use std::fs::{self, File, OpenOptions};
use std::io::{self, BufRead, BufReader, Write};
use std::path::{Path, PathBuf};
use std::time::{SystemTime, UNIX_EPOCH};

pub const DEFAULT_CHECKPOINT_INTERVAL: u64 = 20_000;
pub const DEFAULT_MAX_RECORDS_PER_SEGMENT: usize = 1_024;
pub const DEFAULT_MAX_BYTES_PER_SEGMENT: u64 = 8 * 1024 * 1024; // 8 MiB

const FNV_OFFSET_BASIS: u64 = 0xcbf29ce484222325;
const FNV_PRIME: u64 = 0x100000001b3;

/// Configuration for [`JournalStore`].
#[derive(Debug, Clone)]
pub struct JournalConfig {
    /// Emit `snapshot.json` every `checkpoint_interval` records (default: `20_000`).
    pub checkpoint_interval: u64,
    /// Compact loose record files into a `.jsonl` segment once count reaches this limit (default: `1_024`).
    pub max_records_per_segment: usize,
    /// Compact loose record files into a `.jsonl` segment once total bytes reach this limit (default: `8 MiB`).
    pub max_bytes_per_segment: u64,
}

impl Default for JournalConfig {
    fn default() -> Self {
        Self {
            checkpoint_interval: DEFAULT_CHECKPOINT_INTERVAL,
            max_records_per_segment: DEFAULT_MAX_RECORDS_PER_SEGMENT,
            max_bytes_per_segment: DEFAULT_MAX_BYTES_PER_SEGMENT,
        }
    }
}

/// A single append-only journal entry.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct JournalRecord {
    pub seq: u64,
    pub ts_utc: String,
    pub kind: String,
    pub payload: String,
}

impl JournalRecord {
    pub fn to_json_line(&self) -> String {
        format!(
            "{{\"seq\":{},\"ts_utc\":\"{}\",\"kind\":\"{}\",\"payload\":\"{}\"}}",
            self.seq,
            json_escape(&self.ts_utc),
            json_escape(&self.kind),
            json_escape(&self.payload),
        )
    }

    pub fn from_json_line(line: &str) -> io::Result<Self> {
        let trimmed = line.trim();
        let seq = parse_json_u64(trimmed, "seq")?;
        let ts_utc = parse_json_string(trimmed, "ts_utc")?;
        let kind = parse_json_string(trimmed, "kind")?;
        let payload = parse_json_string(trimmed, "payload")?;
        Ok(Self {
            seq,
            ts_utc,
            kind,
            payload,
        })
    }
}

/// Checkpoint metadata written to `snapshot.json`.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Snapshot {
    pub seq: u64,
    pub ts_utc: String,
    pub record_count: u64,
    pub compacted_segments: usize,
    pub state_hash: String,
}

impl Snapshot {
    pub fn to_json(&self) -> String {
        format!(
            "{{\n  \"seq\": {},\n  \"ts_utc\": \"{}\",\n  \"record_count\": {},\n  \"compacted_segments\": {},\n  \"state_hash\": \"{}\"\n}}\n",
            self.seq,
            json_escape(&self.ts_utc),
            self.record_count,
            self.compacted_segments,
            json_escape(&self.state_hash),
        )
    }

    pub fn from_json(text: &str) -> io::Result<Self> {
        let seq = parse_json_u64(text, "seq")?;
        let ts_utc = parse_json_string(text, "ts_utc")?;
        let record_count = parse_json_u64(text, "record_count")?;
        let compacted_segments = parse_json_u64(text, "compacted_segments")? as usize;
        let state_hash = parse_json_string(text, "state_hash")?;
        Ok(Self {
            seq,
            ts_utc,
            record_count,
            compacted_segments,
            state_hash,
        })
    }
}

/// Fsynced append-only journal store with segment compaction and snapshot checkpointing.
#[derive(Debug)]
pub struct JournalStore {
    root: PathBuf,
    records_dir: PathBuf,
    segments_dir: PathBuf,
    snapshot_path: PathBuf,
    config: JournalConfig,
    last_seq: u64,
    record_count: u64,
    state_hash: u64,
    pending_records: usize,
    pending_bytes: u64,
}

impl JournalStore {
    /// Open or initialize a [`JournalStore`] rooted at `root`.
    pub fn open(root: impl AsRef<Path>, config: JournalConfig) -> io::Result<Self> {
        let root = root.as_ref().to_path_buf();
        let records_dir = root.join("records");
        let segments_dir = root.join("segments");
        let snapshot_path = root.join("snapshot.json");

        fs::create_dir_all(&records_dir)?;
        fs::create_dir_all(&segments_dir)?;

        let mut store = Self {
            root,
            records_dir,
            segments_dir,
            snapshot_path,
            config,
            last_seq: 0,
            record_count: 0,
            state_hash: FNV_OFFSET_BASIS,
            pending_records: 0,
            pending_bytes: 0,
        };

        store.recover_state()?;
        Ok(store)
    }

    /// Root directory of this journal store.
    pub fn root(&self) -> &Path {
        &self.root
    }

    /// Last assigned monotonic sequence number (`0` if empty).
    pub fn last_seq(&self) -> u64 {
        self.last_seq
    }

    /// Current deterministic FNV-1a 64-bit state digest hex string.
    pub fn state_hash_hex(&self) -> String {
        format!("{:016x}", self.state_hash)
    }

    /// Append a new record with atomic write + `fsync` + rename.
    ///
    /// Automatically compacts loose records when segment thresholds are reached and
    /// writes `snapshot.json` when `seq % checkpoint_interval == 0`.
    pub fn append(
        &mut self,
        kind: impl Into<String>,
        payload: impl Into<String>,
    ) -> io::Result<JournalRecord> {
        let seq = self.last_seq + 1;
        let record = JournalRecord {
            seq,
            ts_utc: now_utc_iso8601(),
            kind: kind.into(),
            payload: payload.into(),
        };

        let mut line = record.to_json_line();
        line.push('\n');
        let bytes = line.as_bytes();

        let target = self.records_dir.join(format!("{:020}.json", seq));
        atomic_write_fsync(&target, bytes)?;

        self.last_seq = seq;
        self.record_count += 1;
        self.state_hash = fnv1a_update(self.state_hash, bytes);
        self.pending_records += 1;
        self.pending_bytes += bytes.len() as u64;

        if self.should_compact() {
            self.compact_pending_records()?;
        }

        if self.config.checkpoint_interval > 0 && seq % self.config.checkpoint_interval == 0 {
            self.write_snapshot()?;
        }

        Ok(record)
    }

    /// Fold all loose record files in `records/` into a single `<first>-<last>.jsonl`
    /// segment file in `segments/`, fsyncing the segment before deleting the folded files.
    pub fn compact_pending_records(&mut self) -> io::Result<Option<PathBuf>> {
        let loose = list_loose_record_files(&self.records_dir)?;
        if loose.is_empty() {
            self.pending_records = 0;
            self.pending_bytes = 0;
            return Ok(None);
        }

        let first_seq = loose.first().unwrap().0;
        let last_seq = loose.last().unwrap().0;
        let segment_name = format!("{:020}-{:020}.jsonl", first_seq, last_seq);
        let segment_path = self.segments_dir.join(segment_name);

        let mut buf = Vec::new();
        for (_, path) in &loose {
            let content = fs::read(path)?;
            buf.extend_from_slice(&content);
            if !content.ends_with(b"\n") {
                buf.push(b'\n');
            }
        }

        atomic_write_fsync(&segment_path, &buf)?;

        for (_, path) in &loose {
            fs::remove_file(path)?;
        }

        self.pending_records = 0;
        self.pending_bytes = 0;
        Ok(Some(segment_path))
    }

    /// Write `snapshot.json` atomically for the current journal state.
    pub fn write_snapshot(&self) -> io::Result<Snapshot> {
        let segments = list_segment_files(&self.segments_dir)?;
        let snapshot = Snapshot {
            seq: self.last_seq,
            ts_utc: now_utc_iso8601(),
            record_count: self.record_count,
            compacted_segments: segments.len(),
            state_hash: self.state_hash_hex(),
        };

        atomic_write_fsync(&self.snapshot_path, snapshot.to_json().as_bytes())?;
        Ok(snapshot)
    }

    /// Load `snapshot.json` if present.
    pub fn load_snapshot(&self) -> io::Result<Option<Snapshot>> {
        if !self.snapshot_path.exists() {
            return Ok(None);
        }
        let text = fs::read_to_string(&self.snapshot_path)?;
        Ok(Some(Snapshot::from_json(&text)?))
    }

    /// Load `snapshot.json` (if present) and replay only records with `seq > snapshot.seq`.
    ///
    /// Compacted segments whose `last_seq <= snapshot.seq` are skipped entirely without
    /// reading their contents.
    pub fn replay_from_snapshot(&self) -> io::Result<(Option<Snapshot>, Vec<JournalRecord>)> {
        let snapshot = self.load_snapshot()?;
        let floor_seq = snapshot.as_ref().map(|s| s.seq).unwrap_or(0);
        let records = self.read_records_after(floor_seq)?;
        Ok((snapshot, records))
    }

    /// Replay every record in the store in monotonic `seq` order.
    pub fn replay_all(&self) -> io::Result<Vec<JournalRecord>> {
        self.read_records_after(0)
    }

    /// Return the list of compacted segment paths currently on disk.
    pub fn list_segments(&self) -> io::Result<Vec<PathBuf>> {
        Ok(list_segment_files(&self.segments_dir)?
            .into_iter()
            .map(|(_, _, p)| p)
            .collect())
    }

    /// Return the list of loose (uncompacted) record file paths currently on disk.
    pub fn list_loose_records(&self) -> io::Result<Vec<PathBuf>> {
        Ok(list_loose_record_files(&self.records_dir)?
            .into_iter()
            .map(|(_, p)| p)
            .collect())
    }

    fn should_compact(&self) -> bool {
        (self.config.max_records_per_segment > 0
            && self.pending_records >= self.config.max_records_per_segment)
            || (self.config.max_bytes_per_segment > 0
                && self.pending_bytes >= self.config.max_bytes_per_segment)
    }

    fn recover_state(&mut self) -> io::Result<()> {
        // Recover baseline from snapshot if present, then fold delta records.
        let (snap, delta) = self.replay_from_snapshot()?;
        if let Some(s) = snap {
            self.last_seq = s.seq;
            self.record_count = s.record_count;
            self.state_hash = u64::from_str_radix(&s.state_hash, 16).unwrap_or(FNV_OFFSET_BASIS);
        }

        for rec in delta {
            let mut line = rec.to_json_line();
            line.push('\n');
            if rec.seq > self.last_seq {
                self.last_seq = rec.seq;
            }
            self.record_count += 1;
            self.state_hash = fnv1a_update(self.state_hash, line.as_bytes());
        }

        // Measure currently pending loose records.
        let loose = list_loose_record_files(&self.records_dir)?;
        self.pending_records = loose.len();
        let mut bytes = 0u64;
        for (_, path) in &loose {
            bytes += fs::metadata(path)?.len();
        }
        self.pending_bytes = bytes;
        Ok(())
    }

    fn read_records_after(&self, floor_seq: u64) -> io::Result<Vec<JournalRecord>> {
        let mut out = Vec::new();

        for (_, last_seq, path) in list_segment_files(&self.segments_dir)? {
            if last_seq <= floor_seq {
                continue;
            }
            let file = File::open(&path)?;
            let reader = BufReader::new(file);
            for line_res in reader.lines() {
                let line = line_res?;
                if line.trim().is_empty() {
                    continue;
                }
                let rec = JournalRecord::from_json_line(&line)?;
                if rec.seq > floor_seq {
                    out.push(rec);
                }
            }
        }

        for (seq, path) in list_loose_record_files(&self.records_dir)? {
            if seq <= floor_seq {
                continue;
            }
            let content = fs::read_to_string(&path)?;
            let rec = JournalRecord::from_json_line(&content)?;
            if rec.seq > floor_seq {
                out.push(rec);
            }
        }

        out.sort_by_key(|r| r.seq);
        Ok(out)
    }
}

/// Atomically write `data` to `target` using a sibling temp file, `sync_all()`, and `fs::rename()`.
fn atomic_write_fsync(target: &Path, data: &[u8]) -> io::Result<()> {
    let parent = target.parent().ok_or_else(|| {
        io::Error::new(io::ErrorKind::InvalidInput, "target path has no parent dir")
    })?;
    let file_name = target
        .file_name()
        .and_then(|n| n.to_str())
        .ok_or_else(|| io::Error::new(io::ErrorKind::InvalidInput, "invalid target file name"))?;

    let tmp_path = parent.join(format!(".{}.tmp.{}", file_name, std::process::id()));

    {
        let mut f = OpenOptions::new()
            .write(true)
            .create(true)
            .truncate(true)
            .open(&tmp_path)?;
        f.write_all(data)?;
        f.sync_all()?;
    }

    // On Windows, fs::rename replaces an existing target on NTFS (MoveFileExW with MOVEFILE_REPLACE_EXISTING).
    // If a transient lock occurs or target exists on non-replacing FS, fall back cleanly.
    if let Err(err) = fs::rename(&tmp_path, target) {
        if target.exists() {
            fs::remove_file(target)?;
            fs::rename(&tmp_path, target)?;
        } else {
            let _ = fs::remove_file(&tmp_path);
            return Err(err);
        }
    }

    Ok(())
}

/// List loose record files `<seq>.json` sorted by ascending `seq`.
fn list_loose_record_files(dir: &Path) -> io::Result<Vec<(u64, PathBuf)>> {
    let mut items = Vec::new();
    for entry in fs::read_dir(dir)? {
        let entry = entry?;
        let path = entry.path();
        if !path.is_file() {
            continue;
        }
        let Some(name) = path.file_name().and_then(|n| n.to_str()) else {
            continue;
        };
        if name.starts_with('.') || !name.ends_with(".json") {
            continue;
        }
        let stem = &name[..name.len() - 5];
        if let Ok(seq) = stem.parse::<u64>() {
            items.push((seq, path));
        }
    }
    items.sort_by_key(|(seq, _)| *seq);
    Ok(items)
}

/// List compacted segment files `<first>-<last>.jsonl` sorted by `(first, last)`.
fn list_segment_files(dir: &Path) -> io::Result<Vec<(u64, u64, PathBuf)>> {
    let mut items = Vec::new();
    for entry in fs::read_dir(dir)? {
        let entry = entry?;
        let path = entry.path();
        if !path.is_file() {
            continue;
        }
        let Some(name) = path.file_name().and_then(|n| n.to_str()) else {
            continue;
        };
        if name.starts_with('.') || !name.ends_with(".jsonl") {
            continue;
        }
        let stem = &name[..name.len() - 6];
        if let Some((a, b)) = stem.split_once('-') {
            if let (Ok(first), Ok(last)) = (a.parse::<u64>(), b.parse::<u64>()) {
                items.push((first, last, path));
            }
        }
    }
    items.sort_by_key(|(first, last, _)| (*first, *last));
    Ok(items)
}

fn fnv1a_update(mut hash: u64, bytes: &[u8]) -> u64 {
    for &b in bytes {
        hash ^= b as u64;
        hash = hash.wrapping_mul(FNV_PRIME);
    }
    hash
}

/// Format current UTC wall-clock time as ISO-8601 (`YYYY-MM-DDTHH:MM:SS.mmmZ`) using pure stdlib.
fn now_utc_iso8601() -> String {
    let dur = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default();
    let total_secs = dur.as_secs() as i64;
    let millis = dur.subsec_millis();

    let days = total_secs.div_euclid(86_400);
    let secs_of_day = total_secs.rem_euclid(86_400);
    let hour = secs_of_day / 3_600;
    let minute = (secs_of_day % 3_600) / 60;
    let second = secs_of_day % 60;

    // Howard Hinnant's civil-from-days algorithm (Gregorian calendar).
    let z = days + 719_468;
    let era = if z >= 0 { z } else { z - 146_096 } / 146_097;
    let doe = (z - era * 146_097) as u64;
    let yoe = (doe - doe / 1_460 + doe / 36_524 - doe / 146_096) / 365;
    let y = (yoe as i64) + era * 400;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = doy - (153 * mp + 2) / 5 + 1;
    let m = if mp < 10 { mp + 3 } else { mp - 9 };
    let year = y + if m <= 2 { 1 } else { 0 };

    format!(
        "{:04}-{:02}-{:02}T{:02}:{:02}:{:02}.{:03}Z",
        year, m, d, hour, minute, second, millis
    )
}

fn json_escape(input: &str) -> String {
    let mut out = String::with_capacity(input.len() + 8);
    for ch in input.chars() {
        match ch {
            '"' => out.push_str("\\\""),
            '\\' => out.push_str("\\\\"),
            '\n' => out.push_str("\\n"),
            '\r' => out.push_str("\\r"),
            '\t' => out.push_str("\\t"),
            '\x08' => out.push_str("\\b"),
            '\x0c' => out.push_str("\\f"),
            c if (c as u32) < 0x20 => {
                out.push_str(&format!("\\u{:04x}", c as u32));
            }
            c => out.push(c),
        }
    }
    out
}

fn find_json_field_value_start<'a>(json: &'a str, key: &str) -> io::Result<&'a str> {
    let needle = format!("\"{}\"", key);
    let bytes = json.as_bytes();
    let mut i = 0;
    let mut in_string = false;
    let mut escaped = false;

    while i < bytes.len() {
        let b = bytes[i];
        if in_string {
            if escaped {
                escaped = false;
            } else if b == b'\\' {
                escaped = true;
            } else if b == b'"' {
                in_string = false;
            }
            i += 1;
            continue;
        }

        if b == b'"' {
            if json[i..].starts_with(&needle) {
                let after_key = &json[i + needle.len()..];
                let trimmed = after_key.trim_start();
                if let Some(rest) = trimmed.strip_prefix(':') {
                    return Ok(rest.trim_start());
                }
            }
            in_string = true;
        }
        i += 1;
    }

    Err(io::Error::new(
        io::ErrorKind::InvalidData,
        format!("missing JSON field '{}'", key),
    ))
}

fn parse_json_u64(json: &str, key: &str) -> io::Result<u64> {
    let rest = find_json_field_value_start(json, key)?;
    let digits: String = rest.chars().take_while(|c| c.is_ascii_digit()).collect();
    digits.parse::<u64>().map_err(|e| {
        io::Error::new(
            io::ErrorKind::InvalidData,
            format!("invalid u64 for '{}': {}", key, e),
        )
    })
}

fn parse_json_string(json: &str, key: &str) -> io::Result<String> {
    let rest = find_json_field_value_start(json, key)?;
    let mut chars = rest.chars();
    if chars.next() != Some('"') {
        return Err(io::Error::new(
            io::ErrorKind::InvalidData,
            format!("expected string for '{}'", key),
        ));
    }

    let mut out = String::new();
    while let Some(ch) = chars.next() {
        match ch {
            '"' => return Ok(out),
            '\\' => {
                let esc = chars.next().ok_or_else(|| {
                    io::Error::new(io::ErrorKind::InvalidData, "unterminated JSON escape")
                })?;
                match esc {
                    '"' => out.push('"'),
                    '\\' => out.push('\\'),
                    '/' => out.push('/'),
                    'n' => out.push('\n'),
                    'r' => out.push('\r'),
                    't' => out.push('\t'),
                    'b' => out.push('\x08'),
                    'f' => out.push('\x0c'),
                    'u' => {
                        let hex: String = chars.by_ref().take(4).collect();
                        let code = u32::from_str_radix(&hex, 16).map_err(|_| {
                            io::Error::new(io::ErrorKind::InvalidData, "invalid \\uXXXX escape")
                        })?;
                        if let Some(decoded) = char::from_u32(code) {
                            out.push(decoded);
                        }
                    }
                    other => out.push(other),
                }
            }
            c => out.push(c),
        }
    }

    Err(io::Error::new(
        io::ErrorKind::InvalidData,
        format!("unterminated JSON string for '{}'", key),
    ))
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::atomic::{AtomicU64, Ordering};

    static TEST_COUNTER: AtomicU64 = AtomicU64::new(0);

    fn temp_journal_dir(label: &str) -> PathBuf {
        let id = TEST_COUNTER.fetch_add(1, Ordering::Relaxed);
        let dir = std::env::temp_dir().join(format!(
            "camelot_journal_{}_{}_{}",
            label,
            std::process::id(),
            id
        ));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        dir
    }

    #[test]
    fn test_fsync_append_and_reopen() {
        let dir = temp_journal_dir("append_reopen");
        let cfg = JournalConfig {
            checkpoint_interval: 100,
            max_records_per_segment: 100,
            max_bytes_per_segment: 1024 * 1024,
        };

        let mut store = JournalStore::open(&dir, cfg.clone()).unwrap();
        let r1 = store
            .append("crystal.emit", "{\"id\":\"vkg_01\",\"note\":\"line1\\nline2\"}")
            .unwrap();
        let r2 = store.append("knight.sync", "SIR_HELIOS -> WORLDTREE").unwrap();

        assert_eq!(r1.seq, 1);
        assert_eq!(r2.seq, 2);
        assert_eq!(store.list_loose_records().unwrap().len(), 2);
        let hash_before = store.state_hash_hex();
        drop(store);

        // Reopen from disk and verify continuity and lossless JSON round-trip.
        let mut reopened = JournalStore::open(&dir, cfg).unwrap();
        assert_eq!(reopened.last_seq(), 2);
        assert_eq!(reopened.state_hash_hex(), hash_before);

        let r3 = reopened.append("gate.pass", "ANYA_OK").unwrap();
        assert_eq!(r3.seq, 3);

        let all = reopened.replay_all().unwrap();
        assert_eq!(all.len(), 3);
        assert_eq!(all[0].payload, "{\"id\":\"vkg_01\",\"note\":\"line1\\nline2\"}");
        assert_eq!(all[1].kind, "knight.sync");
        assert_eq!(all[2].seq, 3);

        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn test_compaction_and_file_cleanup() {
        let dir = temp_journal_dir("compaction_count");
        let cfg = JournalConfig {
            checkpoint_interval: 100,
            max_records_per_segment: 4,
            max_bytes_per_segment: 8 * 1024 * 1024,
        };

        let mut store = JournalStore::open(&dir, cfg).unwrap();
        for i in 1..=10 {
            store
                .append("event", format!("payload_{}", i))
                .unwrap();
        }

        // 10 records with max_records_per_segment = 4 => 2 segments (1-4, 5-8) + 2 loose files (9, 10).
        let segments = store.list_segments().unwrap();
        let loose = store.list_loose_records().unwrap();
        assert_eq!(segments.len(), 2);
        assert_eq!(loose.len(), 2);

        let seg0_name = segments[0].file_name().unwrap().to_str().unwrap();
        let seg1_name = segments[1].file_name().unwrap().to_str().unwrap();
        assert_eq!(seg0_name, "00000000000000000001-00000000000000000004.jsonl");
        assert_eq!(seg1_name, "00000000000000000005-00000000000000000008.jsonl");

        let all = store.replay_all().unwrap();
        assert_eq!(all.len(), 10);
        for (idx, rec) in all.iter().enumerate() {
            assert_eq!(rec.seq, (idx + 1) as u64);
            assert_eq!(rec.payload, format!("payload_{}", idx + 1));
        }

        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn test_byte_threshold_compaction() {
        let dir = temp_journal_dir("compaction_bytes");
        let cfg = JournalConfig {
            checkpoint_interval: 100,
            max_records_per_segment: 1_024,
            max_bytes_per_segment: 300,
        };

        let mut store = JournalStore::open(&dir, cfg).unwrap();
        let big_payload = "X".repeat(120);
        // Each record is ~195 bytes; 2 records cross 300 bytes and trigger compaction.
        store.append("blob", big_payload.clone()).unwrap();
        assert_eq!(store.list_segments().unwrap().len(), 0);
        assert_eq!(store.list_loose_records().unwrap().len(), 1);

        store.append("blob", big_payload.clone()).unwrap();
        assert_eq!(store.list_segments().unwrap().len(), 1);
        assert_eq!(store.list_loose_records().unwrap().len(), 0);

        store.append("blob", big_payload).unwrap();
        assert_eq!(store.list_segments().unwrap().len(), 1);
        assert_eq!(store.list_loose_records().unwrap().len(), 1);
        assert_eq!(store.replay_all().unwrap().len(), 3);

        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn test_incremental_snapshot_replay() {
        let dir = temp_journal_dir("snapshot_replay");
        let cfg = JournalConfig {
            checkpoint_interval: 5,
            max_records_per_segment: 4,
            max_bytes_per_segment: 8 * 1024 * 1024,
        };

        let mut store = JournalStore::open(&dir, cfg.clone()).unwrap();
        for i in 1..=8 {
            store
                .append("telemetry", format!("tick_{}", i))
                .unwrap();
        }

        // Snapshot should have fired automatically at seq == 5.
        let (snap_opt, delta) = store.replay_from_snapshot().unwrap();
        let snap = snap_opt.expect("snapshot.json must exist at seq 5");
        assert_eq!(snap.seq, 5);
        assert_eq!(snap.record_count, 5);
        assert_eq!(snap.compacted_segments, 1);

        // Only records 6, 7, 8 should be replayed.
        let seqs: Vec<u64> = delta.iter().map(|r| r.seq).collect();
        assert_eq!(seqs, vec![6, 7, 8]);

        // Reopen store and verify state hash matches full replay after snapshot + delta.
        let reopened = JournalStore::open(&dir, cfg).unwrap();
        assert_eq!(reopened.last_seq(), 8);
        assert_eq!(reopened.state_hash_hex(), store.state_hash_hex());

        let _ = fs::remove_dir_all(&dir);
    }
}
