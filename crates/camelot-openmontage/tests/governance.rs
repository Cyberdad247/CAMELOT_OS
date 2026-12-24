use camelot_openmontage::{
    check_extension_permitted, get_next_stage, get_stage_human_approval_default, get_stage_order,
    init_project, load_pipeline, read_checkpoint, write_checkpoint, BudgetMode, CostError,
    CostTracker, CostTrackerConfig, EntryStatus, WriteOptions,
};
use serde_json::{json, Map, Value};
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};

static DIR_SEQ: AtomicU64 = AtomicU64::new(0);

struct TempDir(PathBuf);

impl TempDir {
    fn new(tag: &str) -> Self {
        let seq = DIR_SEQ.fetch_add(1, Ordering::Relaxed);
        let path = std::env::temp_dir().join(format!(
            "camelot-openmontage-{tag}-{}-{seq}",
            std::process::id()
        ));
        fs::create_dir_all(&path).unwrap();
        TempDir(path)
    }
    fn path(&self) -> &Path {
        &self.0
    }
}

impl Drop for TempDir {
    fn drop(&mut self) {
        let _ = fs::remove_dir_all(&self.0);
    }
}

const SMOKE_MANIFEST: &str = r#"
name: framework-smoke
version: "1.0"
description: Minimal pipeline manifest used to exercise the Phase 0 framework contracts.
category: custom
stability: beta
default_checkpoint_policy: guided
stages:
  - name: research
    produces:
      - research_brief
    tools_available: []
    checkpoint_required: true
    human_approval_default: true
    success_criteria:
      - Produces a schema-valid research_brief artifact
  - name: script
    required_artifacts_in:
      - research_brief
    produces:
      - script
    tools_available: []
    checkpoint_required: true
    human_approval_default: true
    success_criteria:
      - Produces a schema-valid script artifact
"#;

fn setup(tag: &str) -> (TempDir, PathBuf, PathBuf) {
    let dir = TempDir::new(tag);
    let defs = dir.path().join("pipeline_defs");
    let projects = dir.path().join("projects");
    fs::create_dir_all(&defs).unwrap();
    fs::create_dir_all(&projects).unwrap();
    fs::write(defs.join("framework-smoke.yaml"), SMOKE_MANIFEST).unwrap();
    (dir, defs, projects)
}

fn opts(defs: &Path) -> WriteOptions {
    WriteOptions {
        pipeline_type: Some("framework-smoke".into()),
        pipeline_defs_dir: defs.to_path_buf(),
        ..WriteOptions::default()
    }
}

fn research_artifact() -> Map<String, Value> {
    let mut artifacts = Map::new();
    artifacts.insert("research_brief".into(), json!({"version": "1.0", "topic": "smoke"}));
    artifacts
}

fn script_artifact() -> Map<String, Value> {
    let mut artifacts = Map::new();
    artifacts.insert(
        "script".into(),
        json!({
            "version": "1.0",
            "title": "Smoke",
            "total_duration_seconds": 1,
            "sections": [{"id": "s1", "text": "One second.", "start_seconds": 0, "end_seconds": 1}]
        }),
    );
    artifacts
}

#[test]
fn manifest_loader_validates_smoke_pipeline() {
    let (_dir, defs, _projects) = setup("manifest");
    let manifest = load_pipeline(&defs, "framework-smoke").unwrap();
    assert_eq!(get_stage_order(&manifest), vec!["research", "script"]);
    assert_eq!(get_stage_human_approval_default(&manifest, "research"), Some(true));
    assert_eq!(get_stage_human_approval_default(&manifest, "missing"), None);
    // Extensions default to false (matching pipeline_loader.py).
    assert!(check_extension_permitted(&manifest, "custom_scripts").is_err());
    assert!(load_pipeline(&defs, "does-not-exist").is_err());
    assert!(load_pipeline(&defs, "../escape").is_err());
}

#[test]
fn gate_violation_blocks_unapproved_completion() {
    let (_dir, defs, projects) = setup("gate");
    init_project(&projects, "run", "Run", "framework-smoke", None, None, None).unwrap();
    let err = write_checkpoint(
        &projects,
        "run",
        "research",
        "completed",
        research_artifact(),
        opts(&defs),
    )
    .unwrap_err()
    .to_string();
    assert!(err.contains("GATE VIOLATION"), "unexpected error: {err}");

    // awaiting_human is allowed and records the gate requirement.
    let path = write_checkpoint(
        &projects,
        "run",
        "research",
        "awaiting_human",
        research_artifact(),
        opts(&defs),
    )
    .unwrap();
    let saved: Value = serde_json::from_str(&fs::read_to_string(path).unwrap()).unwrap();
    assert_eq!(saved["status"], "awaiting_human");
    assert_eq!(saved["human_approval_required"], true);
}

#[test]
fn later_stage_cannot_skip_missing_predecessor() {
    let (_dir, defs, projects) = setup("prereq");
    init_project(&projects, "run", "Run", "framework-smoke", None, None, None).unwrap();
    let mut o = opts(&defs);
    o.human_approved = true;
    let err = write_checkpoint(&projects, "run", "script", "completed", script_artifact(), o)
        .unwrap_err()
        .to_string();
    assert!(err.contains("PREREQUISITE VIOLATION"), "unexpected error: {err}");
}

