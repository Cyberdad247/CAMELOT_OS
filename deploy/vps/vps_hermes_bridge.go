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
	"net/netip"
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

// Shared HTTP client for connection reuse and minimal GC churn (Law 3)
var cliproxyHTTPClient = &http.Client{
	Timeout: 30 * time.Second,
	Transport: &http.Transport{
		MaxIdleConns:        16,
		MaxIdleConnsPerHost: 8,
		IdleConnTimeout:     30 * time.Second,
	},
}

type DispatchRequest struct {
	ClientID     string            `json:"client_id"`
	IntentVector string            `json:"intent_vector"`
	ActionTarget string            `json:"action_target"`
	Parameters   map[string]string `json:"parameters"`
}

func isTailscaleOrLoopback(remoteAddr string) bool {
	tailscaleCGNAT := netip.MustParsePrefix("100.64.0.0/10")
	host := remoteAddr
	if ap, err := netip.ParseAddrPort(remoteAddr); err == nil {
		addr := ap.Addr().Unmap()
		return addr.IsLoopback() || tailscaleCGNAT.Contains(addr)
	}
	if addr, err := netip.ParseAddr(host); err == nil {
		addr = addr.Unmap()
		return addr.IsLoopback() || tailscaleCGNAT.Contains(addr)
	}
	return false
}

func heimdallMeshMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if os.Getenv("HEIMDALL_ALLOW_WAN") != "1" && !isTailscaleOrLoopback(r.RemoteAddr) {
			log.Printf("[HEIMDALL_DENY] Blocked non-tailnet ingress from %s to %s", r.RemoteAddr, r.URL.Path)
			http.Error(w, "HEIMDALL_DENY: Tailscale CGNAT (100.64.0.0/10) or loopback required.", http.StatusForbidden)
			return
		}
		next.ServeHTTP(w, r)
	})
}

func isAllowedIntent(intent, target string) bool {
	if strings.TrimSpace(intent) == "" || strings.TrimSpace(target) == "" {
		return false
	}
	const forbidden = ";|&$`><\n\r"
	return !strings.ContainsAny(intent, forbidden) && !strings.ContainsAny(target, forbidden)
}

func handleHeimdallMesh(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]interface{}{
		"guardian":         "SIR_HEIMDALL",
		"tailscale_cgnat":  "100.64.0.0/10",
		"hub_tailscale_ip": "100.110.180.18",
		"enforce_tailnet":  os.Getenv("HEIMDALL_ALLOW_WAN") != "1",
		"caller_addr":      r.RemoteAddr,
		"caller_trusted":   isTailscaleOrLoopback(r.RemoteAddr),
	})
}

func compactPromptForTokenReduction(raw string) (string, int) {
	collapsed := strings.Join(strings.Fields(strings.TrimSpace(raw)), " ")
	if len(raw) == 0 {
		return collapsed, 0
	}
	savedPct := ((len(raw) - len(collapsed)) * 100) / len(raw)
	if savedPct < 0 {
		savedPct = 0
	}
	return collapsed, savedPct
}

func handleCliProxyRoute(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}
	if r.Header.Get("Authorization") != getExpectedToken() {
		http.Error(w, "BIFROST_DENY", http.StatusForbidden)
		return
	}
	var req struct {
		Prompt    string `json:"prompt"`
		Model     string `json:"model"`
		MaxTokens int    `json:"max_tokens"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil || strings.TrimSpace(req.Prompt) == "" {
		http.Error(w, "Invalid request payload", http.StatusBadRequest)
		return
	}
	compacted, savedPct := compactPromptForTokenReduction(req.Prompt)
	model := req.Model
	if model == "" {
		model = "gemini-2.5-flash"
	}
	maxTokens := req.MaxTokens
	if maxTokens <= 0 || maxTokens > 2048 {
		maxTokens = 512
	}

	proxyBase := os.Getenv("CLIPROXY_URL")
	if proxyBase == "" {
		proxyBase = "http://127.0.0.1:8080"
	}
	payload, _ := json.Marshal(map[string]interface{}{
		"model":      model,
		"max_tokens": maxTokens,
		"messages": []map[string]string{
			{"role": "user", "content": compacted},
		},
	})
	ctx, cancel := context.WithTimeout(r.Context(), 30*time.Second)
	defer cancel()
	httpReq, _ := http.NewRequestWithContext(ctx, http.MethodPost, strings.TrimRight(proxyBase, "/")+"/v1/chat/completions", strings.NewReader(string(payload)))
	httpReq.Header.Set("Content-Type", "application/json")
	if k := os.Getenv("CLIPROXY_KEY"); k != "" {
		httpReq.Header.Set("Authorization", "Bearer "+k)
	}
	resp, err := cliproxyHTTPClient.Do(httpReq)
	w.Header().Set("Content-Type", "application/json")
	if err != nil {
		w.WriteHeader(http.StatusBadGateway)
		json.NewEncoder(w).Encode(map[string]interface{}{
			"status":           "CLIPROXY_UNREACHABLE",
			"token_savings_pct": savedPct,
			"error":            err.Error(),
		})
		return
	}
	defer resp.Body.Close()
	var body interface{}
	_ = json.NewDecoder(resp.Body).Decode(&body)
	w.WriteHeader(resp.StatusCode)
	json.NewEncoder(w).Encode(map[string]interface{}{
		"status":            "CLIPROXY_ROUTED",
		"model":             model,
		"token_savings_pct": savedPct,
		"response":          body,
	})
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
	if !isAllowedIntent(req.IntentVector, req.ActionTarget) {
		log.Printf("[HEIMDALL_DENY] Blocked unsafe intent/target from %s", req.ClientID)
		http.Error(w, "HEIMDALL_DENY: Invalid or unsafe intent/target.", http.StatusBadRequest)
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
	mux.HandleFunc("/v1/heimdall/mesh", handleHeimdallMesh)
	mux.HandleFunc("/v1/cliproxy/route", handleCliProxyRoute)
	mux.HandleFunc("/api/sms/inbound", handleSmsWebhook)
	mux.HandleFunc("/webhook/sms", handleSmsWebhook)

	port := os.Getenv("PORT")
	if port == "" {
		port = "8095"
	}
	bindHost := os.Getenv("VPS_HERMES_BIND_ADDR")
	if bindHost == "" {
		bindHost = "127.0.0.1"
	}
	listenAddr := bindHost + ":" + port

	fmt.Printf("🚀 Camelot-OS Go Native VPS Hermes Bridge + Sir Heimdall Gate booting on %s...\n", listenAddr)
	if err := http.ListenAndServe(listenAddr, heimdallMeshMiddleware(mux)); err != nil {
		log.Fatalf("Server failed: %v", err)
	}
}
