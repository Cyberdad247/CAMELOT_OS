"""
Camelot-OS 04_KINETIC/openmontage_mojo/openmontage_core.mojo
==========================================================
Native Pentad (Mojo) port of the OpenMontage governance core.

Ported from OpenMontageInc/OpenMontage (commit 5e978c76, AGPL-3.0):
  - lib/pipeline_loader.py -> manifest validation, stage order, extension policy
  - lib/checkpoint.py      -> gate check, prerequisites, canonical artifacts
  - tools/cost_tracker.py  -> estimate/reserve/reconcile/refund, budget modes

Manifest JSON fixtures are exported from the upstream YAML by
scripts/export_openmontage_manifests.py and loaded here with the Python
stdlib `json` module through Mojo Python interop (Mojo has no YAML parser).

Target: Linux / WSL2 with Mojo 1.2.x. Behavior is fail-closed.
This file is original Mojo code; no upstream Python code is copied.
"""

from std.python import Python, PythonObject
from std.pathlib import Path

# Budget modes (match CostTracker)
comptime MODE_OBSERVE: Int = 0
comptime MODE_WARN: Int = 1
comptime MODE_CAP: Int = 2

# Entry statuses
comptime STATUS_ESTIMATED: Int = 0
comptime STATUS_RESERVED: Int = 1
comptime STATUS_COMPLETED: Int = 2
comptime STATUS_FAILED: Int = 3
comptime STATUS_REFUNDED: Int = 4

# Result codes
comptime RC_OK: Int = 0
comptime RC_APPROVAL_SINGLE: Int = 1
comptime RC_APPROVAL_TOOL: Int = 2
comptime RC_BUDGET_CAP: Int = 3
comptime RC_BUDGET_WARN: Int = 4
comptime RC_INVALID_STATE: Int = 5
comptime RC_INVALID_ARG: Int = 6
comptime RC_UNKNOWN_TOOL: Int = 7
comptime RC_PREREQUISITE: Int = 8
comptime RC_MISSING_ARTIFACT: Int = 9
comptime RC_PROPOSAL_UNAPPROVED: Int = 10
comptime RC_DUPLICATE_STAGE: Int = 11
comptime RC_UNKNOWN_EXTENSION: Int = 12
comptime RC_EXTENSION_DENIED: Int = 13


def round4(value: Float64) -> Float64:
    return Float64(round(value * 10000.0)) / 10000.0


def is_blank(value: String) -> Bool:
    var text = value.strip()
    return text.byte_length() == 0


def in_list(value: String, allowed: List[String]) -> Bool:
    for item in allowed:
        if value == item:
            return True
    return False


# ---------------------------------------------------------------------------
# Pipeline manifest governance (lib/pipeline_loader.py)
# ---------------------------------------------------------------------------

@fieldwise_init
struct Stage(Copyable, Movable):
    var name: String
    var human_approval_default: Bool
    var skill: String


def valid_category(category: String) -> Bool:
    if category == "":
        return True
    var allowed = List[String]()
    allowed.append("talking_head")
    allowed.append("generated")
    allowed.append("hybrid")
    allowed.append("screen_recording")
    allowed.append("animation")
    allowed.append("cinematic")
    allowed.append("documentary")
    allowed.append("custom")
    return in_list(category, allowed)


def valid_stability(stability: String) -> Bool:
    if stability == "":
        return True
    return stability == "production" or stability == "beta"


def valid_policy(policy: String) -> Bool:
    if policy == "":
        return True
    return (
        policy == "guided"
        or policy == "manual_all"
        or policy == "auto_noncreative"
    )


def validate_manifest(
    name: String,
    version: String,
    category: String,
    stability: String,
    default_checkpoint_policy: String,
    stages: List[Stage],
) -> Int:
    """Validate a manifest. Returns RC_OK or a fail-closed error code."""
    if is_blank(name) or is_blank(version):
        return RC_INVALID_ARG
    if len(stages) == 0:
        return RC_INVALID_ARG
    if not valid_category(category):
        return RC_INVALID_ARG
    if not valid_stability(stability):
        return RC_INVALID_ARG
    if not valid_policy(default_checkpoint_policy):
        return RC_INVALID_ARG
    for i in range(len(stages)):
        if is_blank(stages[i].name):
            return RC_INVALID_ARG
        for j in range(i + 1, len(stages)):
            if stages[i].name == stages[j].name:
                return RC_DUPLICATE_STAGE
    return RC_OK


