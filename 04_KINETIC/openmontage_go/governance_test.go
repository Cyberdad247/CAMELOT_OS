package openmontage

import (
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

const smokeManifest = `name: framework-smoke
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
`

func setup(t *testing.T, tag string) (defs, projects string) {
	t.Helper()
	root := t.TempDir()
	defs = filepath.Join(root, "pipeline_defs")
	projects = filepath.Join(root, "projects")
	if err := os.MkdirAll(defs, 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.MkdirAll(projects, 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(defs, "framework-smoke.yaml"), []byte(smokeManifest), 0o644); err != nil {
		t.Fatal(err)
	}
	return defs, projects
}

func researchArtifacts() map[string]interface{} {
	return map[string]interface{}{
		"research_brief": map[string]interface{}{"version": "1.0", "topic": "smoke"},
	}
}

func scriptArtifacts() map[string]interface{} {
	return map[string]interface{}{
		"script": map[string]interface{}{
			"version":                "1.0",
			"title":                  "Smoke",
			"total_duration_seconds": 1.0,
			"sections": []interface{}{
				map[string]interface{}{
					"id": "s1", "text": "One second.", "start_seconds": 0.0, "end_seconds": 1.0,
				},
			},
		},
	}
}

func TestManifestLoaderValidatesSmokePipeline(t *testing.T) {
	defs, _ := setup(t, "manifest")
	m, err := LoadPipeline(defs, "framework-smoke")
	if err != nil {
		t.Fatal(err)
	}
	order := GetStageOrder(m)
	if len(order) != 2 || order[0] != "research" || order[1] != "script" {
		t.Fatalf("unexpected stage order: %v", order)
	}
	if v, ok := GetStageHumanApprovalDefault(m, "research"); !ok || !v {
		t.Fatalf("expected research gated, got %v %v", v, ok)
	}
	if _, ok := GetStageHumanApprovalDefault(m, "missing"); ok {
		t.Fatal("missing stage should not be found")
	}
	if err := CheckExtensionPermitted(m, "custom_scripts"); err == nil {
		t.Fatal("extensions default to false per pipeline_loader.py")
	}
	if _, err := LoadPipeline(defs, "does-not-exist"); err == nil {
		t.Fatal("missing manifest must fail")
	}
	if _, err := LoadPipeline(defs, "../escape"); err == nil {
		t.Fatal("path traversal must fail")
	}
}

func TestGateViolationBlocksUnapprovedCompletion(t *testing.T) {
	defs, projects := setup(t, "gate")
	if _, err := InitProject(projects, "run", "Run", "framework-smoke", "", "", ""); err != nil {
		t.Fatal(err)
	}
	opts := DefaultWriteOptions(defs)
	opts.PipelineType = "framework-smoke"
	_, err := WriteCheckpoint(projects, "run", "research", "completed", researchArtifacts(), opts)
	if err == nil || !strings.Contains(err.Error(), "GATE VIOLATION") {
		t.Fatalf("expected GATE VIOLATION, got %v", err)
	}

	path, err := WriteCheckpoint(projects, "run", "research", "awaiting_human", researchArtifacts(), opts)
	if err != nil {
		t.Fatal(err)
	}
	raw, _ := os.ReadFile(path)
	var saved map[string]interface{}
	_ = json.Unmarshal(raw, &saved)
	if saved["status"] != "awaiting_human" || saved["human_approval_required"] != true {
		t.Fatalf("unexpected checkpoint: %v", saved)
	}
}

func TestLaterStageCannotSkipMissingPredecessor(t *testing.T) {
	defs, projects := setup(t, "prereq")
	if _, err := InitProject(projects, "run", "Run", "framework-smoke", "", "", ""); err != nil {
		t.Fatal(err)
	}
	opts := DefaultWriteOptions(defs)
	opts.PipelineType = "framework-smoke"
	opts.HumanApproved = true
	_, err := WriteCheckpoint(projects, "run", "script", "completed", scriptArtifacts(), opts)
	if err == nil || !strings.Contains(err.Error(), "PREREQUISITE VIOLATION") {
		t.Fatalf("expected PREREQUISITE VIOLATION, got %v", err)
	}
}

func TestPrerequisiteChainAdvancesAfterApproval(t *testing.T) {
	defs, projects := setup(t, "chain")
	if _, err := InitProject(projects, "run", "Run", "framework-smoke", "", "", ""); err != nil {
		t.Fatal(err)
	}
	opts := DefaultWriteOptions(defs)
	opts.PipelineType = "framework-smoke"
	opts.HumanApproved = true
	if _, err := WriteCheckpoint(projects, "run", "research", "completed", researchArtifacts(), opts); err != nil {
		t.Fatal(err)
	}
	next, ok, err := GetNextStage(projects, "run", "framework-smoke", defs)
	if err != nil || !ok || next != "script" {
		t.Fatalf("expected script, got %q %v %v", next, ok, err)
	}
	if _, err := WriteCheckpoint(projects, "run", "script", "completed", scriptArtifacts(), opts); err != nil {
		t.Fatal(err)
	}
	if _, ok, err := GetNextStage(projects, "run", "framework-smoke", defs); err != nil || ok {
		t.Fatalf("expected no next stage, got ok=%v err=%v", ok, err)
	}
	cp, err := ReadCheckpoint(projects, "run", "script", defs)
	if err != nil || cp == nil || cp.Status != "completed" {
		t.Fatalf("unexpected checkpoint: %+v %v", cp, err)
	}
}

func TestInProgressHeartbeatIsAllowed(t *testing.T) {
	defs, projects := setup(t, "heartbeat")
	if _, err := InitProject(projects, "run", "Run", "framework-smoke", "", "", ""); err != nil {
		t.Fatal(err)
	}
	opts := DefaultWriteOptions(defs)
	opts.PipelineType = "framework-smoke"
	if _, err := WriteCheckpoint(projects, "run", "script", "in_progress", map[string]interface{}{}, opts); err != nil {
		t.Fatal(err)
	}
}

func TestUnapprovedCompletedPredecessorBlocksAdvance(t *testing.T) {
	defs, projects := setup(t, "unapproved")
	if _, err := InitProject(projects, "run", "Run", "framework-smoke", "", "", ""); err != nil {
		t.Fatal(err)
	}
	opts := DefaultWriteOptions(defs)
	opts.PipelineType = "framework-smoke"
	path, err := WriteCheckpoint(projects, "run", "research", "awaiting_human", researchArtifacts(), opts)
	if err != nil {
		t.Fatal(err)
	}
	raw, _ := os.ReadFile(path)
	var cp map[string]interface{}
	_ = json.Unmarshal(raw, &cp)
	cp["status"] = "completed"
	cp["human_approved"] = false
	raw, _ = json.MarshalIndent(cp, "", "  ")
	_ = os.WriteFile(path, raw, 0o644)

	opts.HumanApproved = true
	_, err = WriteCheckpoint(projects, "run", "script", "completed", scriptArtifacts(), opts)
	if err == nil || !strings.Contains(err.Error(), "completed without required approval") {
		t.Fatalf("expected approval error, got %v", err)
	}
}

func TestCostWarnModeMarksOverBudgetReservationAndPersists(t *testing.T) {
	logPath := filepath.Join(t.TempDir(), "cost_log.json")
	cfg := CostTrackerConfig{
		BudgetTotalUSD:                1.0,
		ReservePct:                    0.0,
		SingleActionApprovalUSD:       99.0,
		RequireApprovalForNewPaidTool: false,
		Mode:                          BudgetWarn,
	}
	tracker, err := NewCostTracker(cfg, logPath)
	if err != nil {
		t.Fatal(err)
	}
	id, err := tracker.Estimate("paid_video", "generate", 2.0)
	if err != nil {
		t.Fatal(err)
	}
	if err := tracker.Reserve(id); err != nil {
		t.Fatal(err)
	}
	e := tracker.Entries[0]
	if e.Status != StatusReserved || e.ReservedUSD != 2.0 {
		t.Fatalf("unexpected entry: %+v", e)
	}
	if e.BudgetWarning == nil || !*e.BudgetWarning || !strings.Contains(e.BudgetWarningMessage, "exceeds usable budget") {
		t.Fatalf("missing warning: %+v", e)
	}
	raw, err := os.ReadFile(logPath)
	if err != nil {
		t.Fatal(err)
	}
	var persisted map[string]interface{}
	if err := json.Unmarshal(raw, &persisted); err != nil {
		t.Fatal(err)
	}
	entries := persisted["entries"].([]interface{})
	if entries[0].(map[string]interface{})["budget_warning"] != true {
		t.Fatalf("warning not persisted: %v", persisted)
	}
}

func TestCostToolApprovalsPersistAndLifecycleIsStrict(t *testing.T) {
	logPath := filepath.Join(t.TempDir(), "cost_log.json")
	{
		tracker, err := NewCostTracker(DefaultCostTrackerConfig(), logPath)
		if err != nil {
			t.Fatal(err)
		}
		if err := tracker.ApproveTool("paid_video"); err != nil {
			t.Fatal(err)
		}
	}
	tracker, err := NewCostTracker(DefaultCostTrackerConfig(), logPath)
	if err != nil {
		t.Fatal(err)
	}
	id, _ := tracker.Estimate("paid_video", "generate", 0.01)
	if err := tracker.Reserve(id); err != nil {
		t.Fatal(err)
	}
	if tracker.Entries[len(tracker.Entries)-1].Status != StatusReserved {
		t.Fatal("expected reserved")
	}
	var invalid *InvalidStateError
	if err := tracker.Reserve(id); !errors.As(err, &invalid) {
		t.Fatalf("double reserve must be invalid state, got %v", err)
	}
	if err := tracker.Reconcile(id, 0.008, true); err != nil {
		t.Fatal(err)
	}
	if err := tracker.Refund(id); !errors.As(err, &invalid) {
		t.Fatalf("refund after completion must be invalid state, got %v", err)
	}
	if got := tracker.BudgetSpentUSD(); got < 0.0079 || got > 0.0081 {
		t.Fatalf("unexpected spend: %v", got)
	}
}

func TestCostReserveRequiresApprovalAndCapBlocks(t *testing.T) {
	tracker, _ := NewCostTracker(CostTrackerConfig{
		BudgetTotalUSD: 1.0, ReservePct: 0.0, SingleActionApprovalUSD: 0.5,
		RequireApprovalForNewPaidTool: false, Mode: BudgetCap,
	}, "")
	id, _ := tracker.Estimate("paid_video", "generate", 0.6)
	var approval *ApprovalRequiredError
	if err := tracker.Reserve(id); !errors.As(err, &approval) {
		t.Fatalf("expected approval error, got %v", err)
	}
	capTracker, _ := NewCostTracker(CostTrackerConfig{
		BudgetTotalUSD: 1.0, ReservePct: 0.0, SingleActionApprovalUSD: 99.0,
		RequireApprovalForNewPaidTool: false, Mode: BudgetCap,
	}, "")
	big, _ := capTracker.Estimate("paid_video", "generate", 2.0)
	var exceeded *BudgetExceededError
	if err := capTracker.Reserve(big); !errors.As(err, &exceeded) {
		t.Fatalf("expected budget exceeded, got %v", err)
	}
}
