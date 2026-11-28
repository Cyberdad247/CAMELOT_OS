// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Invisioned Marketing Inc. All rights reserved.

package main

import (
	"os"
	"path/filepath"
	"testing"
	"time"
)

func TestWorldTreeWatcherLifecycle(t *testing.T) {
	tmpDir, err := os.MkdirTemp("", "wt_unit_*")
	if err != nil {
		t.Fatalf("Failed to create temp dir: %v", err)
	}
	defer os.RemoveAll(tmpDir)

	deltaLog := filepath.Join(tmpDir, "deltas.jsonl")
	cfg := WatcherConfig{
		RootDirs:         []string{tmpDir},
		DeltasLogPath:    deltaLog,
		DebounceDuration: 50 * time.Millisecond,
		HTTPPort:         0,
	}

	w, err := NewWorldTreeWatcher(cfg)
	if err != nil {
		t.Fatalf("NewWorldTreeWatcher failed: %v", err)
	}

	if err := w.Start(); err != nil {
		t.Fatalf("Start failed: %v", err)
	}
	defer w.Stop()

	// Write file
	target := filepath.Join(tmpDir, "sir_helios_tissue.json")
	if err := os.WriteFile(target, []byte(`{"state": "NOMINAL"}`), 0644); err != nil {
		t.Fatalf("WriteFile failed: %v", err)
	}

	time.Sleep(150 * time.Millisecond)

	if w.eventsCaptured.Load() == 0 {
		t.Errorf("Expected events to be captured, got 0")
	}

	// Verify telemetry structure
	telemetry := w.GetTelemetry()
	if telemetry["status"] != "ACTIVE" {
		t.Errorf("Expected status ACTIVE, got %v", telemetry["status"])
	}

	memMap, ok := telemetry["memory"].(map[string]interface{})
	if !ok || memMap["scarcity_valid"] != true {
		t.Errorf("Expected scarcity compliance under 4096 MB")
	}
}

func TestResolveVFSPath(t *testing.T) {
	w := &WorldTreeWatcher{}

	cases := []struct {
		input    string
		expected string
	}{
		{
			input:    "C:/Camelot/03_VAULT/runtime_state/open_notebook/sir_helios_tissue.json",
			expected: "vfs://worldtree/knights/sir_helios/tether.json",
		},
		{
			input:    "C:/Camelot/03_VAULT/UKG/nodes/VKG_12345.json",
			expected: "vfs://worldtree/crystals/VKG_12345.json",
		},
		{
			input:    "C:/Camelot/vfs/notebooks/abc/harness.md",
			expected: "vfs://worldtree/notebooks/abc/harness.md",
		},
	}

	for _, c := range cases {
		got := w.resolveVFSPath(c.input)
		if got != c.expected {
			t.Errorf("resolveVFSPath(%s) = %s; want %s", c.input, got, c.expected)
		}
	}
}

func TestBootstrapSpeechMD(t *testing.T) {
	tmpDir, err := os.MkdirTemp("", "speech_test_*")
	if err != nil {
		t.Fatalf("Failed to create temp dir: %v", err)
	}
	defer os.RemoveAll(tmpDir)

	w := &WorldTreeWatcher{}

	// Case 1: Fresh directory bootstraps speech.md
	knightDir := filepath.Join(tmpDir, "sir_lancelot")
	if err := os.MkdirAll(knightDir, 0755); err != nil {
		t.Fatalf("MkdirAll failed: %v", err)
	}

	w.BootstrapSpeechMD(knightDir)

	speechPath := filepath.Join(knightDir, "speech.md")
	content, err := os.ReadFile(speechPath)
	if err != nil {
		t.Fatalf("Expected speech.md to be created: %v", err)
	}
	if string(content) != SpeechTemplate {
		t.Errorf("Content mismatch; expected %s, got %s", SpeechTemplate, string(content))
	}

	// Case 2: Zero-entropy non-overwrite check
	customSpeech := "--- custom speech config ---"
	if err := os.WriteFile(speechPath, []byte(customSpeech), 0644); err != nil {
		t.Fatalf("WriteFile failed: %v", err)
	}

	w.BootstrapSpeechMD(knightDir)

	contentAfter, err := os.ReadFile(speechPath)
	if err != nil {
		t.Fatalf("ReadFile failed: %v", err)
	}
	if string(contentAfter) != customSpeech {
		t.Errorf("Zero-entropy failure: speech.md was overwritten! Got %s", string(contentAfter))
	}
}
