package openmontage

import (
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"math"
	"os"
	"path/filepath"
	"sort"
	"time"
)

type BudgetMode string

const (
	BudgetObserve BudgetMode = "observe"
	BudgetWarn    BudgetMode = "warn"
	BudgetCap     BudgetMode = "cap"
)

type EntryStatus string

const (
	StatusEstimated EntryStatus = "estimated"
	StatusReserved  EntryStatus = "reserved"
	StatusCompleted EntryStatus = "completed"
	StatusFailed    EntryStatus = "failed"
	StatusRefunded  EntryStatus = "refunded"
)

type BudgetExceededError struct{ Message string }

func (e *BudgetExceededError) Error() string { return e.Message }

type ApprovalRequiredError struct{ Message string }

func (e *ApprovalRequiredError) Error() string { return e.Message }

type InvalidStateError struct{ Message string }

func (e *InvalidStateError) Error() string { return e.Message }

type CostEntry struct {
	ID                   string      `json:"id"`
	Tool                 string      `json:"tool"`
	Operation            string      `json:"operation"`
	Status               EntryStatus `json:"status"`
	EstimatedUSD         float64     `json:"estimated_usd"`
	ReservedUSD          float64     `json:"reserved_usd"`
	ActualUSD            float64     `json:"actual_usd"`
	Timestamp            string      `json:"timestamp"`
	BudgetWarning        *bool       `json:"budget_warning,omitempty"`
	BudgetWarningMessage string      `json:"budget_warning_message,omitempty"`
}

type CostTrackerConfig struct {
	BudgetTotalUSD                  float64
	ReservePct                      float64
	SingleActionApprovalUSD         float64
	RequireApprovalForNewPaidTool   bool
	Mode                            BudgetMode
}

func DefaultCostTrackerConfig() CostTrackerConfig {
	return CostTrackerConfig{
		BudgetTotalUSD:                10.0,
		ReservePct:                    0.10,
		SingleActionApprovalUSD:       0.50,
		RequireApprovalForNewPaidTool: true,
		Mode:                          BudgetWarn,
	}
}

type CostSnapshot struct {
	TotalSpentUSD       float64 `json:"total_spent_usd"`
	TotalReservedUSD    float64 `json:"total_reserved_usd"`
	BudgetRemainingUSD  float64 `json:"budget_remaining_usd"`
}

type persistedCostLog struct {
	Version           string      `json:"version"`
	BudgetTotalUSD    float64     `json:"budget_total_usd"`
	BudgetReservedUSD float64     `json:"budget_reserved_usd"`
	BudgetSpentUSD    float64     `json:"budget_spent_usd"`
	ApprovedTools     []string    `json:"approved_tools"`
	Entries           []CostEntry `json:"entries"`
}

type CostTracker struct {
	Config        CostTrackerConfig
	CostLogPath   string
	Entries       []CostEntry
	approvedTools map[string]bool
}

func round4(v float64) float64 {
	return math.Round(v*10000) / 10000
}

func newEntryID() string {
	buf := make([]byte, 6)
	if _, err := rand.Read(buf); err == nil {
		return hex.EncodeToString(buf)
	}
	return fmt.Sprintf("%012x", time.Now().UnixNano()&0xffffffffffff)
}

func NewCostTracker(config CostTrackerConfig, costLogPath string) (*CostTracker, error) {
	t := &CostTracker{
		Config:        config,
		CostLogPath:   costLogPath,
		approvedTools: map[string]bool{},
	}
	if costLogPath != "" {
		if _, err := os.Stat(costLogPath); err == nil {
			raw, err := os.ReadFile(costLogPath)
			if err != nil {
				return nil, err
			}
			var data persistedCostLog
			if err := json.Unmarshal(raw, &data); err != nil {
				return nil, &InvalidStateError{Message: fmt.Sprintf("invalid cost log: %v", err)}
			}
			t.Entries = data.Entries
			if data.BudgetTotalUSD != 0 {
				t.Config.BudgetTotalUSD = data.BudgetTotalUSD
			}
			for _, tool := range data.ApprovedTools {
				t.approvedTools[tool] = true
			}
		}
	}
	return t, nil
}

func (t *CostTracker) save() error {
	if t.CostLogPath == "" {
		return nil
	}
	approved := make([]string, 0, len(t.approvedTools))
	for tool := range t.approvedTools {
		approved = append(approved, tool)
	}
	sort.Strings(approved)
	data := persistedCostLog{
		Version:           "1.0",
		BudgetTotalUSD:    t.Config.BudgetTotalUSD,
		BudgetReservedUSD: round4(t.BudgetReservedUSD()),
		BudgetSpentUSD:    round4(t.BudgetSpentUSD()),
		ApprovedTools:     approved,
		Entries:           t.Entries,
	}
	raw, err := json.MarshalIndent(data, "", "  ")
	if err != nil {
		return err
	}
	if dir := filepath.Dir(t.CostLogPath); dir != "." {
		if err := os.MkdirAll(dir, 0o755); err != nil {
			return err
		}
	}
	return os.WriteFile(t.CostLogPath, raw, 0o644)
}

