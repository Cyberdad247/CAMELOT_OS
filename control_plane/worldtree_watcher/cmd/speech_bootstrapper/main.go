// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Invisioned Marketing Inc. All rights reserved.
// World Tree Speech.md Bootstrapper (Go + fsnotify)
//
// Requires: go get github.com/fsnotify/fsnotify
package main

import (
	"flag"
	"log"
	"os"
	"path/filepath"

	"github.com/fsnotify/fsnotify"
)

const speechTemplate = `---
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

func main() {
	targetDirFlag := flag.String("dir", "./world_tree", "Target World Tree directory to watch")
	flag.Parse()

	targetDir := *targetDirFlag
	_ = os.MkdirAll(targetDir, 0755)

	watcher, err := fsnotify.NewWatcher()
	if err != nil {
		log.Fatalf("[FATAL] Failed to initialize watcher: %v", err)
	}
	defer watcher.Close()

	done := make(chan bool)

	// Goroutine event loop
	go func() {
		for {
			select {
			case event, ok := <-watcher.Events:
				if !ok {
					return
				}
				// Trigger on directory creation
				if event.Op&fsnotify.Create == fsnotify.Create {
					info, err := os.Stat(event.Name)
					if err == nil && info.IsDir() {
						bootstrapSpeechMD(event.Name)
					}
				}
			case err, ok := <-watcher.Errors:
				if !ok {
					return
				}
				log.Printf("[ERROR] Watcher encountered an error: %v", err)
			}
		}
	}()

	err = watcher.Add(targetDir)
	if err != nil {
		log.Fatalf("[FATAL] Failed to add target directory: %v", err)
	}

	log.Printf("[ACTIVE] Monitoring %s for new Knight architectures...", targetDir)
	<-done
}

func bootstrapSpeechMD(dirPath string) {
	filePath := filepath.Join(dirPath, "speech.md")

	// Zero-entropy check: Ensure we don't overwrite existing configurations
	if _, err := os.Stat(filePath); os.IsNotExist(err) {
		err := os.WriteFile(filePath, []byte(speechTemplate), 0644)
		if err != nil {
			log.Printf("[FAIL] Could not generate %s: %v", filePath, err)
		} else {
			log.Printf("[SUCCESS] Bootstrapped persona schema: %s", filePath)
		}
	}
}
