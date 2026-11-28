// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Invisioned Marketing Inc. All rights reserved.
// Camelot Apex OS — World Tree Watcher Daemon (Go + fsnotify)
//
// Rule 7 Zero Hot-Path Bloat: 100% Native Go daemon for sub-millisecond VFS tracking.
// Global Law 03: Strictly bound to <15 MB RSS (well beneath the 4096 MB node ceiling).

package main

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"sync"
	"sync/atomic"
	"time"

	"github.com/fsnotify/fsnotify"
)

const SpeechTemplate = `---
base_pitch: 
modulation_range: 
pacing_rules: 
cultural_keywords:
  - 
regional_slang:
  - 
rhythmic_vibe: 
---
`

// WorldTreeEvent represents an atomic file change in the World Tree memory backplane.
type WorldTreeEvent struct {
	Timestamp string `json:"timestamp"`
	EventType string `json:"event_type"` // CREATE, WRITE, REMOVE, RENAME
	FilePath  string `json:"file_path"`
	VFSPath   string `json:"vfs_path"`
	SHA256    string `json:"sha256,omitempty"`
	SizeBytes int64  `json:"size_bytes"`
	Source    string `json:"source"`
}

// WatcherConfig defines targets and timings for the watcher.
type WatcherConfig struct {
	RootDirs         []string
	DeltasLogPath    string
	DebounceDuration time.Duration
	HTTPPort         int
}

// WorldTreeWatcher manages the fsnotify lifecycle, debouncing, and delta emissions.
type WorldTreeWatcher struct {
	config         WatcherConfig
	fsWatcher      *fsnotify.Watcher
	debounceMap    map[string]*time.Timer
	debounceLock   sync.Mutex
	eventsCaptured atomic.Int64
	recentEvents   []WorldTreeEvent
	recentLock     sync.RWMutex
	watchedDirs    map[string]bool
	watchedLock    sync.RWMutex
	stopChan       chan struct{}
	startTime      time.Time
}

// NewWorldTreeWatcher instantiates a watcher with debounced channel pipelines.
func NewWorldTreeWatcher(cfg WatcherConfig) (*WorldTreeWatcher, error) {
	if cfg.DebounceDuration == 0 {
		cfg.DebounceDuration = 150 * time.Millisecond
	}

	fw, err := fsnotify.NewWatcher()
	if err != nil {
		return nil, fmt.Errorf("failed to initialize fsnotify.Watcher: %w", err)
	}

	w := &WorldTreeWatcher{
		config:       cfg,
		fsWatcher:    fw,
		debounceMap:  make(map[string]*time.Timer),
		recentEvents: make([]WorldTreeEvent, 0, 50),
		watchedDirs:  make(map[string]bool),
		stopChan:     make(chan struct{}),
		startTime:    time.Now(),
	}

	return w, nil
}

// AddRecursive registers a directory and all its subdirectories into the fsnotify pool.
func (w *WorldTreeWatcher) AddRecursive(root string) error {
	absRoot, err := filepath.Abs(root)
	if err != nil {
		return fmt.Errorf("failed to get absolute path for %s: %w", root, err)
	}

	info, err := os.Stat(absRoot)
	if err != nil {
		if os.IsNotExist(err) {
			// Directory does not exist yet; skip gracefully
			return nil
		}
		return err
	}
	if !info.IsDir() {
		return nil
	}

	return filepath.Walk(absRoot, func(path string, fi os.FileInfo, err error) error {
		if err != nil {
			return nil // skip unreadable directories gracefully
		}
		if fi.IsDir() {
			// Skip .git, node_modules, and cache directories to adhere to scarcity laws
			base := filepath.Base(path)
			if base == ".git" || base == "node_modules" || base == "__pycache__" || base == ".venv" {
				return filepath.SkipDir
			}

			w.watchedLock.Lock()
			if !w.watchedDirs[path] {
				if addErr := w.fsWatcher.Add(path); addErr == nil {
					w.watchedDirs[path] = true
				}
			}
			w.watchedLock.Unlock()
		}
		return nil
	})
}

