// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Invisioned Marketing Inc. All rights reserved.
// Camelot Apex OS — World Tree Watcher CLI & HTTP Telemetry Daemon

// DEPRECATED (2026-12-10): superseded by crates/camelot-worldtree-watcher (Rust).
// This daemon wrote graph_deltas.jsonl inside a watched root, creating a
// self-observation amplification loop. Daemon mode exits unless
// CAMELOT_GO_WATCHER_FORCE=1. --test remains available for reference.

package main

import (
	"encoding/json"
	"flag"
	"fmt"
	"log"
	"net/http"
	"os"
	"os/signal"
	"path/filepath"
	"syscall"
	"time"
)

func findProjectRoot() string {
	// Look up for pyproject.toml or biome.json (exclusive to workspace root)
	dir, err := os.Getwd()
	if err != nil {
		return "."
	}
	for i := 0; i < 6; i++ {
		if _, err := os.Stat(filepath.Join(dir, "pyproject.toml")); err == nil {
			return dir
		}
		if _, err := os.Stat(filepath.Join(dir, "biome.json")); err == nil {
			return dir
		}
		parent := filepath.Dir(dir)
		if parent == dir {
			break
		}
		dir = parent
	}
	return "."
}

func runSelfTest() int {
	fmt.Println("[TEST] Initializing World Tree Watcher self-test suite...")

	tmpDir, err := os.MkdirTemp("", "wt_test_*")
	if err != nil {
		fmt.Printf("[TEST FAIL] Failed to create temp dir: %v\n", err)
		return 1
	}
	defer os.RemoveAll(tmpDir)

	deltaLog := filepath.Join(tmpDir, "deltas.jsonl")
	cfg := WatcherConfig{
		RootDirs:         []string{tmpDir},
		DeltasLogPath:    deltaLog,
		DebounceDuration: 50 * time.Millisecond,
		HTTPPort:         0,
	}

	watcher, err := NewWorldTreeWatcher(cfg)
	if err != nil {
		fmt.Printf("[TEST FAIL] NewWorldTreeWatcher failed: %v\n", err)
		return 1
	}

	if err := watcher.Start(); err != nil {
		fmt.Printf("[TEST FAIL] watcher.Start() failed: %v\n", err)
		return 1
	}
	defer watcher.Stop()

	// 1. Create a file
	testFile := filepath.Join(tmpDir, "test_tissue.json")
	testContent := []byte(`{"status": "ALIVE", "spark": "0xTEST"}`)
	if err := os.WriteFile(testFile, testContent, 0644); err != nil {
		fmt.Printf("[TEST FAIL] Failed to write test file: %v\n", err)
		return 1
	}

	// Wait for debounce window + processing
	time.Sleep(150 * time.Millisecond)

	// Verify events were captured
	telemetry := watcher.GetTelemetry()
	captured := watcher.eventsCaptured.Load()
	if captured < 1 {
		fmt.Printf("[TEST FAIL] Expected at least 1 event, got %d\n", captured)
		return 1
	}

	// 2. Modify the file
	if err := os.WriteFile(testFile, []byte(`{"status": "UPDATED"}`), 0644); err != nil {
		fmt.Printf("[TEST FAIL] Failed to update test file: %v\n", err)
		return 1
	}

	time.Sleep(150 * time.Millisecond)

	// Verify delta file was written
	if _, err := os.Stat(deltaLog); err != nil {
		fmt.Printf("[TEST FAIL] Delta log was not created at %s\n", deltaLog)
		return 1
	}

	// Verify memory consumption adheres to Global Law 03 (<4096 MB)
	memMap, ok := telemetry["memory"].(map[string]interface{})
	if !ok || memMap["scarcity_valid"] != true {
		fmt.Printf("[TEST FAIL] Memory governance check failed: %v\n", telemetry["memory"])
		return 1
	}

	fmt.Printf("[TEST PASS] Captured %d debounced events cleanly.\n", watcher.eventsCaptured.Load())
	fmt.Printf("[TEST PASS] Memory RSS: %v MB (Ceiling: 4096 MB).\n", memMap["sys_mb"])
	fmt.Println("[TEST PASS] ALL INVARIANTS SATISFIED: World Tree Watcher Go Daemon operational.")
	return 0
}

