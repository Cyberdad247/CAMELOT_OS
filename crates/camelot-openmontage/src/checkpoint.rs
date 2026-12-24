use crate::pipeline::{get_stage_human_approval_default, get_stage_order, load_pipeline};
use chrono::Utc;
use serde::{Deserialize, Serialize};
use serde_json::{Map, Value};
use std::collections::BTreeSet;
use std::fs;
use std::path::{Path, PathBuf};

pub const ALL_KNOWN_STAGES: &[&str] = &[
    "research",
    "proposal",
    "idea",
    "script",
    "scene_plan",
    "assets",
    "edit",
    "compose",
    "publish",
];

pub const CANONICAL_STAGE_ARTIFACTS: &[(&str, &str)] = &[
    ("research", "research_brief"),
    ("proposal", "proposal_packet"),
    ("idea", "brief"),
    ("script", "script"),
    ("scene_plan", "scene_plan"),
    ("assets", "asset_manifest"),
    ("edit", "edit_decisions"),
    ("compose", "render_report"),
    ("publish", "publish_log"),
];

/// Artifact names that OpenMontage validates against a JSON schema. This port
/// checks that each is a JSON object; full schema validation stays upstream.
const KNOWN_ARTIFACTS: &[&str] = &[
    "action_timeline",
    "asset_manifest",
    "brief",
    "character_design",
    "character_qa_report",
    "cost_log",
    "decision_log",
    "edit_decisions",
    "final_review",
    "pose_library",
    "proposal_packet",
    "publish_log",
    "render_report",
    "research_brief",
    "review",
    "rig_plan",
    "scene_plan",
    "script",
    "source_media_review",
    "video_analysis_brief",
];

const STATUSES: &[&str] = &["completed", "failed", "awaiting_human", "in_progress"];
const POLICIES: &[&str] = &["guided", "manual_all", "auto_noncreative"];
const PROJECT_MARKER_FILENAME: &str = "project.json";
const HISTORY_DIRNAME: &str = "history";

#[derive(Debug)]
pub enum CheckpointError {
    Invalid(String),
    Io(std::io::Error),
}

impl std::fmt::Display for CheckpointError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            CheckpointError::Invalid(msg) => write!(f, "{msg}"),
            CheckpointError::Io(err) => write!(f, "io error: {err}"),
        }
    }
}

impl std::error::Error for CheckpointError {}

impl From<std::io::Error> for CheckpointError {
    fn from(value: std::io::Error) -> Self {
        CheckpointError::Io(value)
    }
}

