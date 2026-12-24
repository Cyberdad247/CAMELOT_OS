// Package openmontage is a Native-Pentad (Go) port of the OpenMontage
// governance core (pipeline manifests, checkpoint gates, cost budgeting).
//
// Ported from github.com/OpenMontageInc/OpenMontage commit 5e978c76
// (AGPL-3.0): lib/pipeline_loader.py, lib/checkpoint.py, tools/cost_tracker.py.
package openmontage

import (
	"fmt"
	"os"
	"path/filepath"
	"sort"
	"strings"

	"gopkg.in/yaml.v3"
)

type Extensions struct {
	CustomScripts   *bool `yaml:"custom_scripts" json:"custom_scripts,omitempty"`
	CustomPlaybooks *bool `yaml:"custom_playbooks" json:"custom_playbooks,omitempty"`
	CustomSkills    *bool `yaml:"custom_skills" json:"custom_skills,omitempty"`
	CustomTools     *bool `yaml:"custom_tools" json:"custom_tools,omitempty"`
}

type Stage struct {
	Name                string                 `yaml:"name" json:"name"`
	Agent               string                 `yaml:"agent" json:"agent,omitempty"`
	Skill               string                 `yaml:"skill" json:"skill,omitempty"`
	RequiredArtifactsIn []string               `yaml:"required_artifacts_in" json:"required_artifacts_in,omitempty"`
	OptionalArtifactsIn []string               `yaml:"optional_artifacts_in" json:"optional_artifacts_in,omitempty"`
	Produces            []string               `yaml:"produces" json:"produces,omitempty"`
	PreferredTools      []string               `yaml:"preferred_tools" json:"preferred_tools,omitempty"`
	FallbackTools       []string               `yaml:"fallback_tools" json:"fallback_tools,omitempty"`
	RequiredTools       []string               `yaml:"required_tools" json:"required_tools,omitempty"`
	OptionalTools       []string               `yaml:"optional_tools" json:"optional_tools,omitempty"`
	ToolsAvailable      []string               `yaml:"tools_available" json:"tools_available,omitempty"`
	ReviewFocus         []string               `yaml:"review_focus" json:"review_focus,omitempty"`
	CheckpointRequired  *bool                  `yaml:"checkpoint_required" json:"checkpoint_required,omitempty"`
	HumanApproval       bool                   `yaml:"human_approval_default" json:"human_approval_default"`
	SuccessCriteria     []string               `yaml:"success_criteria" json:"success_criteria,omitempty"`
	Condition           string                 `yaml:"condition" json:"condition,omitempty"`
	SubStages           []Stage                `yaml:"sub_stages" json:"sub_stages,omitempty"`
	Extra               map[string]interface{} `yaml:",inline" json:"-"`
}

type PipelineManifest struct {
	Name                     string                 `yaml:"name" json:"name"`
	Version                  string                 `yaml:"version" json:"version"`
	Description              string                 `yaml:"description" json:"description,omitempty"`
	Category                 string                 `yaml:"category" json:"category,omitempty"`
	Stability                string                 `yaml:"stability" json:"stability,omitempty"`
	Stages                   []Stage                `yaml:"stages" json:"stages"`
	DefaultCheckpointPolicy  string                 `yaml:"default_checkpoint_policy" json:"default_checkpoint_policy,omitempty"`
	Extensions               Extensions             `yaml:"extensions" json:"extensions"`
	Extra                    map[string]interface{} `yaml:",inline" json:"-"`
}

var allowedCategories = map[string]bool{
	"talking_head": true, "generated": true, "hybrid": true,
	"screen_recording": true, "animation": true, "cinematic": true,
	"documentary": true, "custom": true,
}

var allowedStabilities = map[string]bool{"production": true, "beta": true}

var allowedPolicies = map[string]bool{
	"guided": true, "manual_all": true, "auto_noncreative": true,
}

var allowedTopLevel = map[string]bool{
	"name": true, "version": true, "description": true, "category": true,
	"stability": true, "compatible_playbooks": true, "required_skills": true,
	"production_modes": true, "stages": true, "default_checkpoint_policy": true,
	"reference_input": true, "metadata": true, "orchestration": true, "extensions": true,
}