func main() {
	testFlag := flag.Bool("test", false, "Run self-tests and exit")
	dryRunFlag := flag.Bool("dry-run", false, "Scan watch roots and print telemetry without blocking")
	portFlag := flag.Int("port", 8097, "HTTP telemetry port")
	flag.Parse()

	if *testFlag {
		os.Exit(runSelfTest())
	}

	if os.Getenv("CAMELOT_GO_WATCHER_FORCE") != "1" {
		fmt.Println("[DEPRECATED] Go WorldTreeWatcher superseded by crates/camelot-worldtree-watcher (Rust).")
		fmt.Println("[DEPRECATED] Set CAMELOT_GO_WATCHER_FORCE=1 to run anyway (not recommended).")
		return
	}

	root := findProjectRoot()
	openNotebookDir := filepath.Join(root, "03_VAULT", "runtime_state", "open_notebook")
	ukgNodesDir := filepath.Join(root, "03_VAULT", "UKG", "nodes")
	vfsDir := filepath.Join(root, "vfs")
	deltaLogPath := filepath.Join(openNotebookDir, "graph_deltas.jsonl")

	cfg := WatcherConfig{
		RootDirs:         []string{openNotebookDir, ukgNodesDir, vfsDir},
		DeltasLogPath:    deltaLogPath,
		DebounceDuration: 150 * time.Millisecond,
		HTTPPort:         *portFlag,
	}

	fmt.Println("╔════════════════════════════════════════════════════════════════════════════╗")
	fmt.Println("║ CAMELOT-OS :: WORLD TREE WATCHER DAEMON (Go + fsnotify)                   ║")
	fmt.Println("╠════════════════════════════════════════════════════════════════════════════╣")
	fmt.Printf("║ Project Root:     %s\n", root)
	fmt.Printf("║ Telemetry Port:   :%d\n", *portFlag)
	fmt.Printf("║ Delta Ledger:     %s\n", deltaLogPath)
	fmt.Println("║ Memory Bound:     Strictly <= 4096 MB (Global Law 03)                      ║")
	fmt.Println("╚════════════════════════════════════════════════════════════════════════════╝")

	watcher, err := NewWorldTreeWatcher(cfg)
	if err != nil {
		log.Fatalf("[FATAL] Failed to create WorldTreeWatcher: %v", err)
	}

	if err := watcher.Start(); err != nil {
		log.Fatalf("[FATAL] Failed to start WorldTreeWatcher: %v", err)
	}
	defer watcher.Stop()

	watcher.watchedLock.RLock()
	dirCount := len(watcher.watchedDirs)
	watcher.watchedLock.RUnlock()
	log.Printf("[WorldTreeWatcher] Actively monitoring %d directories across World Tree roots.", dirCount)

	if *dryRunFlag {
		telemetry := watcher.GetTelemetry()
		out, _ := json.MarshalIndent(telemetry, "", "  ")
		fmt.Println(string(out))
		os.Exit(0)
	}

	// Start HTTP Telemetry Server
	mux := http.NewServeMux()
	mux.HandleFunc("/health", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(map[string]string{
			"status":  "healthy",
			"service": "WorldTreeWatcher_Go",
		})
	})

	mux.HandleFunc("/telemetry", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(watcher.GetTelemetry())
	})

	server := &http.Server{
		Addr:    fmt.Sprintf("127.0.0.1:%d", *portFlag),
		Handler: mux,
	}

	go func() {
		log.Printf("[WorldTreeWatcher] Telemetry HTTP server listening on http://127.0.0.1:%d/telemetry", *portFlag)
		if err := server.ListenAndServe(); err != nil && err != http.ErrServerClosed {
			log.Printf("[WorldTreeWatcher] HTTP server error: %v", err)
		}
	}()

	// Graceful shutdown on SIGINT / SIGTERM
	sigChan := make(chan os.Signal, 1)
	signal.Notify(sigChan, os.Interrupt, syscall.SIGTERM)

	<-sigChan
	log.Println("[WorldTreeWatcher] Shutting down gracefully...")
}
