package openmontage

import (
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"time"
)

var AllKnownStages = []string{
	"research", "proposal", "idea", "script", "scene_plan",
	"assets", "edit", "compose", "publish",
}

var CanonicalStageArtifacts = map[string]string{
	"research":   "research_brief",
	"proposal":   "proposal_packet",
	"idea":       "brief",
	"script":     "script",
	"scene_plan": "scene_plan",
	"assets":     "asset_manifest",
	"edit":       "edit_decisions",
	"compose":    "render_report",
	"publish":    "publish_log",
}

var knownArtifacts = map[string]bool{
	"action_timeline": true, "asset_manifest": true, "brief": true,
	"character_design": true, "character_qa_report": true, "cost_log": true,
	"decision_log": true, "edit_decisions": true, "final_review": true,
	"pose_library": true, "proposal_packet": true, "publish_log": true,
	"render_report": true, "research_brief": true, "review": true,
	"rig_plan": true, "scene_plan": true, "script": true,
	"source_media_review": true, "video_analysis_brief": true,
}

var validStatuses = map[string]bool{
	"completed": true, "failed": true, "awaiting_human": true, "in_progress": true,
}

var validCheckpointPolicies = map[string]bool{
	"guided": true, "manual_all": true, "auto_noncreative": true,
}

type Checkpoint struct {
	Version                string                 `json:"version"`
	ProjectID              string                 `json:"project_id"`
	PipelineType           string                 `json:"pipeline_type"`
	Stage                  string                 `json:"stage"`
	Status                 string                 `json:"status"`
	Timestamp              string                 `json:"timestamp"`
	StylePlaybook          string                 `json:"style_playbook,omitempty"`
	CheckpointPolicy       string                 `json:"checkpoint_policy,omitempty"`
	HumanApprovalRequired  bool                   `json:"human_approval_required"`
	HumanApproved          bool                   `json:"human_approved"`
	Artifacts              map[string]interface{} `json:"artifacts"`
	Review                 interface{}            `json:"review,omitempty"`
	CostSnapshot           interface{}            `json:"cost_snapshot,omitempty"`
	Error                  string                 `json:"error,omitempty"`
	Metadata               interface{}            `json:"metadata,omitempty"`
}

type WriteOptions struct {
	PipelineType          string
	StylePlaybook         string
	CheckpointPolicy      string
	HumanApprovalRequired bool
	HumanApproved         bool
	Review                interface{}
	CostSnapshot          interface{}
	Error                 string
	Metadata              interface{}
	PipelineDefsDir       string
	StylesDir             string
}

func DefaultWriteOptions(defsDir string) WriteOptions {
	return WriteOptions{CheckpointPolicy: "guided", PipelineDefsDir: defsDir}
}

func nowISO() string {
	return time.Now().UTC().Format(time.RFC3339Nano)
}

func checkpointPath(base, projectID, stage string) string {
	return filepath.Join(base, projectID, "checkpoint_"+stage+".json")
}

func markerPath(base, projectID string) string {
	return filepath.Join(base, projectID, "project.json")
}

func decisionLogPath(base, projectID string) string {
	return filepath.Join(base, projectID, "decision_log.json")
}

