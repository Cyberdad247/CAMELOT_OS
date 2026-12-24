use chrono::Utc;
use serde::{Deserialize, Serialize};
use std::collections::BTreeSet;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};

static ID_COUNTER: AtomicU64 = AtomicU64::new(0);

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum BudgetMode {
    Observe,
    Warn,
    Cap,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum EntryStatus {
    Estimated,
    Reserved,
    Completed,
    Failed,
    Refunded,
}

#[derive(Debug)]
pub enum CostError {
    BudgetExceeded(String),
    ApprovalRequired(String),
    InvalidState(String),
    NotFound(String),
    Io(std::io::Error),
}

impl std::fmt::Display for CostError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            CostError::BudgetExceeded(m)
            | CostError::ApprovalRequired(m)
            | CostError::InvalidState(m)
            | CostError::NotFound(m) => write!(f, "{m}"),
            CostError::Io(e) => write!(f, "io error: {e}"),
        }
    }
}

impl std::error::Error for CostError {}

impl From<std::io::Error> for CostError {
    fn from(value: std::io::Error) -> Self {
        CostError::Io(value)
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CostTrackerConfig {
    pub budget_total_usd: f64,
    pub reserve_pct: f64,
    pub single_action_approval_usd: f64,
    pub require_approval_for_new_paid_tool: bool,
    pub mode: BudgetMode,
}

impl Default for CostTrackerConfig {
    fn default() -> Self {
        Self {
            budget_total_usd: 10.0,
            reserve_pct: 0.10,
            single_action_approval_usd: 0.50,
            require_approval_for_new_paid_tool: true,
            mode: BudgetMode::Warn,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CostEntry {
    pub id: String,
    pub tool: String,
    pub operation: String,
    pub status: EntryStatus,
    pub estimated_usd: f64,
    pub reserved_usd: f64,
    pub actual_usd: f64,
    pub timestamp: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub budget_warning: Option<bool>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub budget_warning_message: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct CostSnapshot {
    pub total_spent_usd: f64,
    pub total_reserved_usd: f64,
    pub budget_remaining_usd: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
struct PersistedCostLog {
    version: String,
    budget_total_usd: f64,
    budget_reserved_usd: f64,
    budget_spent_usd: f64,
    approved_tools: Vec<String>,
    entries: Vec<CostEntry>,
}

#[derive(Debug, Clone)]
pub struct CostTracker {
    pub config: CostTrackerConfig,
    pub cost_log_path: Option<PathBuf>,
    pub entries: Vec<CostEntry>,
    approved_tools: BTreeSet<String>,
}

fn round4(value: f64) -> f64 {
    (value * 10_000.0).round() / 10_000.0
}

fn now_iso() -> String {
    Utc::now().to_rfc3339()
}

fn new_id() -> String {
    let seq = ID_COUNTER.fetch_add(1, Ordering::Relaxed);
    let nanos = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_nanos() as u64)
        .unwrap_or(0);
    format!("{:012x}", nanos.wrapping_add(seq))
        .chars()
        .rev()
        .take(12)
        .collect::<String>()
        .chars()
        .rev()
        .collect()
}

impl CostTracker {
    pub fn new(config: CostTrackerConfig, cost_log_path: Option<PathBuf>) -> Result<Self, CostError> {
        let mut tracker = Self {
            config,
            cost_log_path,
            entries: Vec::new(),
            approved_tools: BTreeSet::new(),
        };
        if let Some(path) = tracker.cost_log_path.clone() {
            if path.exists() {
                tracker.load(&path)?;
            }
        }
        Ok(tracker)
    }

    fn load(&mut self, path: &Path) -> Result<(), CostError> {
        let raw = std::fs::read_to_string(path)?;
        let data: PersistedCostLog = serde_json::from_str(&raw)
            .map_err(|e| CostError::InvalidState(format!("invalid cost log: {e}")))?;
        self.entries = data.entries;
        self.config.budget_total_usd = data.budget_total_usd;
        self.approved_tools = data.approved_tools.into_iter().collect();
        Ok(())
    }

    fn save(&self) -> Result<(), CostError> {
        let Some(path) = &self.cost_log_path else {
            return Ok(());
        };
        let data = PersistedCostLog {
            version: "1.0".into(),
            budget_total_usd: self.config.budget_total_usd,
            budget_reserved_usd: round4(self.budget_reserved_usd()),
            budget_spent_usd: round4(self.budget_spent_usd()),
            approved_tools: self.approved_tools.iter().cloned().collect(),
            entries: self.entries.clone(),
        };
        if let Some(parent) = path.parent() {
            std::fs::create_dir_all(parent)?;
        }
        std::fs::write(path, serde_json::to_string_pretty(&data).unwrap_or_default())?;
        Ok(())
    }

    pub fn budget_reserved_usd(&self) -> f64 {
        self.entries
            .iter()
            .filter(|e| e.status == EntryStatus::Reserved)
            .map(|e| e.reserved_usd)
            .sum()
    }

    pub fn budget_spent_usd(&self) -> f64 {
        self.entries
            .iter()
            .filter(|e| matches!(e.status, EntryStatus::Completed | EntryStatus::Failed))
            .map(|e| e.actual_usd)
            .sum()
    }

    pub fn budget_remaining_usd(&self) -> f64 {
        self.config.budget_total_usd - self.budget_spent_usd() - self.budget_reserved_usd()
    }

    pub fn usable_budget_usd(&self) -> f64 {
        let holdback = self.config.budget_total_usd * self.config.reserve_pct;
        (self.budget_remaining_usd() - holdback).max(0.0)
    }

    pub fn cost_snapshot(&self) -> CostSnapshot {
        CostSnapshot {
            total_spent_usd: round4(self.budget_spent_usd()),
            total_reserved_usd: round4(self.budget_reserved_usd()),
            budget_remaining_usd: round4(self.budget_remaining_usd()),
        }
    }

    pub fn estimate(&mut self, tool: &str, operation: &str, estimated_usd: f64) -> Result<String, CostError> {
        let entry_id = new_id();
        self.entries.push(CostEntry {
            id: entry_id.clone(),
            tool: tool.into(),
            operation: operation.into(),
            status: EntryStatus::Estimated,
            estimated_usd: round4(estimated_usd),
            reserved_usd: 0.0,
            actual_usd: 0.0,
            timestamp: now_iso(),
            budget_warning: None,
            budget_warning_message: None,
        });
        self.save()?;
        Ok(entry_id)
    }

    fn find_index(&self, entry_id: &str) -> Result<usize, CostError> {
        self.entries
            .iter()
            .position(|e| e.id == entry_id)
            .ok_or_else(|| CostError::NotFound(format!("Cost entry {entry_id:?} not found")))
    }

    fn require_status(
        entry: &CostEntry,
        expected: EntryStatus,
        operation: &str,
    ) -> Result<(), CostError> {
        if entry.status != expected {
            return Err(CostError::InvalidState(format!(
                "Cannot {operation} cost entry {:?} with status {:?}; expected {:?}",
                entry.id, entry.status, expected
            )));
        }
        Ok(())
    }

    pub fn reserve(&mut self, entry_id: &str) -> Result<(), CostError> {
        let idx = self.find_index(entry_id)?;
        {
            let entry = &self.entries[idx];
            Self::require_status(entry, EntryStatus::Estimated, "reserve")?;
        }
        let estimated = self.entries[idx].estimated_usd;
        let tool = self.entries[idx].tool.clone();
        let mode = self.config.mode;

        if estimated > self.config.single_action_approval_usd && mode != BudgetMode::Observe {
            return Err(CostError::ApprovalRequired(format!(
                "Action costs ${:.2}, exceeds single-action threshold ${:.2}",
                estimated, self.config.single_action_approval_usd
            )));
        }
        if self.config.require_approval_for_new_paid_tool
            && estimated > 0.0
            && !self.approved_tools.contains(&tool)
            && mode != BudgetMode::Observe
        {
            return Err(CostError::ApprovalRequired(format!(
                "First paid use of tool {tool:?} requires approval"
            )));
        }

        let usable = self.usable_budget_usd();
        let mut warning: Option<String> = None;
        if estimated > usable {
            let message = format!(
                "Reservation of ${:.2} exceeds usable budget ${:.2}",
                estimated, usable
            );
            if mode == BudgetMode::Cap {
                return Err(CostError::BudgetExceeded(message));
            }
            if mode == BudgetMode::Warn {
                warning = Some(message);
            }
        }

        let entry = &mut self.entries[idx];
        entry.status = EntryStatus::Reserved;
        entry.reserved_usd = estimated;
        entry.timestamp = now_iso();
        if let Some(message) = warning {
            entry.budget_warning = Some(true);
            entry.budget_warning_message = Some(message);
        }
        self.save()
    }

    pub fn approve_tool(&mut self, tool: &str) -> Result<(), CostError> {
        self.approved_tools.insert(tool.to_string());
        self.save()
    }

    pub fn reconcile(&mut self, entry_id: &str, actual_usd: f64, success: bool) -> Result<(), CostError> {
        let idx = self.find_index(entry_id)?;
        {
            let entry = &self.entries[idx];
            Self::require_status(entry, EntryStatus::Reserved, "reconcile")?;
        }
        let entry = &mut self.entries[idx];
        entry.status = if success {
            EntryStatus::Completed
        } else {
            EntryStatus::Failed
        };
        entry.actual_usd = round4(actual_usd);
        entry.reserved_usd = 0.0;
        entry.timestamp = now_iso();
        self.save()
    }

    pub fn refund(&mut self, entry_id: &str) -> Result<(), CostError> {
        let idx = self.find_index(entry_id)?;
        {
            let entry = &self.entries[idx];
            Self::require_status(entry, EntryStatus::Reserved, "refund")?;
        }
        let entry = &mut self.entries[idx];
        entry.status = EntryStatus::Refunded;
        entry.reserved_usd = 0.0;
        entry.timestamp = now_iso();
        self.save()
    }
}