def stage_order(stages: List[Stage]) -> List[String]:
    var names = List[String]()
    for stage in stages:
        names.append(stage.name)
    return names^


def stage_index(stages: List[Stage], stage_name: String) -> Int:
    for i in range(len(stages)):
        if stages[i].name == stage_name:
            return i
    return -1


def stage_human_approval_default(stages: List[Stage], stage_name: String) -> Bool:
    var idx = stage_index(stages, stage_name)
    if idx < 0:
        return False
    return stages[idx].human_approval_default


def stage_skill(stages: List[Stage], stage_name: String) -> String:
    var idx = stage_index(stages, stage_name)
    if idx < 0:
        return ""
    return stages[idx].skill


@fieldwise_init
struct Manifest(Copyable, Movable):
    var name: String
    var version: String
    var category: String
    var stability: String
    var default_checkpoint_policy: String
    var custom_scripts: Bool
    var custom_playbooks: Bool
    var custom_skills: Bool
    var custom_tools: Bool
    var stages: List[Stage]


def py_required_str(data: PythonObject, key: String) raises -> String:
    var value = data.get(key, Python.evaluate("None"))
    if value is None:
        raise Error("manifest JSON missing key: " + key)
    return String(value)


def py_bool_default(data: PythonObject, key: String) raises -> Bool:
    var value = data.get(key, Python.evaluate("False"))
    if value is None:
        return False
    return Bool(value)


def parse_manifest_json(text: String) raises -> Manifest:
    """Parse one exported manifest JSON. Fail-closed on missing keys."""
    var json = Python.import_module("json")
    var data = json.loads(text)
    var name = py_required_str(data, "name")
    var version = py_required_str(data, "version")
    var category = py_required_str(data, "category")
    var stability = py_required_str(data, "stability")
    var policy = py_required_str(data, "default_checkpoint_policy")

    var ext = data.get("extensions", Python.evaluate("None"))
    var custom_scripts = False
    var custom_playbooks = False
    var custom_skills = False
    var custom_tools = False
    if ext is not None:
        custom_scripts = py_bool_default(ext, "custom_scripts")
        custom_playbooks = py_bool_default(ext, "custom_playbooks")
        custom_skills = py_bool_default(ext, "custom_skills")
        custom_tools = py_bool_default(ext, "custom_tools")

    var raw_stages = data.get("stages", Python.evaluate("None"))
    if raw_stages is None:
        raise Error("manifest JSON missing key: stages")
    var stages = List[Stage]()
    for item in raw_stages:
        var stage_name = py_required_str(item, "name")
        var skill_value = item.get("skill", Python.evaluate("\"\""))
        stages.append(
            Stage(
                stage_name,
                py_bool_default(item, "human_approval_default"),
                String(skill_value) if skill_value is not None else "",
            )
        )

    return Manifest(
        name,
        version,
        category,
        stability,
        policy,
        custom_scripts,
        custom_playbooks,
        custom_skills,
        custom_tools,
        stages^,
    )


def load_manifest_json(path: String) raises -> Manifest:
    return parse_manifest_json(Path(path).read_text())


def validate_manifest_fields(manifest: Manifest) -> Int:
    return validate_manifest(
        manifest.name,
        manifest.version,
        manifest.category,
        manifest.stability,
        manifest.default_checkpoint_policy,
        manifest.stages,
    )


def manifest_json_is_rejected(text: String) -> Bool:
    try:
        _ = parse_manifest_json(text)
        return False
    except:
        return True


def extension_permitted(
    ext_type: String,
    custom_scripts: Bool,
    custom_playbooks: Bool,
    custom_skills: Bool,
    custom_tools: Bool,
) -> Int:
    """Matches loader default: every extension is false unless set true."""
    if ext_type == "custom_scripts":
        return 1 if custom_scripts else 0
    if ext_type == "custom_playbooks":
        return 1 if custom_playbooks else 0
    if ext_type == "custom_skills":
        return 1 if custom_skills else 0
    if ext_type == "custom_tools":
        return 1 if custom_tools else 0
    return -1