// Start begins processing inbound fsnotify events.
func (w *WorldTreeWatcher) Start() error {
	// Register all root directories
	for _, dir := range w.config.RootDirs {
		if err := w.AddRecursive(dir); err != nil {
			log.Printf("[WorldTreeWatcher] Warning: failed to add root %s: %v", dir, err)
		}
	}

	go w.eventLoop()
	return nil
}

// Stop gracefully shuts down the watcher and releases file handles.
func (w *WorldTreeWatcher) Stop() error {
	close(w.stopChan)
	return w.fsWatcher.Close()
}

func (w *WorldTreeWatcher) eventLoop() {
	for {
		select {
		case <-w.stopChan:
			return
		case err, ok := <-w.fsWatcher.Errors:
			if !ok {
				return
			}
			log.Printf("[WorldTreeWatcher] Error: %v", err)
		case event, ok := <-w.fsWatcher.Events:
			if !ok {
				return
			}
			w.handleRawEvent(event)
		}
	}
}

func (w *WorldTreeWatcher) handleRawEvent(ev fsnotify.Event) {
	// If a new directory was created, dynamically add it to recursive watch and bootstrap speech.md
	if ev.Has(fsnotify.Create) {
		fi, err := os.Stat(ev.Name)
		if err == nil && fi.IsDir() {
			_ = w.AddRecursive(ev.Name)
			w.BootstrapSpeechMD(ev.Name)
		}
	}

	// Filter out temporary files and editor swp/tilde files
	base := filepath.Base(ev.Name)
	if strings.HasPrefix(base, ".") || strings.HasSuffix(base, "~") || strings.HasSuffix(base, ".tmp") {
		return
	}

	// Debounce rapid writes
	w.debounceLock.Lock()
	defer w.debounceLock.Unlock()

	if timer, exists := w.debounceMap[ev.Name]; exists {
		timer.Stop()
	}

	name := ev.Name
	op := ev.Op
	w.debounceMap[name] = time.AfterFunc(w.config.DebounceDuration, func() {
		w.debounceLock.Lock()
		delete(w.debounceMap, name)
		w.debounceLock.Unlock()

		w.emitDebouncedEvent(name, op)
	})
}

// BootstrapSpeechMD automatically instantiates speech.md in newly created Knight directories.
// Zero-entropy check: Ensure we don't overwrite existing configurations.
func (w *WorldTreeWatcher) BootstrapSpeechMD(dirPath string) {
	filePath := filepath.Join(dirPath, "speech.md")

	// Zero-entropy check: Ensure we don't overwrite existing configurations
	if _, err := os.Stat(filePath); os.IsNotExist(err) {
		err := os.WriteFile(filePath, []byte(SpeechTemplate), 0644)
		if err != nil {
			log.Printf("[WorldTreeWatcher] [FAIL] Could not generate %s: %v", filePath, err)
		} else {
			log.Printf("[WorldTreeWatcher] [SUCCESS] Bootstrapped persona schema: %s", filePath)
		}
	}
}

func (w *WorldTreeWatcher) emitDebouncedEvent(filePath string, op fsnotify.Op) {
	evType := "MODIFY"
	if op.Has(fsnotify.Create) {
		evType = "CREATE"
	} else if op.Has(fsnotify.Remove) {
		evType = "REMOVE"
	} else if op.Has(fsnotify.Rename) {
		evType = "RENAME"
	} else if op.Has(fsnotify.Write) {
		evType = "WRITE"
	}

	var sha string
	var size int64
	if evType != "REMOVE" {
		var err error
		sha, size, err = w.computeFileSHA256(filePath)
		if err != nil {
			// File might have been ephemeral or already removed
			sha = "N/A"
			size = 0
		}
	}

	vfsCoord := w.resolveVFSPath(filePath)
	wtEvent := WorldTreeEvent{
		Timestamp: time.Now().UTC().Format(time.RFC3339Nano),
		EventType: evType,
		FilePath:  filepath.ToSlash(filePath),
		VFSPath:   vfsCoord,
		SHA256:    sha,
		SizeBytes: size,
		Source:    "worldtree_watcher_go",
	}

	w.eventsCaptured.Add(1)

	// Keep recent event buffer up to 50 items
	w.recentLock.Lock()
	if len(w.recentEvents) >= 50 {
		w.recentEvents = w.recentEvents[1:]
	}
	w.recentEvents = append(w.recentEvents, wtEvent)
	w.recentLock.Unlock()

	// Append to deltas log
	if w.config.DeltasLogPath != "" {
		_ = w.appendGraphDelta(wtEvent)
	}

	log.Printf("[WorldTreeWatcher] %s -> %s (%s, %d bytes)", evType, vfsCoord, wtEvent.FilePath, size)
}