func (t *CostTracker) BudgetReservedUSD() float64 {
	var sum float64
	for _, e := range t.Entries {
		if e.Status == StatusReserved {
			sum += e.ReservedUSD
		}
	}
	return sum
}

func (t *CostTracker) BudgetSpentUSD() float64 {
	var sum float64
	for _, e := range t.Entries {
		if e.Status == StatusCompleted || e.Status == StatusFailed {
			sum += e.ActualUSD
		}
	}
	return sum
}

func (t *CostTracker) BudgetRemainingUSD() float64 {
	return t.Config.BudgetTotalUSD - t.BudgetSpentUSD() - t.BudgetReservedUSD()
}

func (t *CostTracker) UsableBudgetUSD() float64 {
	holdback := t.Config.BudgetTotalUSD * t.Config.ReservePct
	usable := t.BudgetRemainingUSD() - holdback
	if usable < 0 {
		return 0
	}
	return usable
}

func (t *CostTracker) CostSnapshot() CostSnapshot {
	return CostSnapshot{
		TotalSpentUSD:      round4(t.BudgetSpentUSD()),
		TotalReservedUSD:   round4(t.BudgetReservedUSD()),
		BudgetRemainingUSD: round4(t.BudgetRemainingUSD()),
	}
}

func (t *CostTracker) Estimate(tool, operation string, estimatedUSD float64) (string, error) {
	id := newEntryID()
	t.Entries = append(t.Entries, CostEntry{
		ID:           id,
		Tool:         tool,
		Operation:    operation,
		Status:       StatusEstimated,
		EstimatedUSD: round4(estimatedUSD),
		Timestamp:    nowISO(),
	})
	return id, t.save()
}

func (t *CostTracker) findIndex(entryID string) (int, error) {
	for i, e := range t.Entries {
		if e.ID == entryID {
			return i, nil
		}
	}
	return -1, fmt.Errorf("Cost entry %q not found", entryID)
}

func requireStatus(e CostEntry, expected EntryStatus, operation string) error {
	if e.Status != expected {
		return &InvalidStateError{Message: fmt.Sprintf(
			"Cannot %s cost entry %q with status %q; expected %q",
			operation, e.ID, e.Status, expected)}
	}
	return nil
}

func (t *CostTracker) Reserve(entryID string) error {
	idx, err := t.findIndex(entryID)
	if err != nil {
		return err
	}
	if err := requireStatus(t.Entries[idx], StatusEstimated, "reserve"); err != nil {
		return err
	}
	estimated := t.Entries[idx].EstimatedUSD
	tool := t.Entries[idx].Tool
	mode := t.Config.Mode

	if estimated > t.Config.SingleActionApprovalUSD && mode != BudgetObserve {
		return &ApprovalRequiredError{Message: fmt.Sprintf(
			"Action costs $%.2f, exceeds single-action threshold $%.2f",
			estimated, t.Config.SingleActionApprovalUSD)}
	}
	if t.Config.RequireApprovalForNewPaidTool && estimated > 0 && !t.approvedTools[tool] && mode != BudgetObserve {
		return &ApprovalRequiredError{Message: fmt.Sprintf(
			"First paid use of tool %q requires approval", tool)}
	}
	usable := t.UsableBudgetUSD()
	var warning string
	if estimated > usable {
		warning = fmt.Sprintf("Reservation of $%.2f exceeds usable budget $%.2f", estimated, usable)
		if mode == BudgetCap {
			return &BudgetExceededError{Message: warning}
		}
	}
	entry := &t.Entries[idx]
	entry.Status = StatusReserved
	entry.ReservedUSD = estimated
	entry.Timestamp = nowISO()
	if warning != "" && mode == BudgetWarn {
		flag := true
		entry.BudgetWarning = &flag
		entry.BudgetWarningMessage = warning
	}
	return t.save()
}

func (t *CostTracker) ApproveTool(tool string) error {
	t.approvedTools[tool] = true
	return t.save()
}

func (t *CostTracker) Reconcile(entryID string, actualUSD float64, success bool) error {
	idx, err := t.findIndex(entryID)
	if err != nil {
		return err
	}
	if err := requireStatus(t.Entries[idx], StatusReserved, "reconcile"); err != nil {
		return err
	}
	entry := &t.Entries[idx]
	if success {
		entry.Status = StatusCompleted
	} else {
		entry.Status = StatusFailed
	}
	entry.ActualUSD = round4(actualUSD)
	entry.ReservedUSD = 0
	entry.Timestamp = nowISO()
	return t.save()
}

func (t *CostTracker) Refund(entryID string) error {
	idx, err := t.findIndex(entryID)
	if err != nil {
		return err
	}
	if err := requireStatus(t.Entries[idx], StatusReserved, "refund"); err != nil {
		return err
	}
	entry := &t.Entries[idx]
	entry.Status = StatusRefunded
	entry.ReservedUSD = 0
	entry.Timestamp = nowISO()
	return t.save()
}