def check_extension_permitted(
    ext_type: String,
    custom_scripts: Bool,
    custom_playbooks: Bool,
    custom_skills: Bool,
    custom_tools: Bool,
) -> Int:
    var permitted = extension_permitted(
        ext_type, custom_scripts, custom_playbooks, custom_skills, custom_tools
    )
    if permitted < 0:
        return RC_UNKNOWN_EXTENSION
    if permitted == 0:
        return RC_EXTENSION_DENIED
    return RC_OK


# ---------------------------------------------------------------------------
# Checkpoint governance (lib/checkpoint.py)
# ---------------------------------------------------------------------------

def valid_status(status: String) -> Bool:
    return (
        status == "completed"
        or status == "failed"
        or status == "awaiting_human"
        or status == "in_progress"
    )


def canonical_artifact_for(stage: String) -> String:
    if stage == "research":
        return "research_brief"
    if stage == "proposal":
        return "proposal_packet"
    if stage == "idea":
        return "brief"
    if stage == "script":
        return "script"
    if stage == "scene_plan":
        return "scene_plan"
    if stage == "assets":
        return "asset_manifest"
    if stage == "edit":
        return "edit_decisions"
    if stage == "compose":
        return "render_report"
    if stage == "publish":
        return "publish_log"
    return ""


def validate_canonical_artifact(
    stage: String,
    status: String,
    artifact_names: List[String],
    proposal_approved: Bool,
) -> Int:
    var required = canonical_artifact_for(stage)
    if required != "":
        if status == "completed" or status == "awaiting_human":
            if not in_list(required, artifact_names):
                return RC_MISSING_ARTIFACT
    if stage == "proposal" and status == "completed":
        if not proposal_approved:
            return RC_PROPOSAL_UNAPPROVED
    return RC_OK


def check_stage_write(
    stages: List[Stage],
    stage_name: String,
    status: String,
    checkpoint_policy: String,
    caller_requires_approval: Bool,
    human_approved: Bool,
    artifact_names: List[String],
    proposal_approved: Bool,
    predecessor_statuses: List[String],
    predecessor_approved: List[Bool],
) -> Int:
    """Fail-closed gate + prerequisite + artifact check for a stage write."""
    var idx = stage_index(stages, stage_name)
    if idx < 0:
        return RC_INVALID_ARG
    if not valid_status(status):
        return RC_INVALID_STATE
    if not valid_policy(checkpoint_policy):
        return RC_INVALID_STATE

    var manifest_gate = stages[idx].human_approval_default
    var gated = manifest_gate or caller_requires_approval
    if gated and status == "completed" and not human_approved:
        return RC_APPROVAL_SINGLE

    if status == "awaiting_human" or status == "completed":
        if len(predecessor_statuses) < idx or len(predecessor_approved) < idx:
            return RC_PREREQUISITE
        for i in range(idx):
            if predecessor_statuses[i] != "completed":
                return RC_PREREQUISITE
            if stages[i].human_approval_default and not predecessor_approved[i]:
                return RC_PREREQUISITE

    return validate_canonical_artifact(
        stage_name, status, artifact_names, proposal_approved
    )


def next_stage(stages: List[Stage], completed_names: List[String]) -> String:
    for stage in stages:
        if not in_list(stage.name, completed_names):
            return stage.name
    return ""


# ---------------------------------------------------------------------------
# Cost tracker (tools/cost_tracker.py)
# ---------------------------------------------------------------------------

@fieldwise_init
struct CostEntry(Copyable, Movable):
    var tool: String
    var operation: String
    var status: Int
    var estimated_usd: Float64
    var reserved_usd: Float64
    var actual_usd: Float64
    var warning: Int
    var warning_message: String


@fieldwise_init
struct CostSnapshot(Copyable, Movable):
    var total_spent_usd: Float64
    var total_reserved_usd: Float64
    var budget_remaining_usd: Float64