#[test]
fn prerequisite_chain_advances_after_approval() {
    let (_dir, defs, projects) = setup("chain");
    init_project(&projects, "run", "Run", "framework-smoke", None, None, None).unwrap();
    let mut approve = opts(&defs);
    approve.human_approved = true;
    write_checkpoint(&projects, "run", "research", "completed", research_artifact(), approve.clone())
        .unwrap();
    let next = get_next_stage(&projects, "run", Some("framework-smoke"), &defs).unwrap();
    assert_eq!(next.as_deref(), Some("script"));
    write_checkpoint(&projects, "run", "script", "completed", script_artifact(), approve).unwrap();
    let next = get_next_stage(&projects, "run", Some("framework-smoke"), &defs).unwrap();
    assert_eq!(next, None);
    let cp = read_checkpoint(&projects, "run", "script", &defs).unwrap().unwrap();
    assert_eq!(cp.status, "completed");
}

#[test]
fn in_progress_heartbeat_is_allowed() {
    let (_dir, defs, projects) = setup("heartbeat");
    init_project(&projects, "run", "Run", "framework-smoke", None, None, None).unwrap();
    write_checkpoint(&projects, "run", "script", "in_progress", Map::new(), opts(&defs)).unwrap();
}

#[test]
fn unapproved_completed_predecessor_blocks_advance() {
    let (_dir, defs, projects) = setup("unapproved");
    let project_dir = init_project(&projects, "run", "Run", "framework-smoke", None, None, None).unwrap();
    let path = write_checkpoint(
        &projects,
        "run",
        "research",
        "awaiting_human",
        research_artifact(),
        opts(&defs),
    )
    .unwrap();
    let mut cp: Value = serde_json::from_str(&fs::read_to_string(&path).unwrap()).unwrap();
    cp["status"] = json!("completed");
    cp["human_approved"] = json!(false);
    fs::write(&path, serde_json::to_string_pretty(&cp).unwrap()).unwrap();
    let err = write_checkpoint(
        &projects,
        "run",
        "script",
        "completed",
        script_artifact(),
        {
            let mut o = opts(&defs);
            o.human_approved = true;
            o
        },
    )
    .unwrap_err()
    .to_string();
    assert!(err.contains("completed without required approval"), "unexpected error: {err}");
    assert!(project_dir.exists());
}

#[test]
fn cost_warn_mode_marks_over_budget_reservation_and_persists() {
    let dir = TempDir::new("cost-warn");
    let log_path = dir.path().join("cost_log.json");
    let tracker_cfg = CostTrackerConfig {
        budget_total_usd: 1.0,
        reserve_pct: 0.0,
        single_action_approval_usd: 99.0,
        require_approval_for_new_paid_tool: false,
        mode: BudgetMode::Warn,
    };
    let mut tracker = CostTracker::new(tracker_cfg, Some(log_path.clone())).unwrap();
    let id = tracker.estimate("paid_video", "generate", 2.0).unwrap();
    tracker.reserve(&id).unwrap();
    let entry = &tracker.entries[0];
    assert_eq!(entry.status, EntryStatus::Reserved);
    assert_eq!(entry.reserved_usd, 2.0);
    assert_eq!(entry.budget_warning, Some(true));
    assert!(entry
        .budget_warning_message
        .as_deref()
        .unwrap_or("")
        .contains("exceeds usable budget"));
    let persisted: Value = serde_json::from_str(&fs::read_to_string(&log_path).unwrap()).unwrap();
    assert_eq!(persisted["entries"][0]["budget_warning"], true);
}

#[test]
fn cost_tool_approvals_persist_and_lifecycle_is_strict() {
    let dir = TempDir::new("cost-lifecycle");
    let log_path = dir.path().join("cost_log.json");
    {
        let mut tracker = CostTracker::new(CostTrackerConfig::default(), Some(log_path.clone())).unwrap();
        tracker.approve_tool("paid_video").unwrap();
    }
    let mut restarted = CostTracker::new(CostTrackerConfig::default(), Some(log_path)).unwrap();
    let id = restarted.estimate("paid_video", "generate", 0.01).unwrap();
    restarted.reserve(&id).unwrap();
    assert_eq!(restarted.entries.last().unwrap().status, EntryStatus::Reserved);

    // Out-of-order operations are rejected.
    assert!(matches!(restarted.reserve(&id), Err(CostError::InvalidState(_))));
    restarted.reconcile(&id, 0.008, true).unwrap();
    assert!(matches!(restarted.refund(&id), Err(CostError::InvalidState(_))));
    assert!((restarted.budget_spent_usd() - 0.008).abs() < 1e-9);
}

#[test]
fn cost_reserve_requires_approval_and_cap_blocks() {
    let mut tracker = CostTracker::new(
        CostTrackerConfig {
            budget_total_usd: 1.0,
            reserve_pct: 0.0,
            single_action_approval_usd: 0.5,
            require_approval_for_new_paid_tool: false,
            mode: BudgetMode::Cap,
        },
        None,
    )
    .unwrap();
    let id = tracker.estimate("paid_video", "generate", 0.6).unwrap();
    assert!(matches!(tracker.reserve(&id), Err(CostError::ApprovalRequired(_))));

    let id2 = tracker.estimate("paid_video", "generate", 0.4).unwrap();
    tracker.reserve(&id2).unwrap();

    let mut cap_tracker = CostTracker::new(
        CostTrackerConfig {
            budget_total_usd: 1.0,
            reserve_pct: 0.0,
            single_action_approval_usd: 99.0,
            require_approval_for_new_paid_tool: false,
            mode: BudgetMode::Cap,
        },
        None,
    )
    .unwrap();
    let big = cap_tracker.estimate("paid_video", "generate", 2.0).unwrap();
    assert!(matches!(cap_tracker.reserve(&big), Err(CostError::BudgetExceeded(_))));
}