impl From<serde_json::Error> for CheckpointError {
    fn from(value: serde_json::Error) -> Self {
        CheckpointError::Invalid(format!("json error: {value}"))
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Checkpoint {
    pub version: String,
    pub project_id: String,
    pub pipeline_type: String,
    pub stage: String,
    pub status: String,
    pub timestamp: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub style_playbook: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub checkpoint_policy: Option<String>,
    pub human_approval_required: bool,
    pub human_approved: bool,
    pub artifacts: Map<String, Value>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub review: Option<Value>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub cost_snapshot: Option<Value>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub metadata: Option<Value>,
}

#[derive(Debug, Clone)]
pub struct WriteOptions {
    pub pipeline_type: Option<String>,
    pub style_playbook: Option<String>,
    pub checkpoint_policy: String,
    pub human_approval_required: bool,
    pub human_approved: bool,
    pub review: Option<Value>,
    pub cost_snapshot: Option<Value>,
    pub error: Option<String>,
    pub metadata: Option<Value>,
    pub pipeline_defs_dir: PathBuf,
    pub styles_dir: Option<PathBuf>,
}

impl Default for WriteOptions {
    fn default() -> Self {
        Self {
            pipeline_type: None,
            style_playbook: None,
            checkpoint_policy: "guided".into(),
            human_approval_required: false,
            human_approved: false,
            review: None,
            cost_snapshot: None,
            error: None,
            metadata: None,
            pipeline_defs_dir: PathBuf::from("pipeline_defs"),
            styles_dir: None,
        }
    }
}

fn now_iso() -> String {
    Utc::now().to_rfc3339()
}

fn checkpoint_path(base: &Path, project_id: &str, stage: &str) -> PathBuf {
    base.join(project_id).join(format!("checkpoint_{stage}.json"))
}

fn marker_path(base: &Path, project_id: &str) -> PathBuf {
    base.join(project_id).join(PROJECT_MARKER_FILENAME)
}

fn decision_log_path(base: &Path, project_id: &str) -> PathBuf {
    base.join(project_id).join("decision_log.json")
}

fn validate_style(style: &Option<String>, styles_dir: &Option<PathBuf>) -> Result<(), CheckpointError> {
    let Some(style) = style else { return Ok(()) };
    let Some(dir) = styles_dir else { return Ok(()) };
    if style.is_empty() || style.contains('/') || style.contains('\\') || style.contains("..") {
        return Err(CheckpointError::Invalid(format!(
            "Unknown or invalid style_playbook {style:?}"
        )));
    }
    let flat = dir.join(format!("{style}.yaml"));
    let custom = dir.join("custom").join(format!("{style}.yaml"));
    if flat.exists() || custom.exists() {
        Ok(())
    } else {
        Err(CheckpointError::Invalid(format!(
            "Unknown or invalid style_playbook {style:?}"
        )))
    }
}

fn stage_list(pipeline_type: Option<&str>, defs_dir: &Path) -> Result<Vec<String>, CheckpointError> {
    match pipeline_type {
        None | Some("unknown") | Some("") => Ok(ALL_KNOWN_STAGES.iter().map(|s| s.to_string()).collect()),
        Some(name) => {
            let manifest = load_pipeline(defs_dir, name).map_err(CheckpointError::Invalid)?;
            Ok(get_stage_order(&manifest))
        }
    }
}

fn stage_requires_approval(
    pipeline_type: Option<&str>,
    stage: &str,
    defs_dir: &Path,
) -> Result<Option<bool>, CheckpointError> {
    match pipeline_type {
        None | Some("unknown") | Some("") => Ok(None),
        Some(name) => {
            let manifest = load_pipeline(defs_dir, name).map_err(|_| {
                CheckpointError::Invalid(format!(
                    "Unknown pipeline_type {name:?} — cannot resolve gate policy for stage {stage:?}"
                ))
            })?;
            Ok(get_stage_human_approval_default(&manifest, stage))
        }
    }
}

fn canonical_artifact_for(stage: &str) -> Option<&'static str> {
    CANONICAL_STAGE_ARTIFACTS
        .iter()
        .find(|(s, _)| *s == stage)
        .map(|(_, a)| *a)
}

fn validate_artifacts_for_stage(
    stage: &str,
    status: &str,
    artifacts: &Map<String, Value>,
) -> Result<(), CheckpointError> {
    if let Some(required) = canonical_artifact_for(stage) {
        if (status == "completed" || status == "awaiting_human") && !artifacts.contains_key(required) {
            return Err(CheckpointError::Invalid(format!(
                "Stage {stage:?} with status {status:?} must include canonical artifact {required:?}"
            )));
        }
    }

    if stage == "proposal" && status == "completed" {
        let approval_status = artifacts
            .get("proposal_packet")
            .and_then(|p| p.get("approval"))
            .and_then(|a| a.get("status"))
            .and_then(|s| s.as_str());
        if !matches!(approval_status, Some("approved") | Some("approved_with_changes")) {
            return Err(CheckpointError::Invalid(
                "A completed proposal checkpoint must include a proposal_packet with approval.status 'approved' or 'approved_with_changes'".into(),
            ));
        }
    }

    for (name, value) in artifacts {
        if KNOWN_ARTIFACTS.contains(&name.as_str()) && !value.is_object() {
            return Err(CheckpointError::Invalid(format!(
                "Artifact {name:?} must be a JSON object matching its schema"
            )));
        }
    }
    Ok(())
}

pub fn validate_checkpoint(
    checkpoint: &Checkpoint,
    pipeline_type: Option<&str>,
    defs_dir: &Path,
) -> Result<(), CheckpointError> {
    let valid_stages: BTreeSet<String> = stage_list(pipeline_type, defs_dir)?.into_iter().collect();
    if !valid_stages.contains(&checkpoint.stage) {
        return Err(CheckpointError::Invalid(format!(
            "Invalid stage: {:?} for pipeline {:?}",
            checkpoint.stage, pipeline_type
        )));
    }
    if !STATUSES.contains(&checkpoint.status.as_str()) {
        return Err(CheckpointError::Invalid(format!(
            "Invalid status: {:?}",
            checkpoint.status
        )));
    }
    if let Some(policy) = &checkpoint.checkpoint_policy {
        if !POLICIES.contains(&policy.as_str()) {
            return Err(CheckpointError::Invalid(format!(
                "Invalid checkpoint_policy: {policy:?}"
            )));
        }
    }
    validate_artifacts_for_stage(&checkpoint.stage, &checkpoint.status, &checkpoint.artifacts)
}

/// Initialize a project workspace and write `project.json` idempotently.
pub fn init_project(
    base: &Path,
    project_id: &str,
    title: &str,
    pipeline_type: &str,
    style_playbook: Option<&str>,
    series: Option<&str>,
    styles_dir: Option<&Path>,
) -> Result<PathBuf, CheckpointError> {
    if project_id.trim().is_empty()
        || project_id.contains('/')
        || project_id.contains('\\')
        || project_id.contains("..")
    {
        return Err(CheckpointError::Invalid(format!(
            "invalid project_id: {project_id:?}"
        )));
    }
    validate_style(&style_playbook.map(str::to_string), &styles_dir.map(Path::to_path_buf))?;
    let project_dir = base.join(project_id);
    for sub in [
        "artifacts",
        "assets/images",
        "assets/video",
        "assets/audio",
        "assets/music",
        "renders",
    ] {
        fs::create_dir_all(project_dir.join(sub))?;
    }

    let marker_path = project_dir.join(PROJECT_MARKER_FILENAME);
    let mut marker: Map<String, Value> = if marker_path.exists() {
        fs::read_to_string(&marker_path)
            .ok()
            .and_then(|s| serde_json::from_str::<Value>(&s).ok())
            .and_then(|v| v.as_object().cloned())
            .unwrap_or_default()
    } else {
        Map::new()
    };
    marker
        .entry("version".to_string())
        .or_insert_with(|| Value::String("1.0".into()));
    marker
        .entry("created_at".to_string())
        .or_insert_with(|| Value::String(now_iso()));
    marker.insert("project_id".into(), Value::String(project_id.into()));
    marker.insert("title".into(), Value::String(title.into()));
    marker.insert("pipeline_type".into(), Value::String(pipeline_type.into()));
    if let Some(style) = style_playbook {
        marker.insert("style_playbook".into(), Value::String(style.into()));
    }
    if let Some(series) = series {
        marker.insert("series".into(), Value::String(series.into()));
    }
    fs::write(&marker_path, serde_json::to_string_pretty(&Value::Object(marker))?)?;
    Ok(project_dir)
}

fn enforce_stage_prerequisites(
    base: &Path,
    project_id: &str,
    pipeline_type: Option<&str>,
    stage: &str,
    status: &str,
    defs_dir: &Path,
) -> Result<(), CheckpointError> {
    if status != "awaiting_human" && status != "completed" {
        return Ok(());
    }
    let Some(ptype) = pipeline_type else { return Ok(()) };
    if ptype.is_empty() || ptype == "unknown" {
        return Ok(());
    }
    let stages = stage_list(Some(ptype), defs_dir)?;
    let Some(index) = stages.iter().position(|s| s == stage) else {
        return Ok(());
    };

    let mut incomplete = Vec::new();
    let mut unapproved = Vec::new();
    for predecessor in &stages[..index] {
        let path = checkpoint_path(base, project_id, predecessor);
        if !path.exists() {
            incomplete.push(predecessor.clone());
            continue;
        }
        let checkpoint = match fs::read_to_string(&path)
            .ok()
            .and_then(|s| serde_json::from_str::<Value>(&s).ok())
        {
            Some(value) => match serde_json::from_value::<Checkpoint>(value) {
                Ok(cp) => cp,
                Err(_) => {
                    incomplete.push(predecessor.clone());
                    continue;
                }
            },
            None => {
                incomplete.push(predecessor.clone());
                continue;
            }
        };
        let valid = validate_checkpoint(&checkpoint, Some(ptype), defs_dir).is_ok()
            && checkpoint.project_id == project_id
            && checkpoint.pipeline_type == ptype
            && checkpoint.stage == *predecessor
            && checkpoint.status == "completed";
        if !valid {
            incomplete.push(predecessor.clone());
            continue;
        }
        let requires = stage_requires_approval(Some(ptype), predecessor, defs_dir)?.unwrap_or(false);
        if requires && !checkpoint.human_approved {
            unapproved.push(predecessor.clone());
        }
    }

    if !incomplete.is_empty() || !unapproved.is_empty() {
        let mut details = Vec::new();
        if !incomplete.is_empty() {
            details.push(format!("incomplete or missing: {incomplete:?}"));
        }
        if !unapproved.is_empty() {
            details.push(format!("completed without required approval: {unapproved:?}"));
        }
        return Err(CheckpointError::Invalid(format!(
            "PREREQUISITE VIOLATION: stage {stage:?} cannot advance; {}. Pipeline order: {stages:?}.",
            details.join("; ")
        )));
    }
    Ok(())
}

fn archive_superseded(path: &Path, stage: &str) {
    if !path.exists() {
        return;
    }
    let existing: Option<Value> = fs::read_to_string(path)
        .ok()
        .and_then(|s| serde_json::from_str(&s).ok());
    if existing
        .as_ref()
        .and_then(|v| v.get("status"))
        .and_then(|s| s.as_str())
        == Some("in_progress")
    {
        return;
    }
    let stamp = existing
        .as_ref()
        .and_then(|v| v.get("timestamp"))
        .and_then(|t| t.as_str())
        .unwrap_or("")
        .chars()
        .filter(|c| c.is_ascii_alphanumeric())
        .collect::<String>();
    let stamp = if stamp.is_empty() {
        format!(
            "{}",
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .map(|d| d.as_nanos())
                .unwrap_or(0)
        )
    } else {
        stamp
    };
    let Some(parent) = path.parent() else { return };
    let history_dir = parent.join(HISTORY_DIRNAME);
    if fs::create_dir_all(&history_dir).is_err() {
        return;
    }
    let mut target = history_dir.join(format!("checkpoint_{stage}_{stamp}.json"));
    if target.exists() {
        target = history_dir.join(format!("checkpoint_{stage}_{stamp}_1.json"));
    }
    let _ = fs::copy(path, target);
}

fn merge_decision_log(
    base: &Path,
    project_id: &str,
    new_log: &Value,
) -> Result<(), CheckpointError> {
    let path = decision_log_path(base, project_id);
    let mut existing: Map<String, Value> = if path.exists() {
        fs::read_to_string(&path)
            .ok()
            .and_then(|s| serde_json::from_str::<Value>(&s).ok())
            .and_then(|v| v.as_object().cloned())
            .unwrap_or_default()
    } else {
        let mut m = Map::new();
        m.insert("version".into(), Value::String("1.0".into()));
        m.insert("project_id".into(), Value::String(project_id.into()));
        m.insert("decisions".into(), Value::Array(vec![]));
        m
    };
    let mut ids: BTreeSet<String> = existing
        .get("decisions")
        .and_then(|d| d.as_array())
        .map(|arr| {
            arr.iter()
                .filter_map(|d| d.get("decision_id").and_then(|i| i.as_str()))
                .map(str::to_string)
                .collect()
        })
        .unwrap_or_default();
    let mut decisions = existing
        .get("decisions")
        .and_then(|d| d.as_array())
        .cloned()
        .unwrap_or_default();
    if let Some(new_decisions) = new_log.get("decisions").and_then(|d| d.as_array()) {
        for decision in new_decisions {
            if let Some(id) = decision.get("decision_id").and_then(|i| i.as_str()) {
                if ids.insert(id.to_string()) {
                    decisions.push(decision.clone());
                }
            } else {
                decisions.push(decision.clone());
            }
        }
    }
    existing.insert("decisions".into(), Value::Array(decisions));
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent)?;
    }
    fs::write(&path, serde_json::to_string_pretty(&Value::Object(existing))?)?;
    Ok(())
}

