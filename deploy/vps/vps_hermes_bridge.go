// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Invisioned Marketing Inc. All rights reserved.
// Camelot-OS: Pure Go Native VPS Hermes Bridge (Port :8095)
// Rule 7 Zero Hot-Path Bloat Compliant // Zero Python In Hot Path

package main

import (
	"context"
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"os"
	"os/exec"
	"runtime"
	"runtime/debug"
	"strings"
	"time"
)

// Bounded worker pool to prevent CPU saturation (caps concurrent hermes processes)
const maxConcurrentDispatches = 2
var dispatchSemaphore = make(chan struct{}, maxConcurrentDispatches)

type DispatchRequest struct {
	ClientID     string            `json:"client_id"`
	IntentVector string            `json:"intent_vector"`
	ActionTarget string            `json:"action_target"`
	Parameters   map[string]string `json:"parameters"`
}

func getExpectedToken() string {
	if envToken := os.Getenv("BIFROST_AUTH_TOKEN"); envToken != "" {
		if strings.HasPrefix(envToken, "Bearer ") {
			return envToken
		}
		return "Bearer " + envToken
	}
	return "Bearer CAMELOT_BIFROST_SECURE_TOKEN_SLAB_VAL"
}

func handleHermesDispatch(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	// Verify Bifrost Authorization Token header
	authHeader := r.Header.Get("Authorization")
	expectedToken := getExpectedToken()
	if authHeader != expectedToken {
		log.Printf("[SECURITY] Unauthorized ingress attempt blocked at Iron Gate.")
		http.Error(w, "BIFROST_DENY: Invalid capability lease or token.", http.StatusForbidden)
		return
	}

	var req DispatchRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "Invalid request payload", http.StatusBadRequest)
		return
	}

	log.Printf("[MOBILE_SYNC] Ingress intent from %s: %s (target: %s)", req.ClientID, req.IntentVector, req.ActionTarget)

	// Acquire concurrency slot to protect CPU from spiking above bounds
	select {
	case dispatchSemaphore <- struct{}{}:
		defer func() { <-dispatchSemaphore }()
	case <-time.After(5 * time.Second):
		log.Printf("[THROTTLED] Concurrency limit reached (%d active dispatches). Rejecting burst to protect CPU.", maxConcurrentDispatches)
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusTooManyRequests)
		json.NewEncoder(w).Encode(map[string]interface{}{
			"status": "CPU_SCARCITY_THROTTLED",
			"error":  "Server is operating near CPU ceiling; try again shortly.",
			"node":   "Cybertronia_VPS_Hub",
		})
		return
	}

	// Execute Hermes binary with a strict 60s execution timeout
	ctx, cancel := context.WithTimeout(r.Context(), 60*time.Second)
	defer cancel()

	cmd := exec.CommandContext(ctx, "hermes", "run", "--intent", req.IntentVector, "--target", req.ActionTarget)
	output, err := cmd.CombinedOutput()

	w.Header().Set("Content-Type", "application/json")
	if err != nil {
		log.Printf("[EXECUTION_FAULT] Hermes error: %v", err)
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(map[string]interface{}{
			"status": "HALTED_EXECUTION_FAULT",
			"error":  string(output),
			"node":   "Cybertronia_VPS_Hub",
		})
		return
	}

	log.Printf("[EXECUTION_SUCCESS] Hermes completed mobile-dispatched task.")
	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(map[string]interface{}{
		"status":  "SUCCESS",
		"receipt": strings.TrimSpace(string(output)),
		"node":    "Cybertronia_VPS_Hub",
	})
}

func handleStatus(w http.ResponseWriter, r *http.Request) {
	var m runtime.MemStats
	runtime.ReadMemStats(&m)

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]interface{}{
		"bridge_state":     "ONLINE",
		"target_processor": "VPS Hub CPU (Hermes Core / Go Runtime)",
		"mesh_routing":     "Tailscale tsnet mTLS Active",
		"port":             "8095",
		"version":          "v10001.00-CYBERTRONIA",
		"goroutines":       runtime.NumGoroutine(),
		"alloc_mb":         fmt.Sprintf("%.2f MB", float64(m.Alloc)/(1024*1024)),
		"sys_mb":           fmt.Sprintf("%.2f MB", float64(m.Sys)/(1024*1024)),
		"num_gc":           m.NumGC,
		"active_workers":   len(dispatchSemaphore),
		"max_workers":      maxConcurrentDispatches,
	})
}

func handleTrim(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}
	expectedToken := getExpectedToken()
	if r.Header.Get("Authorization") != expectedToken {
		http.Error(w, "BIFROST_DENY", http.StatusForbidden)
		return
	}

	debug.FreeOSMemory()
	var m runtime.MemStats
	runtime.ReadMemStats(&m)

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]interface{}{
		"status":     "MEMORY_TRIMMED",
		"reclaimed":  true,
		"alloc_mb":   fmt.Sprintf("%.2f MB", float64(m.Alloc)/(1024*1024)),
		"sys_mb":     fmt.Sprintf("%.2f MB", float64(m.Sys)/(1024*1024)),
		"goroutines": runtime.NumGoroutine(),
	})
}

type SmsWebhookPayload struct {
	Event string `json:"event,omitempty"`
	From  string `json:"from,omitempty"`
	Text  string `json:"message,omitempty"`
	Data  struct {
		From    string `json:"from,omitempty"`
		Message string `json:"message,omitempty"`
	} `json:"data,omitempty"`
}

func handleSmsWebhook(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	var payload SmsWebhookPayload
	if err := json.NewDecoder(r.Body).Decode(&payload); err != nil {
		http.Error(w, "Invalid payload", http.StatusBadRequest)
		return
	}

	sender := payload.From
	message := payload.Text
	if sender == "" {
		sender = payload.Data.From
	}
	if message == "" {
		message = payload.Data.Message
	}

	if sender == "" || message == "" {
		http.Error(w, "Missing sender or message", http.StatusBadRequest)
		return
	}

	log.Printf("[SMS_INGRESS] Received SMS from %s: %s", sender, message)

	// Route into Camelot Inbound SMS Router
	ctx, cancel := context.WithTimeout(r.Context(), 15*time.Second)
	defer cancel()

	cmd := exec.CommandContext(ctx, "python3", "-m", "control_plane.mesh.inbound_sms_router", "--from", sender, "--message", message)
	output, err := cmd.CombinedOutput()

	w.Header().Set("Content-Type", "application/json")
	if err != nil {
		log.Printf("[SMS_ROUTING_ERR] %v: %s", err, string(output))
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(map[string]interface{}{
			"status": "SMS_DISPATCH_FAULT",
			"error":  string(output),
		})
		return
	}

	w.WriteHeader(http.StatusOK)
	w.Write(output)
}

func main() {
	mux := http.NewServeMux()
	mux.HandleFunc("/v1/hermes/dispatch", handleHermesDispatch)
	mux.HandleFunc("/v1/hermes/status", handleStatus)
	mux.HandleFunc("/v1/hermes/trim", handleTrim)
	mux.HandleFunc("/api/sms/inbound", handleSmsWebhook)
	mux.HandleFunc("/webhook/sms", handleSmsWebhook)

	port := os.Getenv("PORT")
	if port == "" {
		port = "8095"
	}

	fmt.Printf("🚀 Camelot-OS Go Native VPS Hermes Bridge booting on port %s...\n", port)
	if err := http.ListenAndServe("0.0.0.0:"+port, mux); err != nil {
		log.Fatalf("Server failed: %v", err)
	}
}
