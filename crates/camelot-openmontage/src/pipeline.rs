use serde::{Deserialize, Serialize};
use std::collections::BTreeSet;
use std::path::Path;

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct Extensions {
    #[serde(default)]
    pub custom_scripts: Option<bool>,
    #[serde(default)]
    pub custom_playbooks: Option<bool>,
    #[serde(default)]
    pub custom_skills: Option<bool>,
    #[serde(default)]
    pub custom_tools: Option<bool>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct Stage {
    pub name: String,
    #[serde(default)]
    pub agent: Option<String>,
    #[serde(default)]
    pub skill: Option<String>,
    #[serde(default)]
    pub required_artifacts_in: Vec<String>,
    #[serde(default)]
    pub optional_artifacts_in: Vec<String>,
    #[serde(default)]
    pub produces: Vec<String>,
    #[serde(default)]
    pub preferred_tools: Vec<String>,
    #[serde(default)]
    pub fallback_tools: Vec<String>,
    #[serde(default)]
    pub required_tools: Vec<String>,
    #[serde(default)]
    pub optional_tools: Vec<String>,
    #[serde(default)]
    pub tools_available: Vec<String>,
    #[serde(default)]
    pub review_focus: Vec<String>,
    #[serde(default)]
    pub checkpoint_required: Option<bool>,
    #[serde(default)]
    pub human_approval_default: bool,
    #[serde(default)]
    pub success_criteria: Vec<String>,
    #[serde(default)]
    pub condition: Option<String>,
    #[serde(default)]
    pub sub_stages: Vec<Stage>,
    #[serde(flatten)]
    pub extra: serde_yaml::Mapping,
}

const CATEGORIES: &[&str] = &[
    "talking_head",
    "generated",
    "hybrid",
    "screen_recording",
    "animation",
    "cinematic",
    "documentary",
    "custom",
];
const STABILITIES: &[&str] = &["production", "beta"];
const POLICIES: &[&str] = &["guided", "manual_all", "auto_noncreative"];
const TOP_LEVEL_KEYS: &[&str] = &[
    "name",
    "version",
    "description",
    "category",
    "stability",
    "compatible_playbooks",
    "required_skills",
    "production_modes",
    "stages",
    "default_checkpoint_policy",
    "reference_input",
    "metadata",
    "orchestration",
    "extensions",
];

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PipelineManifest {
    pub name: String,
    pub version: String,
    #[serde(default)]
    pub description: Option<String>,
    #[serde(default)]
    pub category: Option<String>,
    #[serde(default)]
    pub stability: Option<String>,
    #[serde(default)]
    pub stages: Vec<Stage>,
    #[serde(default)]
    pub default_checkpoint_policy: Option<String>,
    #[serde(default)]
    pub extensions: Extensions,
    #[serde(flatten)]
    pub extra: serde_yaml::Mapping,
}

/// Validate a manifest against the rules used by `schemas/pipelines/pipeline_manifest.schema.json`.
pub fn validate_manifest(manifest: &PipelineManifest) -> Result<(), String> {
    if manifest.name.trim().is_empty() {
        return Err("manifest.name is required".into());
    }
    if manifest.version.trim().is_empty() {
        return Err("manifest.version is required".into());
    }
    if manifest.stages.is_empty() {
        return Err("manifest.stages must contain at least one stage".into());
    }
    if let Some(category) = &manifest.category {
        if !CATEGORIES.contains(&category.as_str()) {
            return Err(format!("invalid category: {category}"));
        }
    }
    if let Some(stability) = &manifest.stability {
        if !STABILITIES.contains(&stability.as_str()) {
            return Err(format!("invalid stability: {stability}"));
        }
    }
    if let Some(policy) = &manifest.default_checkpoint_policy {
        if !POLICIES.contains(&policy.as_str()) {
            return Err(format!("invalid default_checkpoint_policy: {policy}"));
        }
    }
    for key in manifest.extra.keys() {
        let key = key.as_str().unwrap_or("");
        if !TOP_LEVEL_KEYS.contains(&key) {
            return Err(format!("unknown top-level manifest field: {key}"));
        }
    }
    let mut seen = BTreeSet::new();
    for stage in &manifest.stages {
        validate_stage(stage, 0)?;
        if !seen.insert(stage.name.clone()) {
            return Err(format!("duplicate stage name: {}", stage.name));
        }
    }
    Ok(())
}

fn validate_stage(stage: &Stage, depth: usize) -> Result<(), String> {
    if stage.name.trim().is_empty() {
        return Err("stage.name is required".into());
    }
    if depth == 0 && !stage.extra.is_empty() {
        return Err(format!(
            "stage '{}' contains unknown or unsupported fields",
            stage.name
        ));
    }
    if depth > 0 {
        return Ok(());
    }
    for sub in &stage.sub_stages {
        if sub.name.trim().is_empty() {
            return Err(format!(
                "sub-stage of '{}' is missing a name",
                stage.name
            ));
        }
    }
    Ok(())
}

/// Load and validate `<defs_dir>/<name>.yaml` without caching.
pub fn load_pipeline(defs_dir: &Path, name: &str) -> Result<PipelineManifest, String> {
    if name.is_empty() || name.contains('/') || name.contains('\\') || name.contains("..") {
        return Err(format!("invalid pipeline name: {name}"));
    }
    let path = defs_dir.join(format!("{name}.yaml"));
    let raw = std::fs::read_to_string(&path)
        .map_err(|e| format!("Pipeline manifest not found: {} ({e})", path.display()))?;
    let manifest: PipelineManifest =
        serde_yaml::from_str(&raw).map_err(|e| format!("invalid pipeline manifest: {e}"))?;
    validate_manifest(&manifest)?;
    Ok(manifest)
}

pub fn get_stage_order(manifest: &PipelineManifest) -> Vec<String> {
    manifest.stages.iter().map(|s| s.name.clone()).collect()
}

pub fn get_stage_human_approval_default(
    manifest: &PipelineManifest,
    stage_name: &str,
) -> Option<bool> {
    manifest
        .stages
        .iter()
        .find(|s| s.name == stage_name)
        .map(|s| s.human_approval_default)
}

pub fn get_stage_skill(manifest: &PipelineManifest, stage_name: &str) -> Option<String> {
    manifest
        .stages
        .iter()
        .find(|s| s.name == stage_name)
        .and_then(|s| s.skill.clone())
}

pub fn get_required_tools(manifest: &PipelineManifest) -> BTreeSet<String> {
    let mut tools = BTreeSet::new();
    for stage in &manifest.stages {
        for list in [
            &stage.preferred_tools,
            &stage.fallback_tools,
            &stage.tools_available,
            &stage.required_tools,
            &stage.optional_tools,
        ] {
            tools.extend(list.iter().cloned());
        }
        for sub in &stage.sub_stages {
            tools.extend(sub.tools_available.iter().cloned());
            tools.extend(sub.required_tools.iter().cloned());
            tools.extend(sub.optional_tools.iter().cloned());
        }
    }
    tools
}

pub fn get_permitted_extensions(manifest: &PipelineManifest) -> std::collections::BTreeMap<String, bool> {
    // Matches OpenMontage `lib/pipeline_loader.py`: default is false for every
    // extension unless the manifest sets it true.
    let mut out = std::collections::BTreeMap::new();
    for (key, value) in [
        ("custom_scripts", manifest.extensions.custom_scripts),
        ("custom_playbooks", manifest.extensions.custom_playbooks),
        ("custom_skills", manifest.extensions.custom_skills),
        ("custom_tools", manifest.extensions.custom_tools),
    ] {
        out.insert(key.to_string(), value.unwrap_or(false));
    }
    out
}

pub fn check_extension_permitted(
    manifest: &PipelineManifest,
    extension_type: &str,
) -> Result<(), String> {
    let permitted = get_permitted_extensions(manifest);
    let flag = permitted
        .get(extension_type)
        .ok_or_else(|| format!("Unknown extension type: {extension_type}"))?;
    if !*flag {
        return Err(format!(
            "Pipeline '{}' does not permit {extension_type}",
            manifest.name
        ));
    }
    Ok(())
}