pub fn write_checkpoint(
    base: &Path,
    project_id: &str,
    stage: &str,
    status: &str,
    artifacts: Map<String, Value>,
    mut opts: WriteOptions,
) -> Result<PathBuf, CheckpointError> {
    // Backfill identity from the project marker.
    let marker_file = marker_path(base, project_id);
    let marker: Option<Map<String, Value>> = if marker_file.exists()
        && (opts.pipeline_type.is_none() || opts.style_playbook.is_none())
    {
        fs::read_to_string(&marker_file)
            .ok()
            .and_then(|s| serde_json::from_str::<Value>(&s).ok())
            .and_then(|v| v.as_object().cloned())
    } else {
        None
    };
    if let Some(marker) = marker {
        if opts.pipeline_type.is_none() {
            opts.pipeline_type = marker
                .get("pipeline_type")
                .and_then(|v| v.as_str())
                .map(str::to_string);
        }
        if opts.style_playbook.is_none() {
            opts.style_playbook = marker
                .get("style_playbook")
                .and_then(|v| v.as_str())
                .map(str::to_string);
        }
    }
    validate_style(&opts.style_playbook, &opts.styles_dir)?;

    let valid_stages: BTreeSet<String> = stage_list(opts.pipeline_type.as_deref(), &opts.pipeline_defs_dir)?
        .into_iter()
        .collect();
    if !valid_stages.contains(stage) {
        return Err(CheckpointError::Invalid(format!(
            "Invalid stage: {stage:?} for pipeline {:?}",
            opts.pipeline_type
        )));
    }
    if !STATUSES.contains(&status) {
        return Err(CheckpointError::Invalid(format!("Invalid status: {status:?}")));
    }

    // Gate enforcement.
    let manifest_gate =
        stage_requires_approval(opts.pipeline_type.as_deref(), stage, &opts.pipeline_defs_dir)?
            .unwrap_or(false);
    let gated = manifest_gate || opts.human_approval_required;
    if gated {
        opts.human_approval_required = true;
        if status == "completed" && !opts.human_approved {
            let source = if manifest_gate {
                format!(
                    "human_approval_default: true in the {:?} manifest",
                    opts.pipeline_type
                )
            } else {
                "human_approval_required=true was passed by the caller".to_string()
            };
            return Err(CheckpointError::Invalid(format!(
                "GATE VIOLATION: stage {stage:?} requires human approval ({source}) but status='completed' was written without human_approved=true. Write status='awaiting_human', present the artifact summary to the user, END YOUR TURN, and only after the user approves re-write with status='completed', human_approved=true."
            )));
        }
    }

    enforce_stage_prerequisites(
        base,
        project_id,
        opts.pipeline_type.as_deref(),
        stage,
        status,
        &opts.pipeline_defs_dir,
    )?;

    let mut artifacts = artifacts;
    if artifacts.get("decision_log").map(|v| v.is_object()).unwrap_or(false) {
        let log_ref = decision_log_path(base, project_id).to_string_lossy().to_string();
        if let Some(packet) = artifacts.get_mut("proposal_packet") {
            if let Some(plan) = packet.get_mut("production_plan").and_then(|p| p.as_object_mut()) {
                plan.insert("decision_log_ref".into(), Value::String(log_ref.clone()));
            }
        }
        if let Some(report) = artifacts.get_mut("render_report").and_then(|r| r.as_object_mut()) {
            report.insert("decision_log_ref".into(), Value::String(log_ref));
        }
    }

    let checkpoint = Checkpoint {
        version: "1.0".into(),
        project_id: project_id.into(),
        pipeline_type: opts.pipeline_type.clone().unwrap_or_else(|| "unknown".into()),
        stage: stage.into(),
        status: status.into(),
        timestamp: now_iso(),
        style_playbook: opts.style_playbook.clone(),
        checkpoint_policy: Some(opts.checkpoint_policy.clone()),
        human_approval_required: opts.human_approval_required,
        human_approved: opts.human_approved,
        artifacts: artifacts.clone(),
        review: opts.review.clone(),
        cost_snapshot: opts.cost_snapshot.clone(),
        error: opts.error.clone(),
        metadata: opts.metadata.clone(),
    };
    validate_checkpoint(&checkpoint, opts.pipeline_type.as_deref(), &opts.pipeline_defs_dir)?;

    if let Some(new_log) = artifacts.get("decision_log") {
        if new_log.is_object() {
            merge_decision_log(base, project_id, new_log)?;
        }
    }

    let path = checkpoint_path(base, project_id, stage);
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent)?;
    }
    let tmp_path = path.with_extension("json.tmp");
    fs::write(&tmp_path, serde_json::to_string_pretty(&checkpoint)?)?;
    archive_superseded(&path, stage);
    fs::rename(&tmp_path, &path)?;
    Ok(path)
}