func validateStyle(style, stylesDir string) error {
	if style == "" || stylesDir == "" {
		return nil
	}
	if strings.ContainsAny(style, `/\`) || strings.Contains(style, "..") {
		return fmt.Errorf("Unknown or invalid style_playbook %q", style)
	}
	if fileExists(filepath.Join(stylesDir, style+".yaml")) ||
		fileExists(filepath.Join(stylesDir, "custom", style+".yaml")) {
		return nil
	}
	return fmt.Errorf("Unknown or invalid style_playbook %q", style)
}

func fileExists(path string) bool {
	info, err := os.Stat(path)
	return err == nil && !info.IsDir()
}

func stageList(pipelineType, defsDir string) ([]string, error) {
	if pipelineType == "" || pipelineType == "unknown" {
		out := make([]string, len(AllKnownStages))
		copy(out, AllKnownStages)
		return out, nil
	}
	manifest, err := LoadPipeline(defsDir, pipelineType)
	if err != nil {
		return nil, err
	}
	return GetStageOrder(manifest), nil
}

func stageRequiresApproval(pipelineType, stage, defsDir string) (bool, bool, error) {
	if pipelineType == "" || pipelineType == "unknown" {
		return false, false, nil
	}
	manifest, err := LoadPipeline(defsDir, pipelineType)
	if err != nil {
		return false, false, fmt.Errorf(
			"Unknown pipeline_type %q — cannot resolve gate policy for stage %q", pipelineType, stage)
	}
	val, found := GetStageHumanApprovalDefault(manifest, stage)
	return val, found, nil
}

func validateArtifactsForStage(stage, status string, artifacts map[string]interface{}) error {
	if artifacts == nil {
		artifacts = map[string]interface{}{}
	}
	if required, ok := CanonicalStageArtifacts[stage]; ok {
		if (status == "completed" || status == "awaiting_human") {
			if _, exists := artifacts[required]; !exists {
				return fmt.Errorf("Stage %q with status %q must include canonical artifact %q",
					stage, status, required)
			}
		}
	}
	if stage == "proposal" && status == "completed" {
		packet, _ := artifacts["proposal_packet"].(map[string]interface{})
		approval, _ := packet["approval"].(map[string]interface{})
		approvalStatus, _ := approval["status"].(string)
		if approvalStatus != "approved" && approvalStatus != "approved_with_changes" {
			return errors.New("A completed proposal checkpoint must include a proposal_packet with approval.status 'approved' or 'approved_with_changes'")
		}
	}
	for name, value := range artifacts {
		if knownArtifacts[name] {
			if _, ok := value.(map[string]interface{}); !ok {
				return fmt.Errorf("Artifact %q must be a JSON object matching its schema", name)
			}
		}
	}
	return nil
}

// ValidateCheckpoint validates stage, status, policy and canonical artifacts.
// pipelineType may be empty to use the canonical stage list.
func ValidateCheckpoint(cp *Checkpoint, pipelineType, defsDir string) error {
	stages, err := stageList(pipelineType, defsDir)
	if err != nil {
		return err
	}
	valid := false
	for _, s := range stages {
		if s == cp.Stage {
			valid = true
			break
		}
	}
	if !valid {
		return fmt.Errorf("Invalid stage: %q for pipeline %q", cp.Stage, pipelineType)
	}
	if !validStatuses[cp.Status] {
		return fmt.Errorf("Invalid status: %q", cp.Status)
	}
	if cp.CheckpointPolicy != "" && !validCheckpointPolicies[cp.CheckpointPolicy] {
		return fmt.Errorf("Invalid checkpoint_policy: %q", cp.CheckpointPolicy)
	}
	if cp.Artifacts == nil {
		return errors.New("Checkpoint artifacts must be a dictionary")
	}
	return validateArtifactsForStage(cp.Stage, cp.Status, cp.Artifacts)
}

func InitProject(base, projectID, title, pipelineType, stylePlaybook, series, stylesDir string) (string, error) {
	if strings.TrimSpace(projectID) == "" || strings.ContainsAny(projectID, `/\`) || strings.Contains(projectID, "..") {
		return "", fmt.Errorf("invalid project_id: %q", projectID)
	}
	if err := validateStyle(stylePlaybook, stylesDir); err != nil {
		return "", err
	}
	projectDir := filepath.Join(base, projectID)
	for _, sub := range []string{"artifacts", "assets/images", "assets/video", "assets/audio", "assets/music", "renders"} {
		if err := os.MkdirAll(filepath.Join(projectDir, sub), 0o755); err != nil {
			return "", err
		}
	}
	marker := map[string]interface{}{}
	if raw, err := os.ReadFile(markerPath(base, projectID)); err == nil {
		_ = json.Unmarshal(raw, &marker)
	}
	if marker == nil {
		marker = map[string]interface{}{}
	}
	if _, ok := marker["version"]; !ok {
		marker["version"] = "1.0"
	}
	if _, ok := marker["created_at"]; !ok {
		marker["created_at"] = nowISO()
	}
	marker["project_id"] = projectID
	marker["title"] = title
	marker["pipeline_type"] = pipelineType
	if stylePlaybook != "" {
		marker["style_playbook"] = stylePlaybook
	}
	if series != "" {
		marker["series"] = series
	}
	raw, err := json.MarshalIndent(marker, "", "  ")
	if err != nil {
		return "", err
	}
	if err := os.WriteFile(markerPath(base, projectID), raw, 0o644); err != nil {
		return "", err
	}
	return projectDir, nil
}

func enforceStagePrerequisites(base, projectID, pipelineType, stage, status, defsDir string) error {
	if status != "awaiting_human" && status != "completed" {
		return nil
	}
	if pipelineType == "" || pipelineType == "unknown" {
		return nil
	}
	stages, err := stageList(pipelineType, defsDir)
	if err != nil {
		return err
	}
	idx := -1
	for i, s := range stages {
		if s == stage {
			idx = i
			break
		}
	}
	if idx < 0 {
		return nil
	}
	var incomplete, unapproved []string
	for _, predecessor := range stages[:idx] {
		path := checkpointPath(base, projectID, predecessor)
		raw, err := os.ReadFile(path)
		if err != nil {
			incomplete = append(incomplete, predecessor)
			continue
		}
		var cp Checkpoint
		if err := json.Unmarshal(raw, &cp); err != nil {
			incomplete = append(incomplete, predecessor)
			continue
		}
		if err := ValidateCheckpoint(&cp, pipelineType, defsDir); err != nil ||
			cp.ProjectID != projectID || cp.PipelineType != pipelineType ||
			cp.Stage != predecessor || cp.Status != "completed" {
			incomplete = append(incomplete, predecessor)
			continue
		}
		requires, _, _ := stageRequiresApproval(pipelineType, predecessor, defsDir)
		if requires && !cp.HumanApproved {
			unapproved = append(unapproved, predecessor)
		}
	}
	if len(incomplete) > 0 || len(unapproved) > 0 {
		details := []string{}
		if len(incomplete) > 0 {
			details = append(details, fmt.Sprintf("incomplete or missing: %v", incomplete))
		}
		if len(unapproved) > 0 {
			details = append(details, fmt.Sprintf("completed without required approval: %v", unapproved))
		}
		return fmt.Errorf("PREREQUISITE VIOLATION: stage %q cannot advance; %s. Pipeline order: %v.",
			stage, strings.Join(details, "; "), stages)
	}
	return nil
}

func archiveSuperseded(path, stage string) {
	raw, err := os.ReadFile(path)
	if err != nil {
		return
	}
	var existing map[string]interface{}
	_ = json.Unmarshal(raw, &existing)
	if status, _ := existing["status"].(string); status == "in_progress" {
		return
	}
	stamp := ""
	if ts, ok := existing["timestamp"].(string); ok {
		var b strings.Builder
		for _, r := range ts {
			if (r >= 'a' && r <= 'z') || (r >= 'A' && r <= 'Z') || (r >= '0' && r <= '9') {
				b.WriteRune(r)
			}
		}
		stamp = b.String()
	}
	if stamp == "" {
		stamp = fmt.Sprintf("%d", time.Now().UnixNano())
	}
	historyDir := filepath.Join(filepath.Dir(path), "history")
	if err := os.MkdirAll(historyDir, 0o755); err != nil {
		return
	}
	target := filepath.Join(historyDir, fmt.Sprintf("checkpoint_%s_%s.json", stage, stamp))
	if fileExists(target) {
		target = filepath.Join(historyDir, fmt.Sprintf("checkpoint_%s_%s_1.json", stage, stamp))
	}
	_ = os.WriteFile(target, raw, 0o644)
}

func mergeDecisionLog(base, projectID string, newLog map[string]interface{}) error {
	path := decisionLogPath(base, projectID)
	existing := map[string]interface{}{}
	if raw, err := os.ReadFile(path); err == nil {
		_ = json.Unmarshal(raw, &existing)
	}
	if existing == nil {
		existing = map[string]interface{}{}
	}
	if _, ok := existing["version"]; !ok {
		existing["version"] = "1.0"
	}
	if _, ok := existing["project_id"]; !ok {
		existing["project_id"] = projectID
	}
	decisions, _ := existing["decisions"].([]interface{})
	if decisions == nil {
		decisions = []interface{}{}
	}
	ids := map[string]bool{}
	for _, d := range decisions {
		if dm, ok := d.(map[string]interface{}); ok {
			if id, ok := dm["decision_id"].(string); ok {
				ids[id] = true
			}
		}
	}
	if incoming, ok := newLog["decisions"].([]interface{}); ok {
		for _, d := range incoming {
			if dm, ok := d.(map[string]interface{}); ok {
				if id, ok := dm["decision_id"].(string); ok {
					if ids[id] {
						continue
					}
					ids[id] = true
				}
			}
			decisions = append(decisions, d)
		}
	}
	existing["decisions"] = decisions
	raw, err := json.MarshalIndent(existing, "", "  ")
	if err != nil {
		return err
	}
	if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
		return err
	}
	return os.WriteFile(path, raw, 0o644)
}

func WriteCheckpoint(base, projectID, stage, status string, artifacts map[string]interface{}, opts WriteOptions) (string, error) {
	if artifacts == nil {
		artifacts = map[string]interface{}{}
	}
	// Backfill identity from project marker.
	if opts.PipelineType == "" || opts.StylePlaybook == "" {
		if raw, err := os.ReadFile(markerPath(base, projectID)); err == nil {
			var marker map[string]interface{}
			if json.Unmarshal(raw, &marker) == nil {
				if opts.PipelineType == "" {
					if s, ok := marker["pipeline_type"].(string); ok {
						opts.PipelineType = s
					}
				}
				if opts.StylePlaybook == "" {
					if s, ok := marker["style_playbook"].(string); ok {
						opts.StylePlaybook = s
					}
				}
			}
		}
	}
	if err := validateStyle(opts.StylePlaybook, opts.StylesDir); err != nil {
		return "", err
	}
	stages, err := stageList(opts.PipelineType, opts.PipelineDefsDir)
	if err != nil {
		return "", err
	}
	valid := false
	for _, s := range stages {
		if s == stage {
			valid = true
			break
		}
	}
	if !valid {
		return "", fmt.Errorf("Invalid stage: %q for pipeline %q", stage, opts.PipelineType)
	}
	if !validStatuses[status] {
		return "", fmt.Errorf("Invalid status: %q", status)
	}

	manifestGate := false
	if opts.PipelineType != "" && opts.PipelineType != "unknown" {
		manifestGate, _, err = stageRequiresApproval(opts.PipelineType, stage, opts.PipelineDefsDir)
		if err != nil {
			return "", err
		}
	}
	gated := manifestGate || opts.HumanApprovalRequired
	if gated {
		opts.HumanApprovalRequired = true
		if status == "completed" && !opts.HumanApproved {
			source := "human_approval_required=true was passed by the caller"
			if manifestGate {
				source = fmt.Sprintf("human_approval_default: true in the %q manifest", opts.PipelineType)
			}
			return "", fmt.Errorf("GATE VIOLATION: stage %q requires human approval (%s) but status='completed' was written without human_approved=true. Write status='awaiting_human', present the artifact summary to the user, END YOUR TURN, and only after the user approves re-write with status='completed', human_approved=true.", stage, source)
		}
	}

	if err := enforceStagePrerequisites(base, projectID, opts.PipelineType, stage, status, opts.PipelineDefsDir); err != nil {
		return "", err
	}

	if logVal, ok := artifacts["decision_log"]; ok {
		if _, isObj := logVal.(map[string]interface{}); isObj {
			ref := decisionLogPath(base, projectID)
			if packet, ok := artifacts["proposal_packet"].(map[string]interface{}); ok {
				if plan, ok := packet["production_plan"].(map[string]interface{}); ok {
					plan["decision_log_ref"] = ref
				}
			}
			if report, ok := artifacts["render_report"].(map[string]interface{}); ok {
				report["decision_log_ref"] = ref
			}
		}
	}

	pipelineType := opts.PipelineType
	if pipelineType == "" {
		pipelineType = "unknown"
	}
	policy := opts.CheckpointPolicy
	if policy == "" {
		policy = "guided"
	}
	cp := &Checkpoint{
		Version:               "1.0",
		ProjectID:             projectID,
		PipelineType:          pipelineType,
		Stage:                 stage,
		Status:                status,
		Timestamp:             nowISO(),
		StylePlaybook:         opts.StylePlaybook,
		CheckpointPolicy:      policy,
		HumanApprovalRequired: opts.HumanApprovalRequired,
		HumanApproved:         opts.HumanApproved,
		Artifacts:             artifacts,
		Review:                opts.Review,
		CostSnapshot:          opts.CostSnapshot,
		Error:                 opts.Error,
		Metadata:              opts.Metadata,
	}
	if err := ValidateCheckpoint(cp, opts.PipelineType, opts.PipelineDefsDir); err != nil {
		return "", err
	}
	if logVal, ok := artifacts["decision_log"]; ok {
		if logMap, ok := logVal.(map[string]interface{}); ok {
			if err := mergeDecisionLog(base, projectID, logMap); err != nil {
				return "", err
			}
		}
	}

	path := checkpointPath(base, projectID, stage)
	if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
		return "", err
	}
	tmpPath := path + ".tmp"
	raw, err := json.MarshalIndent(cp, "", "  ")
	if err != nil {
		return "", err
	}
	if err := os.WriteFile(tmpPath, raw, 0o644); err != nil {
		return "", err
	}
	archiveSuperseded(path, stage)
	if err := os.Rename(tmpPath, path); err != nil {
		_ = os.Remove(tmpPath)
		return "", err
	}
	return path, nil
}

func ReadCheckpoint(base, projectID, stage, defsDir string) (*Checkpoint, error) {
	path := checkpointPath(base, projectID, stage)
	raw, err := os.ReadFile(path)
	if err != nil {
		if os.IsNotExist(err) {
			return nil, nil
		}
		return nil, err
	}
	var cp Checkpoint
	if err := json.Unmarshal(raw, &cp); err != nil {
		return nil, fmt.Errorf("invalid checkpoint JSON: %v", err)
	}
	if err := ValidateCheckpoint(&cp, cp.PipelineType, defsDir); err != nil {
		return nil, err
	}
	return &cp, nil
}

func GetLatestCheckpoint(base, projectID, defsDir string) (*Checkpoint, error) {
	projectDir := filepath.Join(base, projectID)
	entries, err := os.ReadDir(projectDir)
	if err != nil {
		if os.IsNotExist(err) {
			return nil, nil
		}
		return nil, err
	}
	type item struct {
		mod  time.Time
		path string
	}
	var items []item
	for _, e := range entries {
		name := e.Name()
		if strings.HasPrefix(name, "checkpoint_") && strings.HasSuffix(name, ".json") {
			info, err := e.Info()
			if err != nil {
				continue
			}
			items = append(items, item{info.ModTime(), filepath.Join(projectDir, name)})
		}
	}
	if len(items) == 0 {
		return nil, nil
	}
	sort.Slice(items, func(i, j int) bool { return items[i].mod.After(items[j].mod) })
	raw, err := os.ReadFile(items[0].path)
	if err != nil {
		return nil, err
	}
	var cp Checkpoint
	if err := json.Unmarshal(raw, &cp); err != nil {
		return nil, fmt.Errorf("invalid checkpoint JSON: %v", err)
	}
	if err := ValidateCheckpoint(&cp, cp.PipelineType, defsDir); err != nil {
		return nil, err
	}
	return &cp, nil
}

func GetCompletedStages(base, projectID, pipelineType, defsDir string) ([]string, error) {
	stages, err := stageList(pipelineType, defsDir)
	if err != nil {
		return nil, err
	}
	completed := []string{}
	for _, stage := range stages {
		cp, err := ReadCheckpoint(base, projectID, stage, defsDir)
		if err != nil || cp == nil {
			continue
		}
		if cp.Status == "completed" && (pipelineType == "" || cp.PipelineType == pipelineType) {
			completed = append(completed, stage)
		}
	}
	return completed, nil
}

func GetNextStage(base, projectID, pipelineType, defsDir string) (string, bool, error) {
	stages := append([]string{}, AllKnownStages...)
	if pipelineType != "" && pipelineType != "unknown" {
		var err error
		stages, err = stageList(pipelineType, defsDir)
		if err != nil {
			return "", false, err
		}
	}
	completed, err := GetCompletedStages(base, projectID, pipelineType, defsDir)
	if err != nil {
		return "", false, err
	}
	done := map[string]bool{}
	for _, s := range completed {
		done[s] = true
	}
	for _, s := range stages {
		if !done[s] {
			return s, true, nil
		}
	}
	return "", false, nil
}