struct CostTracker(Movable):
    var budget_total_usd: Float64
    var reserve_pct: Float64
    var single_action_approval_usd: Float64
    var require_approval_for_new_paid_tool: Bool
    var mode: Int
    var entries: List[CostEntry]
    var approved_tools: List[String]

    def __init__(out self, mode: Int = MODE_WARN):
        self.budget_total_usd = 10.0
        self.reserve_pct = 0.10
        self.single_action_approval_usd = 0.50
        self.require_approval_for_new_paid_tool = True
        self.mode = mode
        self.entries = List[CostEntry]()
        self.approved_tools = List[String]()

    def spent(self) -> Float64:
        var total: Float64 = 0.0
        for entry in self.entries:
            if entry.status == STATUS_COMPLETED or entry.status == STATUS_FAILED:
                total += entry.actual_usd
        return total

    def reserved(self) -> Float64:
        var total: Float64 = 0.0
        for entry in self.entries:
            if entry.status == STATUS_RESERVED:
                total += entry.reserved_usd
        return total

    def remaining(self) -> Float64:
        return self.budget_total_usd - self.spent() - self.reserved()

    def usable(self) -> Float64:
        var holdback = self.budget_total_usd * self.reserve_pct
        var value = self.remaining() - holdback
        return value if value > 0.0 else 0.0

    def snapshot(self) -> CostSnapshot:
        return CostSnapshot(
            round4(self.spent()),
            round4(self.reserved()),
            round4(self.remaining()),
        )

    def is_approved(self, tool: String) -> Bool:
        for name in self.approved_tools:
            if name == tool:
                return True
        return False

    def approve_tool(mut self, tool: String):
        if not self.is_approved(tool):
            self.approved_tools.append(tool)

    def estimate(
        mut self, tool: String, operation: String, estimated_usd: Float64
    ) -> Int:
        self.entries.append(
            CostEntry(
                tool,
                operation,
                STATUS_ESTIMATED,
                round4(estimated_usd),
                0.0,
                0.0,
                0,
                "",
            )
        )
        return len(self.entries) - 1

    def reserve(mut self, idx: Int) -> Int:
        if idx < 0 or idx >= len(self.entries):
            return RC_INVALID_ARG
        if self.entries[idx].status != STATUS_ESTIMATED:
            return RC_INVALID_STATE
        var estimated = self.entries[idx].estimated_usd
        var tool = self.entries[idx].tool

        if (
            estimated > self.single_action_approval_usd
            and self.mode != MODE_OBSERVE
        ):
            return RC_APPROVAL_SINGLE
        if (
            self.require_approval_for_new_paid_tool
            and estimated > 0.0
            and not self.is_approved(tool)
            and self.mode != MODE_OBSERVE
        ):
            return RC_APPROVAL_TOOL

        var usable = self.usable()
        var warn = False
        if estimated > usable:
            if self.mode == MODE_CAP:
                return RC_BUDGET_CAP
            if self.mode == MODE_WARN:
                warn = True

        self.entries[idx].status = STATUS_RESERVED
        self.entries[idx].reserved_usd = estimated
        if warn:
            self.entries[idx].warning = 1
            self.entries[idx].warning_message = "reservation exceeds usable budget"
            return RC_BUDGET_WARN
        return RC_OK

    def reconcile(mut self, idx: Int, actual_usd: Float64, success: Bool) -> Int:
        if idx < 0 or idx >= len(self.entries):
            return RC_INVALID_ARG
        if self.entries[idx].status != STATUS_RESERVED:
            return RC_INVALID_STATE
        self.entries[idx].status = (
            STATUS_COMPLETED if success else STATUS_FAILED
        )
        self.entries[idx].actual_usd = round4(actual_usd)
        self.entries[idx].reserved_usd = 0.0
        return RC_OK

    def refund(mut self, idx: Int) -> Int:
        if idx < 0 or idx >= len(self.entries):
            return RC_INVALID_ARG
        if self.entries[idx].status != STATUS_RESERVED:
            return RC_INVALID_STATE
        self.entries[idx].status = STATUS_REFUNDED
        self.entries[idx].reserved_usd = 0.0
        return RC_OK


# ---------------------------------------------------------------------------
# Self-test (parity with Rust/Go governance tests)
# ---------------------------------------------------------------------------

def check(label: String, condition: Bool) raises:
    if not condition:
        print("  FAIL ", label)
        raise Error("assertion failed: " + label)
    print("  ok   ", label)


def make_manifest_stages() -> List[Stage]:
    var stages = List[Stage]()
    stages.append(Stage("research", False, "research-director"))
    stages.append(Stage("proposal", True, "proposal-director"))
    stages.append(Stage("script", False, "script-director"))
    return stages^