pub fn read_checkpoint(
    base: &Path,
    project_id: &str,
    stage: &str,
    defs_dir: &Path,
) -> Result<Option<Checkpoint>, CheckpointError> {
    let path = checkpoint_path(base, project_id, stage);
    if !path.exists() {
        return Ok(None);
    }
    let raw = fs::read_to_string(&path)?;
    let checkpoint: Checkpoint = serde_json::from_str(&raw)
        .map_err(|e| CheckpointError::Invalid(format!("invalid checkpoint JSON: {e}")))?;
    validate_checkpoint(&checkpoint, Some(&checkpoint.pipeline_type), defs_dir)?;
    Ok(Some(checkpoint))
}

pub fn get_latest_checkpoint(
    base: &Path,
    project_id: &str,
    defs_dir: &Path,
) -> Result<Option<Checkpoint>, CheckpointError> {
    let project_dir = base.join(project_id);
    if !project_dir.exists() {
        return Ok(None);
    }
    let mut checkpoints: Vec<(std::time::SystemTime, PathBuf)> = fs::read_dir(&project_dir)?
        .filter_map(|e| e.ok())
        .filter_map(|e| {
            let name = e.file_name().to_string_lossy().to_string();
            if name.starts_with("checkpoint_") && name.ends_with(".json") {
                let mtime = e.metadata().and_then(|m| m.modified()).ok()?;
                Some((mtime, e.path()))
            } else {
                None
            }
        })
        .collect();
    checkpoints.sort_by(|a, b| b.0.cmp(&a.0));
    let Some((_, path)) = checkpoints.first() else {
        return Ok(None);
    };
    let raw = fs::read_to_string(path)?;
    let checkpoint: Checkpoint = serde_json::from_str(&raw)
        .map_err(|e| CheckpointError::Invalid(format!("invalid checkpoint JSON: {e}")))?;
    validate_checkpoint(&checkpoint, Some(&checkpoint.pipeline_type), defs_dir)?;
    Ok(Some(checkpoint))
}

