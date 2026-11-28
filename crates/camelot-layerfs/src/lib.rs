// SPDX-License-Identifier: MIT
//! Camelot-OS LayerFS: Ephemeral Copy-on-Write Workspace & Content-Addressed Storage Substrate.
//!
//! Assimilated from Cyberdad247/layerfs for instantaneous, low-memory AI agent worktrees.
//! Compliant with Global Law 03 (low memory footprint <128MB RSS).

use std::collections::{HashMap, HashSet};
use std::fs;
use std::path::{Path, PathBuf};
use sha2::{Digest, Sha256};
use serde::{Deserialize, Serialize};

/// 32-byte Content-Addressed Hash (SHA-256)
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub struct ContentHash(pub String);

impl ContentHash {
    pub fn compute(data: &[u8]) -> Self {
        let mut hasher = Sha256::new();
        hasher.update(data);
        Self(hex::encode(hasher.finalize()))
    }
}

/// Content-Addressed Storage (CAS)
#[derive(Debug, Default, Clone)]
pub struct CasStore {
    chunks: HashMap<ContentHash, Vec<u8>>,
}

impl CasStore {
    pub fn new() -> Self {
        Self::default()
    }

    pub fn put(&mut self, data: &[u8]) -> ContentHash {
        let hash = ContentHash::compute(data);
        self.chunks.entry(hash.clone()).or_insert_with(|| data.to_vec());
        hash
    }

    pub fn get(&self, hash: &ContentHash) -> Option<&[u8]> {
        self.chunks.get(hash).map(|v| v.as_slice())
    }

    pub fn exists(&self, hash: &ContentHash) -> bool {
        self.chunks.contains_key(hash)
    }

    pub fn len(&self) -> usize {
        self.chunks.len()
    }

    pub fn is_empty(&self) -> bool {
        self.chunks.is_empty()
    }
}

/// Snapshot manifest describing files committed to the CAS store
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LayerSnapshot {
    pub id: String,
    pub timestamp: String,
    pub files: HashMap<String, ContentHash>,
    pub upper_bytes_written: usize,
}

/// An ephemeral Copy-on-Write (CoW) LayerFS Workspace
pub struct LayerFsWorkspace {
    pub id: String,
    pub lower_dir: PathBuf,
    pub upper_dir: PathBuf,
    pub cas_store: CasStore,
}

impl LayerFsWorkspace {
    /// Initialize a new ephemeral workspace referencing `lower_dir` without copying its files.
    pub fn init(id: &str, lower_dir: &Path, work_root: &Path) -> Result<Self, std::io::Error> {
        let upper_dir = work_root.join(format!("upper_{}", id));
        fs::create_dir_all(&upper_dir)?;

        Ok(Self {
            id: id.to_string(),
            lower_dir: lower_dir.to_path_buf(),
            upper_dir,
            cas_store: CasStore::new(),
        })
    }

    /// Read a file: checks upper layer (CoW modified) first; falls back to lower layer.
    pub fn read_file(&self, relative_path: &str) -> Result<Vec<u8>, std::io::Error> {
        let whiteout_path = self.upper_dir.join(format!(".wh.{}", relative_path));
        if whiteout_path.exists() {
            return Err(std::io::Error::new(
                std::io::ErrorKind::NotFound,
                format!("File deleted via whiteout: {}", relative_path),
            ));
        }

        let upper_file = self.upper_dir.join(relative_path);
        if upper_file.exists() {
            return fs::read(upper_file);
        }

        let lower_file = self.lower_dir.join(relative_path);
        if lower_file.exists() {
            return fs::read(lower_file);
        }

        Err(std::io::Error::new(
            std::io::ErrorKind::NotFound,
            format!("File not found in lower or upper layers: {}", relative_path),
        ))
    }

    /// Write a file: writes purely to the ephemeral upper layer (CoW), preserving lower layer.
    pub fn write_file(&mut self, relative_path: &str, data: &[u8]) -> Result<ContentHash, std::io::Error> {
        // Remove whiteout if recreating file
        let whiteout_path = self.upper_dir.join(format!(".wh.{}", relative_path));
        if whiteout_path.exists() {
            let _ = fs::remove_file(whiteout_path);
        }

        let upper_file = self.upper_dir.join(relative_path);
        if let Some(parent) = upper_file.parent() {
            fs::create_dir_all(parent)?;
        }

        fs::write(&upper_file, data)?;
        let hash = self.cas_store.put(data);
        Ok(hash)
    }