func ValidateManifest(m *PipelineManifest) error {
	if strings.TrimSpace(m.Name) == "" {
		return fmt.Errorf("manifest.name is required")
	}
	if strings.TrimSpace(m.Version) == "" {
		return fmt.Errorf("manifest.version is required")
	}
	if len(m.Stages) == 0 {
		return fmt.Errorf("manifest.stages must contain at least one stage")
	}
	if m.Category != "" && !allowedCategories[m.Category] {
		return fmt.Errorf("invalid category: %s", m.Category)
	}
	if m.Stability != "" && !allowedStabilities[m.Stability] {
		return fmt.Errorf("invalid stability: %s", m.Stability)
	}
	if m.DefaultCheckpointPolicy != "" && !allowedPolicies[m.DefaultCheckpointPolicy] {
		return fmt.Errorf("invalid default_checkpoint_policy: %s", m.DefaultCheckpointPolicy)
	}
	for k := range m.Extra {
		if !allowedTopLevel[k] {
			return fmt.Errorf("unknown top-level manifest field: %s", k)
		}
	}
	seen := map[string]bool{}
	for i := range m.Stages {
		st := &m.Stages[i]
		if strings.TrimSpace(st.Name) == "" {
			return fmt.Errorf("stage.name is required")
		}
		if len(st.Extra) > 0 {
			return fmt.Errorf("stage '%s' contains unknown or unsupported fields", st.Name)
		}
		if seen[st.Name] {
			return fmt.Errorf("duplicate stage name: %s", st.Name)
		}
		seen[st.Name] = true
		for _, sub := range st.SubStages {
			if strings.TrimSpace(sub.Name) == "" {
				return fmt.Errorf("sub-stage of '%s' is missing a name", st.Name)
			}
		}
	}
	return nil
}

func LoadPipeline(defsDir, name string) (*PipelineManifest, error) {
	if name == "" || strings.ContainsAny(name, `/\`) || strings.Contains(name, "..") {
		return nil, fmt.Errorf("invalid pipeline name: %s", name)
	}
	path := filepath.Join(defsDir, name+".yaml")
	raw, err := os.ReadFile(path)
	if err != nil {
		return nil, fmt.Errorf("Pipeline manifest not found: %s (%v)", path, err)
	}
	var manifest PipelineManifest
	if err := yaml.Unmarshal(raw, &manifest); err != nil {
		return nil, fmt.Errorf("invalid pipeline manifest: %v", err)
	}
	if err := ValidateManifest(&manifest); err != nil {
		return nil, err
	}
	return &manifest, nil
}

func GetStageOrder(m *PipelineManifest) []string {
	out := make([]string, 0, len(m.Stages))
	for _, st := range m.Stages {
		out = append(out, st.Name)
	}
	return out
}

// GetStageHumanApprovalDefault returns (value, found).
func GetStageHumanApprovalDefault(m *PipelineManifest, stage string) (bool, bool) {
	for _, st := range m.Stages {
		if st.Name == stage {
			return st.HumanApproval, true
		}
	}
	return false, false
}

func GetStageSkill(m *PipelineManifest, stage string) (string, bool) {
	for _, st := range m.Stages {
		if st.Name == stage {
			return st.Skill, st.Skill != ""
		}
	}
	return "", false
}

func GetRequiredTools(m *PipelineManifest) []string {
	set := map[string]bool{}
	add := func(list []string) {
		for _, t := range list {
			set[t] = true
		}
	}
	for _, st := range m.Stages {
		add(st.PreferredTools)
		add(st.FallbackTools)
		add(st.ToolsAvailable)
		add(st.RequiredTools)
		add(st.OptionalTools)
		for _, sub := range st.SubStages {
			add(sub.ToolsAvailable)
			add(sub.RequiredTools)
			add(sub.OptionalTools)
		}
	}
	out := make([]string, 0, len(set))
	for k := range set {
		out = append(out, k)
	}
	sort.Strings(out)
	return out
}

// GetPermittedExtensions matches pipeline_loader.py: default false unless set true.
func GetPermittedExtensions(m *PipelineManifest) map[string]bool {
	val := func(p *bool) bool {
		if p == nil {
			return false
		}
		return *p
	}
	return map[string]bool{
		"custom_scripts":   val(m.Extensions.CustomScripts),
		"custom_playbooks": val(m.Extensions.CustomPlaybooks),
		"custom_skills":    val(m.Extensions.CustomSkills),
		"custom_tools":     val(m.Extensions.CustomTools),
	}
}

func CheckExtensionPermitted(m *PipelineManifest, extensionType string) error {
	permitted := GetPermittedExtensions(m)
	flag, ok := permitted[extensionType]
	if !ok {
		return fmt.Errorf("Unknown extension type: %s", extensionType)
	}
	if !flag {
		return fmt.Errorf("Pipeline '%s' does not permit %s", m.Name, extensionType)
	}
	return nil
}