def main() raises:
    # 1. Manifest validation
    var stages = make_manifest_stages()
    check(
        "valid manifest accepted",
        validate_manifest(
            "demo", "1.0", "talking_head", "production", "guided", stages
        )
        == RC_OK,
    )
    var bad_stages = List[Stage]()
    bad_stages.append(Stage("a", False, ""))
    bad_stages.append(Stage("a", False, ""))
    check(
        "duplicate stage rejected",
        validate_manifest("demo", "1.0", "", "", "", bad_stages)
        == RC_DUPLICATE_STAGE,
    )
    check(
        "invalid category rejected",
        validate_manifest("demo", "1.0", "bogus", "", "", stages)
        == RC_INVALID_ARG,
    )
    check(
        "stage order preserved",
        stage_order(stages) == ["research", "proposal", "script"],
    )
    check(
        "gate default resolved",
        stage_human_approval_default(stages, "proposal")
        and not stage_human_approval_default(stages, "research"),
    )
    check(
        "extension denied by default",
        check_extension_permitted("custom_scripts", False, False, False, False)
        == RC_EXTENSION_DENIED,
    )
    check(
        "extension permitted when true",
        check_extension_permitted("custom_tools", False, False, False, True)
        == RC_OK,
    )
    check(
        "unknown extension rejected",
        check_extension_permitted("x", True, True, True, True)
        == RC_UNKNOWN_EXTENSION,
    )

    # 2. Checkpoint gate + prerequisites + artifacts
    var empty_artifacts = List[String]()
    var proposal_artifacts: List[String] = ["proposal_packet"]

    check(
        "gate blocks unapproved completed proposal",
        check_stage_write(
            stages,
            "proposal",
            "completed",
            "guided",
            False,
            False,
            proposal_artifacts,
            True,
            ["completed"],
            [False],
        )
        == RC_APPROVAL_SINGLE,
    )
    check(
        "gate allows awaiting_human proposal",
        check_stage_write(
            stages,
            "proposal",
            "awaiting_human",
            "guided",
            False,
            False,
            proposal_artifacts,
            False,
            ["completed"],
            [False],
        )
        == RC_OK,
    )
    check(
        "prerequisite blocks script before research",
        check_stage_write(
            stages,
            "script",
            "completed",
            "guided",
            False,
            False,
            ["script"],
            False,
            ["missing", "completed"],
            [False, True],
        )
        == RC_PREREQUISITE,
    )
    check(
        "prerequisite blocks if gated predecessor unapproved",
        check_stage_write(
            stages,
            "script",
            "completed",
            "guided",
            False,
            False,
            ["script"],
            False,
            ["completed", "completed"],
            [False, False],
        )
        == RC_PREREQUISITE,
    )
    check(
        "missing canonical artifact rejected",
        check_stage_write(
            stages,
            "research",
            "completed",
            "guided",
            False,
            False,
            empty_artifacts,
            False,
            [],
            [],
        )
        == RC_MISSING_ARTIFACT,
    )
    check(
        "completed proposal with approval accepted",
        check_stage_write(
            stages,
            "proposal",
            "completed",
            "guided",
            False,
            True,
            proposal_artifacts,
            True,
            ["completed"],
            [False],
        )
        == RC_OK,
    )
    check(
        "in_progress skips artifact requirement",
        check_stage_write(
            stages,
            "research",
            "in_progress",
            "guided",
            False,
            False,
            empty_artifacts,
            False,
            [],
            [],
        )
        == RC_OK,
    )
    check(
        "next stage skips completed",
        next_stage(stages, ["research"]) == "proposal",
    )

    # 3. Cost tracker
    var tracker = CostTracker(MODE_WARN)
    tracker.approve_tool("ffmpeg")
    var e0 = tracker.estimate("ffmpeg", "render", 0.25)
    check("reserve allowed", tracker.reserve(e0) == RC_OK)
    check(
        "reserved held before reconcile",
        tracker.reserved() == 0.25 and tracker.snapshot().total_reserved_usd == 0.25,
    )
    check("reconcile ok", tracker.reconcile(e0, 0.20, True) == RC_OK)
    check("spent after reconcile", tracker.spent() == 0.20)
    check("spent stored rounded", tracker.entries[0].actual_usd == 0.20)

    var e1 = tracker.estimate("ffmpeg", "render2", 0.1)
    check("double reserve rejected", tracker.reconcile(e1, 0.1, True) == RC_INVALID_STATE)

    var e2 = tracker.estimate("paid_video", "clip", 0.10)
    check("new paid tool needs approval", tracker.reserve(e2) == RC_APPROVAL_TOOL)
    tracker.approve_tool("paid_video")
    check("after approval reserve ok", tracker.reserve(e2) == RC_OK)
    check("refund ok", tracker.refund(e2) == RC_OK)
    check("refund clears reserved", tracker.reserved() == 0.0)

    var e3 = tracker.estimate("ffmpeg", "big", 0.60)
    check("single action threshold enforced", tracker.reserve(e3) == RC_APPROVAL_SINGLE)

    var cap = CostTracker(MODE_CAP)
    cap.budget_total_usd = 1.0
    cap.approve_tool("paid")
    var c1b = cap.estimate("other", "job", 0.30)
    check("unapproved tool blocked", cap.reserve(c1b) == RC_APPROVAL_TOOL)
    cap.approve_tool("paid")
    var c2 = cap.estimate("paid", "job", 0.45)
    var c3 = cap.estimate("paid", "job", 0.45)
    var c4 = cap.estimate("paid", "job", 0.45)
    check("cap first reserve ok", cap.reserve(c2) == RC_OK)
    check("cap second reserve ok", cap.reserve(c3) == RC_OK)
    check("cap third hits cap", cap.reserve(c4) == RC_BUDGET_CAP)

    var obs = CostTracker(MODE_OBSERVE)
    var o0 = obs.estimate("new", "job", 0.75)
    check("observe allows without approval", obs.reserve(o0) == RC_OK)

    # 4. Manifest JSON loading (normalized export of upstream pipeline_defs/*.yaml)
    var os = Python.import_module("os")
    var glob = Python.import_module("glob")
    var env_dir = os.environ.get(
        "OPENMONTAGE_MANIFESTS_DIR", "04_KINETIC/openmontage_mojo/manifests_json"
    )
    var manifests_dir = String(env_dir)
    var files = glob.glob(manifests_dir + "/*.json")
    var loaded = 0
    var valid = 0
    for file_path in files:
        var manifest = load_manifest_json(String(file_path))
        loaded += 1
        if validate_manifest_fields(manifest) == RC_OK:
            valid += 1
    check("13 exported manifests load", loaded == 13)
    check("all exported manifests validate", valid == 13)

    var anim = load_manifest_json(manifests_dir + "/animation.json")
    check(
        "animation fields loaded",
        anim.name == "animation"
        and anim.version == "2.0"
        and anim.category == "animation"
        and anim.stability == "production"
        and anim.default_checkpoint_policy == "guided",
    )
    check(
        "animation stage order loaded",
        stage_order(anim.stages)
        == [
            "research",
            "proposal",
            "script",
            "scene_plan",
            "assets",
            "edit",
            "compose",
            "publish",
        ],
    )
    check(
        "animation gate defaults loaded",
        stage_human_approval_default(anim.stages, "proposal")
        and not stage_human_approval_default(anim.stages, "research")
        and not stage_human_approval_default(anim.stages, "edit")
        and stage_human_approval_default(anim.stages, "publish"),
    )
    check(
        "animation extension flags loaded",
        anim.custom_scripts
        and anim.custom_playbooks
        and anim.custom_skills
        and not anim.custom_tools,
    )
    check(
        "manifest skill loaded",
        stage_skill(anim.stages, "proposal") == "pipelines/animation/proposal-director",
    )
    var smoke = load_manifest_json(manifests_dir + "/framework-smoke.json")
    check(
        "missing extensions fail closed",
        not smoke.custom_scripts
        and not smoke.custom_playbooks
        and not smoke.custom_skills
        and not smoke.custom_tools,
    )
    check(
        "manifest missing keys rejected",
        manifest_json_is_rejected("{\"name\": \"x\"}"),
    )
    check(
        "manifest bad category rejected",
        validate_manifest(
            "demo", "1.0", "bogus", "", "", [Stage("a", False, "")]
        )
        == RC_INVALID_ARG,
    )
    check(
        "loaded manifest passes checkpoint gate",
        check_stage_write(
            anim.stages,
            "proposal",
            "completed",
            anim.default_checkpoint_policy,
            False,
            True,
            ["proposal_packet"],
            True,
            ["completed"],
            [stage_human_approval_default(anim.stages, "research")],
        )
        == RC_OK,
    )

    print("SELF-TEST: PASS (all Mojo assertions)")