    /// Delete a file: creates a whiteout marker in the upper layer without touching the lower layer.
    pub fn delete_file(&mut self, relative_path: &str) -> Result<(), std::io::Error> {
        let upper_file = self.upper_dir.join(relative_path);
        if upper_file.exists() {
            fs::remove_file(upper_file)?;
        }

        let whiteout_path = self.upper_dir.join(format!(".wh.{}", relative_path));
        fs::write(whiteout_path, b"WHITEOUT")?;
        Ok(())
    }

    /// List all visible files across lower and upper layers (excluding whiteouts).
    pub fn list_files(&self) -> Result<Vec<String>, std::io::Error> {
        let mut files = HashSet::new();
        let mut whiteouts = HashSet::new();

        // 1. Scan upper layer
        if self.upper_dir.exists() {
            for entry in fs::read_dir(&self.upper_dir)? {
                let entry = entry?;
                let file_name = entry.file_name().to_string_lossy().to_string();
                if file_name.starts_with(".wh.") {
                    whiteouts.insert(file_name[4..].to_string());
                } else if entry.file_type()?.is_file() {
                    files.insert(file_name);
                }
            }
        }

        // 2. Scan lower layer
        if self.lower_dir.exists() {
            for entry in fs::read_dir(&self.lower_dir)? {
                let entry = entry?;
                let file_name = entry.file_name().to_string_lossy().to_string();
                if entry.file_type()?.is_file() && !whiteouts.contains(&file_name) {
                    files.insert(file_name);
                }
            }
        }

        let mut sorted: Vec<String> = files.into_iter().collect();
        sorted.sort();
        Ok(sorted)
    }

    /// Commit the current workspace into an immutable LayerSnapshot.
    pub fn commit(&self, snapshot_id: &str) -> Result<LayerSnapshot, std::io::Error> {
        let mut files = HashMap::new();
        let mut total_bytes = 0;

        for filename in self.list_files()? {
            let data = self.read_file(&filename)?;
            total_bytes += data.len();
            let hash = ContentHash::compute(&data);
            files.insert(filename, hash);
        }

        Ok(LayerSnapshot {
            id: snapshot_id.to_string(),
            timestamp: "2026-10-25T01:27:00Z".to_string(),
            files,
            upper_bytes_written: total_bytes,
        })
    }

    /// Teardown the ephemeral upper layer completely.
    pub fn teardown(self) -> Result<(), std::io::Error> {
        if self.upper_dir.exists() {
            fs::remove_dir_all(&self.upper_dir)?;
        }
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_cas_chunk_deduplication() {
        let mut cas = CasStore::new();
        let data = b"Camelot-OS Sovereign Kernel Block";
        let h1 = cas.put(data);
        let h2 = cas.put(data);

        assert_eq!(h1, h2);
        assert_eq!(cas.len(), 1);
        assert_eq!(cas.get(&h1), Some(&data[..]));
    }

    #[test]
    fn test_cow_overlay_and_whiteout() {
        let temp_dir = tempfile::tempdir().expect("Failed to create tempdir");
        let lower = temp_dir.path().join("lower");
        let work = temp_dir.path().join("work");
        fs::create_dir_all(&lower).unwrap();

        // Write initial file to lower layer
        fs::write(lower.join("base_file.txt"), b"Hello from lower base").unwrap();
        fs::write(lower.join("keep_file.txt"), b"Unchanged base file").unwrap();

        let mut ws = LayerFsWorkspace::init("agent_codex_01", &lower, &work).unwrap();

        // Verify read from lower
        let content = ws.read_file("base_file.txt").unwrap();
        assert_eq!(content, b"Hello from lower base");

        // Mutate in upper (CoW)
        let hash = ws.write_file("base_file.txt", b"Modified in upper ephemeral").unwrap();
        assert!(ws.cas_store.exists(&hash));

        // Read modified from upper
        let modified = ws.read_file("base_file.txt").unwrap();
        assert_eq!(modified, b"Modified in upper ephemeral");

        // Verify lower is physically untouched!
        let lower_raw = fs::read(lower.join("base_file.txt")).unwrap();
        assert_eq!(lower_raw, b"Hello from lower base");

        // Whiteout deletion test
        ws.delete_file("keep_file.txt").unwrap();
        assert!(ws.read_file("keep_file.txt").is_err());

        // File listing reflects overlay
        let files = ws.list_files().unwrap();
        assert_eq!(files, vec!["base_file.txt".to_string()]);

        // Commit snapshot
        let snap = ws.commit("snap_01").unwrap();
        assert_eq!(snap.files.len(), 1);

        // Teardown
        ws.teardown().unwrap();
        assert!(!work.join("upper_agent_codex_01").exists());
    }
}