pub fn get_completed_stages(
    base: &Path,
    project_id: &str,
    pipeline_type: Option<&str>,
    defs_dir: &Path,
) -> Result<Vec<String>, CheckpointError> {
    let stages = stage_list(pipeline_type, defs_dir)?;
    let mut completed = Vec::new();
    for stage in stages {
        if let Ok(Some(cp)) = read_checkpoint(base, project_id, &stage, defs_dir) {
            let type_ok = pipeline_type
                .map(|t| cp.pipeline_type == t)
                .unwrap_or(true);
            if cp.status == "completed" && type_ok {
                completed.push(stage);
            }
        }
    }
    Ok(completed)
}

pub fn get_next_stage(
    base: &Path,
    project_id: &str,
    pipeline_type: Option<&str>,
    defs_dir: &Path,
) -> Result<Option<String>, CheckpointError> {
    let stages = match pipeline_type {
        Some(t) if !t.is_empty() && t != "unknown" => stage_list(Some(t), defs_dir)?,
        _ => ALL_KNOWN_STAGES.iter().map(|s| s.to_string()).collect(),
    };
    let completed: BTreeSet<String> =
        get_completed_stages(base, project_id, pipeline_type, defs_dir)?
            .into_iter()
            .collect();
    Ok(stages.into_iter().find(|s| !completed.contains(s)))
}
