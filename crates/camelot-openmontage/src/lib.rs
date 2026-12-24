//! Native-Pentad (Rust) port of the OpenMontage governance core.
//!
//! Ported from `OpenMontageInc/OpenMontage` (commit 5e978c76, AGPL-3.0):
//! - `lib/pipeline_loader.py` -> `pipeline`
//! - `lib/checkpoint.py`     -> `checkpoint`
//! - `tools/cost_tracker.py` -> `cost`
//!
//! Behavior is intentionally fail-closed: unknown pipeline manifests, missing
//! prerequisite checkpoints, unapproved gates, and invalid checkpoint state
//! transitions are hard errors.

pub mod checkpoint;
pub mod cost;
pub mod pipeline;

pub use checkpoint::{
    get_completed_stages, get_latest_checkpoint, get_next_stage, init_project, read_checkpoint,
    validate_checkpoint, write_checkpoint, Checkpoint, CheckpointError, WriteOptions,
};
pub use cost::{BudgetMode, CostError, CostTracker, CostTrackerConfig, CostSnapshot, EntryStatus};
pub use pipeline::{
    check_extension_permitted, get_permitted_extensions, get_required_tools,
    get_stage_human_approval_default, get_stage_order, get_stage_skill, load_pipeline,
    validate_manifest, PipelineManifest, Stage,
};