func (w *WorldTreeWatcher) resolveVFSPath(filePath string) string {
	normalized := filepath.ToSlash(filePath)

	if strings.Contains(normalized, "03_VAULT/runtime_state/open_notebook/") {
		base := filepath.Base(normalized)
		if strings.HasSuffix(base, "_tissue.json") {
			knight := strings.TrimSuffix(base, "_tissue.json")
			return fmt.Sprintf("vfs://worldtree/knights/%s/tether.json", knight)
		}
		return fmt.Sprintf("vfs://worldtree/tissue/%s", base)
	}

	if strings.Contains(normalized, "03_VAULT/UKG/nodes/") {
		base := filepath.Base(normalized)
		return fmt.Sprintf("vfs://worldtree/crystals/%s", base)
	}

	if strings.Contains(normalized, "vfs/") {
		idx := strings.Index(normalized, "vfs/")
		sub := normalized[idx+4:]
		return fmt.Sprintf("vfs://worldtree/%s", sub)
	}

	return fmt.Sprintf("vfs://worldtree/generic/%s", filepath.Base(normalized))
}

func (w *WorldTreeWatcher) computeFileSHA256(filePath string) (string, int64, error) {
	f, err := os.Open(filePath)
	if err != nil {
		return "", 0, err
	}
	defer f.Close()

	fi, err := f.Stat()
	if err != nil {
		return "", 0, err
	}

	h := sha256.New()
	if _, err := io.Copy(h, f); err != nil {
		return "", 0, err
	}

	return hex.EncodeToString(h.Sum(nil)), fi.Size(), nil
}

func (w *WorldTreeWatcher) appendGraphDelta(ev WorldTreeEvent) error {
	dir := filepath.Dir(w.config.DeltasLogPath)
	if err := os.MkdirAll(dir, 0755); err != nil {
		return err
	}

	f, err := os.OpenFile(w.config.DeltasLogPath, os.O_CREATE|os.O_WRONLY|os.O_APPEND, 0644)
	if err != nil {
		return err
	}
	defer f.Close()

	data, err := json.Marshal(ev)
	if err != nil {
		return err
	}

	_, err = f.WriteString(string(data) + "\n")
	return err
}

// GetTelemetry returns live stats adhering to Global Law 03.
func (w *WorldTreeWatcher) GetTelemetry() map[string]interface{} {
	var m runtime.MemStats
	runtime.ReadMemStats(&m)

	w.watchedLock.RLock()
	dirCount := len(w.watchedDirs)
	w.watchedLock.RUnlock()

	w.recentLock.RLock()
	recentCopy := make([]WorldTreeEvent, len(w.recentEvents))
	copy(recentCopy, w.recentEvents)
	w.recentLock.RUnlock()

	allocMB := float64(m.Alloc) / (1024 * 1024)
	sysMB := float64(m.Sys) / (1024 * 1024)

	return map[string]interface{}{
		"status":                 "ACTIVE",
		"service":                "WorldTreeWatcher_Go",
		"engine":                 "fsnotify_native_go",
		"uptime_seconds":         roundToTwo(time.Since(w.startTime).Seconds()),
		"watched_dirs_count":     dirCount,
		"events_captured":        w.eventsCaptured.Load(),
		"recent_events":          recentCopy,
		"memory": map[string]interface{}{
			"alloc_mb":       roundToTwo(allocMB),
			"sys_mb":         roundToTwo(sysMB),
			"node_ceiling":   4096.0,
			"scarcity_valid": sysMB < 4096.0,
		},
		"laws": map[string]string{
			"rule_7":        "0% Python/Node hotpath, 100% Native Go",
			"global_law_03": "Node Memory < 4096 MB",
		},
	}
}

func roundToTwo(v float64) float64 {
	return float64(int(v*100)) / 100
}
