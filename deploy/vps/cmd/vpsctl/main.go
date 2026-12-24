// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Invisioned Marketing Inc. All rights reserved.
// Camelot-OS: vpsctl — Unified VPS Hub CLI (Sir Hermes + Sir Heimdall Tailscale Mesh)
// Global Law 6 Compliant (Pure Go, Zero Python, Agent-Reach Ready)

package main

import (
	"bytes"
	"encoding/json"
	"flag"
	"fmt"
	"io"
	"net/http"
	"net/netip"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"time"
)

const (
	defaultHubTailscaleIP = "100.110.180.18"
	defaultHermesPort     = "8095"
	defaultBifrostPort    = "3001"
	defaultCliProxyPort   = "8080"
	defaultCloudroomPort  = "8420"
	cliVersion            = "v10001.00-CYBERTRONIA"
)

type MeshNode struct {
	ID     string `json:"id"`
	Name   string `json:"name"`
	IP     string `json:"ip"`
	Role   string `json:"role"`
	LawCap string `json:"ram_ceiling"`
}

var canonicalMeshNodes = []MeshNode{
	{ID: "vps_camelot_hub", Name: "camelot-host", IP: "100.110.180.18", Role: "VPS Hub & Hermes Prime", LawCap: "8GB_SERVER_MAX"},
	{ID: "cybertronia", Name: "cybertronia", IP: "100.118.224.52", Role: "Primary Windows Orchestrator", LawCap: "4GB_NODE_MAX"},
	{ID: "vashawns_s26_ultra", Name: "vashawns-s26-ultra", IP: "100.106.246.126", Role: "Excalibur Mobile Sentinel", LawCap: "4GB_NODE_MAX"},
	{ID: "muse", Name: "muse", IP: "100.80.15.18", Role: "OpenMuse Autonomous Copilot", LawCap: "4GB_NODE_MAX"},
	{ID: "fothers_camelot", Name: "fothers-camelot", IP: "100.121.48.50", Role: "Windows Secondary Node", LawCap: "4GB_NODE_MAX"},
	{ID: "lakesha", Name: "lakesha", IP: "100.100.155.55", Role: "Lakisha Voice OS Host", LawCap: "4GB_NODE_MAX"},
	{ID: "macbook_pro_3", Name: "macbook-pro-3", IP: "100.113.101.43", Role: "macOS Workstation", LawCap: "4GB_NODE_MAX"},
}

func hubBaseURL() string {
	if u := strings.TrimSpace(os.Getenv("VPS_HUB_URL")); u != "" {
		return strings.TrimRight(u, "/")
	}
	return fmt.Sprintf("http://%s:%s", defaultHubTailscaleIP, defaultHermesPort)
}

func bifrostURL() string {
	if u := strings.TrimSpace(os.Getenv("BIFROST_URL")); u != "" {
		return strings.TrimRight(u, "/")
	}
	return fmt.Sprintf("http://%s:%s", defaultHubTailscaleIP, defaultBifrostPort)
}

func cliproxyURL() string {
	if u := strings.TrimSpace(os.Getenv("CLIPROXY_URL")); u != "" {
		return strings.TrimRight(u, "/")
	}
	return fmt.Sprintf("http://%s:%s", defaultHubTailscaleIP, defaultCliProxyPort)
}

func cloudroomURL() string {
	if u := strings.TrimSpace(os.Getenv("CLOUDROOM_URL")); u != "" {
		return strings.TrimRight(u, "/")
	}
	return fmt.Sprintf("http://%s:%s", defaultHubTailscaleIP, defaultCloudroomPort)
}

func compactPrompt(raw string) (string, int) {
	compacted := strings.Join(strings.Fields(strings.TrimSpace(raw)), " ")
	if len(raw) == 0 {
		return compacted, 0
	}
	saved := ((len(raw) - len(compacted)) * 100) / len(raw)
	if saved < 0 {
		saved = 0
	}
	return compacted, saved
}

func authToken() string {
	if t := strings.TrimSpace(os.Getenv("BIFROST_AUTH_TOKEN")); t != "" {
		if strings.HasPrefix(t, "Bearer ") {
			return t
		}
		return "Bearer " + t
	}
	return "Bearer CAMELOT_BIFROST_SECURE_TOKEN_SLAB_VAL"
}

func isSafeToken(s string) bool {
	if strings.TrimSpace(s) == "" {
		return false
	}
	return !strings.ContainsAny(s, ";|&$`><\n\r")
}

func isTailnetURL(rawURL string) bool {
	trimmed := strings.TrimPrefix(strings.TrimPrefix(rawURL, "https://"), "http://")
	hostPort := strings.Split(trimmed, "/")[0]
	host := strings.Split(hostPort, ":")[0]
	if host == "localhost" {
		return true
	}
	addr, err := netip.ParseAddr(host)
	if err != nil {
		return false
	}
	cgnat := netip.MustParsePrefix("100.64.0.0/10")
	return addr.IsLoopback() || cgnat.Contains(addr)
}

func printJSON(v interface{}) {
	enc := json.NewEncoder(os.Stdout)
	enc.SetIndent("", "  ")
	_ = enc.Encode(v)
}

var sharedHTTPClient = &http.Client{
	Timeout: 8 * time.Second,
	Transport: &http.Transport{
		MaxIdleConns:        16,
		MaxIdleConnsPerHost: 8,
		IdleConnTimeout:     30 * time.Second,
	},
}

func httpJSON(method, url string, body interface{}) (int, map[string]interface{}, error) {
	var r io.Reader
	if body != nil {
		b, err := json.Marshal(body)
		if err != nil {
			return 0, nil, err
		}
		r = bytes.NewReader(b)
	}
	req, err := http.NewRequest(method, url, r)
	if err != nil {
		return 0, nil, err
	}
	req.Header.Set("Authorization", authToken())
	if body != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	resp, err := sharedHTTPClient.Do(req)
	if err != nil {
		return 0, nil, err
	}
	defer resp.Body.Close()
	raw, _ := io.ReadAll(resp.Body)
	var out map[string]interface{}
	if err := json.Unmarshal(raw, &out); err != nil {
		out = map[string]interface{}{"raw": strings.TrimSpace(string(raw))}
	}
	return resp.StatusCode, out, nil
}

func runDescribe(args []string) int {
	fs := flag.NewFlagSet("describe", flag.ContinueOnError)
	asJSON := fs.Bool("json", false, "Output machine-readable JSON")
	_ = fs.Parse(args)

	manifest := map[string]interface{}{
		"cli":         "vpsctl",
		"version":     cliVersion,
		"purpose":     "Unified VPS Hub CLI integrating Sir Hermes (:8095), Bifrost (:3001), and Sir Heimdall Tailscale Mesh (100.64.0.0/10).",
		"hub_url":       hubBaseURL(),
		"bifrost_url":   bifrostURL(),
		"cliproxy_url":  cliproxyURL(),
		"cloudroom_url": cloudroomURL(),
		"ram_laws": map[string]string{
			"node_ceiling":   "4096 MB",
			"server_ceiling": "8192 MB (KVM563 VPS Hub)",
		},
		"ports": map[string]string{
			"3001": "Bifrost Gateway (/health)",
			"8080": "CLIProxyAPI (/v1/models, /v1/chat/completions) — Token-reduction pool",
			"8095": "vps_hermes_bridge (/v1/hermes/*, /v1/heimdall/mesh, /v1/cliproxy/route)",
			"8420": "cloudroom-core (Rust sandbox & session teleportation, metrics :8421)",
			"8502": "Open-Notebook Deep Reasoning (Cyberdad247/open-notebook)",
			"9000": "camelot-webhook-receiver (loopback)",
		},
		"mesh_nodes": canonicalMeshNodes,
	}
	if *asJSON {
		printJSON(manifest)
		return 0
	}
	fmt.Printf("vpsctl (%s) — Camelot-OS VPS Hub CLI\n", cliVersion)
	fmt.Printf("  Hub (Hermes + Heimdall): %s\n", hubBaseURL())
	fmt.Printf("  Bifrost Gateway        : %s\n", bifrostURL())
	fmt.Println("  Subcommands:")
	fmt.Println("    describe [--json]                 Self-documenting architecture & 30-day runbook")
	fmt.Println("    capabilities [--json]             Machine-readable command/flag schema for agents")
	fmt.Println("    status [--json]                   Live Hermes, Heimdall, and Bifrost health")
	fmt.Println("    doctor [--json]                   Diagnose Tailnet, token, and bridge connectivity")
	fmt.Println("    hermes dispatch --intent --target Dispatch bounded Hermes task (--dry-run supported)")
	fmt.Println("    hermes trim [--json]              Trigger Go heap FreeOSMemory() on VPS Hub")
	fmt.Println("    cliproxy models [--json]          List normalized CLIProxyAPI (:8080) models")
	fmt.Println("    cliproxy compact --prompt         Compact prompt & route via CLIProxyAPI token pool")
	fmt.Println("    cloudroom <list|inspect> [--json] List or inspect per-Knight Cloudroom character sheets")
	fmt.Println("    youtube <describe|funnel> [--json] 1VIZION RCRDS (@1vizionrcrds) viral CLI & funnel")
	fmt.Println("    mesh status [--json]              Inspect Tailscale peers against canonical mesh")
	return 0
}

func runCapabilities(args []string) int {
	fs := flag.NewFlagSet("capabilities", flag.ContinueOnError)
	asJSON := fs.Bool("json", true, "Output JSON")
	_ = fs.Parse(args)
	_ = asJSON

	caps := map[string]interface{}{
		"binary":  "vpsctl",
		"version": cliVersion,
		"env_vars": []string{
			"VPS_HUB_URL (default http://100.110.180.18:8095)",
			"BIFROST_URL (default http://100.110.180.18:3001)",
			"CLIPROXY_URL (default http://100.110.180.18:8080)",
			"CLOUDROOM_URL (default http://100.110.180.18:8420)",
			"BIFROST_AUTH_TOKEN (Bearer token for Hermes/Bifrost)",
			"CLIPROXY_KEY (Optional key for CLIProxyAPI :8080)",
		},
		"commands": []map[string]interface{}{
			{"name": "describe", "flags": []string{"--json"}, "mutating": false},
			{"name": "capabilities", "flags": []string{"--json"}, "mutating": false},
			{"name": "status", "flags": []string{"--json"}, "mutating": false},
			{"name": "doctor", "flags": []string{"--json"}, "mutating": false},
			{"name": "hermes dispatch", "flags": []string{"--intent", "--target", "--client", "--dry-run", "--json"}, "mutating": true},
			{"name": "hermes trim", "flags": []string{"--json"}, "mutating": true},
			{"name": "cliproxy models", "flags": []string{"--json"}, "mutating": false},
			{"name": "cliproxy compact", "flags": []string{"--prompt", "--model", "--max-tokens", "--dry-run", "--json"}, "mutating": true},
			{"name": "cloudroom list", "flags": []string{"--root", "--json"}, "mutating": false},
			{"name": "cloudroom inspect", "flags": []string{"--knight", "--root", "--json"}, "mutating": false},
			{"name": "youtube describe", "flags": []string{"--json"}, "mutating": false},
			{"name": "youtube funnel", "flags": []string{"--platform", "--json"}, "mutating": false},
			{"name": "mesh status", "flags": []string{"--json"}, "mutating": false},
		},
		"heimdall_perimeter": "Tailscale CGNAT 100.64.0.0/10 or loopback required",
	}
	printJSON(caps)
	return 0
}

func runStatus(args []string) int {
	fs := flag.NewFlagSet("status", flag.ContinueOnError)
	asJSON := fs.Bool("json", false, "Output JSON")
	_ = fs.Parse(args)

	hermesCode, hermesRes, hermesErr := httpJSON(http.MethodGet, hubBaseURL()+"/v1/hermes/status", nil)
	heimdallCode, heimdallRes, heimdallErr := httpJSON(http.MethodGet, hubBaseURL()+"/v1/heimdall/mesh", nil)
	bifrostCode, bifrostRes, bifrostErr := httpJSON(http.MethodGet, bifrostURL()+"/health", nil)
	cliproxyCode, cliproxyRes, cliproxyErr := httpJSON(http.MethodGet, cliproxyURL()+"/v1/models", nil)
	cloudroomCode, cloudroomRes, cloudroomErr := httpJSON(http.MethodGet, cloudroomURL()+"/health", nil)

	report := map[string]interface{}{
		"hub_url":       hubBaseURL(),
		"bifrost_url":   bifrostURL(),
		"cliproxy_url":  cliproxyURL(),
		"cloudroom_url": cloudroomURL(),
		"hermes":        map[string]interface{}{"http_code": hermesCode, "data": hermesRes, "error": errStr(hermesErr)},
		"heimdall":      map[string]interface{}{"http_code": heimdallCode, "data": heimdallRes, "error": errStr(heimdallErr)},
		"bifrost":       map[string]interface{}{"http_code": bifrostCode, "data": bifrostRes, "error": errStr(bifrostErr)},
		"cliproxy":      map[string]interface{}{"http_code": cliproxyCode, "data": cliproxyRes, "error": errStr(cliproxyErr)},
		"cloudroom":     map[string]interface{}{"http_code": cloudroomCode, "data": cloudroomRes, "error": errStr(cloudroomErr)},
	}
	if *asJSON {
		printJSON(report)
	} else {
		fmt.Printf("Hermes (:8095)     : code=%d err=%s\n", hermesCode, errStr(hermesErr))
		fmt.Printf("Heimdall Gate      : code=%d err=%s\n", heimdallCode, errStr(heimdallErr))
		fmt.Printf("Bifrost (:3001)    : code=%d err=%s\n", bifrostCode, errStr(bifrostErr))
		fmt.Printf("CLIProxyAPI (:8080): code=%d err=%s\n", cliproxyCode, errStr(cliproxyErr))
		fmt.Printf("Cloudroom (:8420)  : code=%d err=%s\n", cloudroomCode, errStr(cloudroomErr))
	}
	if hermesErr != nil && heimdallErr != nil && bifrostErr != nil && cliproxyErr != nil && cloudroomErr != nil {
		return 1
	}
	return 0
}

func runDoctor(args []string) int {
	fs := flag.NewFlagSet("doctor", flag.ContinueOnError)
	asJSON := fs.Bool("json", false, "Output JSON")
	_ = fs.Parse(args)

	checks := []map[string]interface{}{}
	okAll := true

	tailnetOK := isTailnetURL(hubBaseURL())
	checks = append(checks, map[string]interface{}{
		"check": "tailnet_url_guard",
		"pass":  tailnetOK,
		"detail": fmt.Sprintf("VPS_HUB_URL=%s (must be 100.64.0.0/10 or loopback)", hubBaseURL()),
	})
	if !tailnetOK {
		okAll = false
	}

	explicitTok := strings.TrimSpace(os.Getenv("BIFROST_AUTH_TOKEN")) != ""
	checks = append(checks, map[string]interface{}{
		"check":  "bifrost_auth_token",
		"pass":   explicitTok,
		"detail": "BIFROST_AUTH_TOKEN env var set (dev fallback active if false)",
	})

	tsPath, tsErr := exec.LookPath("tailscale")
	checks = append(checks, map[string]interface{}{
		"check":  "tailscale_cli",
		"pass":   tsErr == nil,
		"detail": fmt.Sprintf("path=%s err=%s", tsPath, errStr(tsErr)),
	})

	code, _, err := httpJSON(http.MethodGet, hubBaseURL()+"/v1/heimdall/mesh", nil)
	bridgeOK := err == nil && code == http.StatusOK
	checks = append(checks, map[string]interface{}{
		"check":  "heimdall_mesh_probe",
		"pass":   bridgeOK,
		"detail": fmt.Sprintf("GET %s/v1/heimdall/mesh -> code=%d err=%s", hubBaseURL(), code, errStr(err)),
	})

	out := map[string]interface{}{"ok": okAll && bridgeOK, "checks": checks}
	if *asJSON {
		printJSON(out)
	} else {
		for _, c := range checks {
			mark := "PASS"
			if c["pass"] == false {
				mark = "WARN/FAIL"
			}
			fmt.Printf("[%s] %s: %s\n", mark, c["check"], c["detail"])
		}
	}
	if !okAll {
		return 1
	}
	return 0
}

func runHermes(args []string) int {
	if len(args) == 0 {
		fmt.Fprintln(os.Stderr, "usage: vpsctl hermes <dispatch|trim> [flags]")
		return 2
	}
	sub := args[0]
	rest := args[1:]
	switch sub {
	case "dispatch":
		fs := flag.NewFlagSet("hermes dispatch", flag.ContinueOnError)
		intent := fs.String("intent", "", "Hermes intent vector")
		target := fs.String("target", "", "Action target")
		clientID := fs.String("client", "vpsctl-agent", "Client or Knight ID")
		dryRun := fs.Bool("dry-run", false, "Validate and preview without executing")
		asJSON := fs.Bool("json", false, "Output JSON")
		if err := fs.Parse(rest); err != nil {
			return 2
		}
		if !isSafeToken(*intent) || !isSafeToken(*target) {
			fmt.Fprintln(os.Stderr, "HEIMDALL_DENY: --intent and --target must be non-empty and free of shell metacharacters")
			return 2
		}
		payload := map[string]interface{}{
			"client_id":     *clientID,
			"intent_vector": *intent,
			"action_target": *target,
			"parameters":    map[string]string{},
		}
		if *dryRun {
			res := map[string]interface{}{"dry_run": true, "url": hubBaseURL() + "/v1/hermes/dispatch", "payload": payload}
			if *asJSON {
				printJSON(res)
			} else {
				fmt.Printf("[DRY-RUN] POST %s/v1/hermes/dispatch intent=%s target=%s\n", hubBaseURL(), *intent, *target)
			}
			return 0
		}
		code, res, err := httpJSON(http.MethodPost, hubBaseURL()+"/v1/hermes/dispatch", payload)
		if *asJSON {
			printJSON(map[string]interface{}{"http_code": code, "response": res, "error": errStr(err)})
		} else {
			fmt.Printf("Hermes dispatch -> code=%d err=%s\n", code, errStr(err))
		}
		if err != nil || code >= 400 {
			return 1
		}
		return 0
	case "trim":
		fs := flag.NewFlagSet("hermes trim", flag.ContinueOnError)
		asJSON := fs.Bool("json", false, "Output JSON")
		_ = fs.Parse(rest)
		code, res, err := httpJSON(http.MethodPost, hubBaseURL()+"/v1/hermes/trim", nil)
		if *asJSON {
			printJSON(map[string]interface{}{"http_code": code, "response": res, "error": errStr(err)})
		} else {
			fmt.Printf("Hermes trim -> code=%d err=%s\n", code, errStr(err))
		}
		if err != nil || code >= 400 {
			return 1
		}
		return 0
	default:
		fmt.Fprintf(os.Stderr, "unknown hermes subcommand: %s\n", sub)
		return 2
	}
}

func runCliProxy(args []string) int {
	if len(args) == 0 {
		fmt.Fprintln(os.Stderr, "usage: vpsctl cliproxy <models|compact> [flags]")
		return 2
	}
	sub := args[0]
	rest := args[1:]
	switch sub {
	case "models":
		fs := flag.NewFlagSet("cliproxy models", flag.ContinueOnError)
		asJSON := fs.Bool("json", false, "Output JSON")
		_ = fs.Parse(rest)
		code, res, err := httpJSON(http.MethodGet, cliproxyURL()+"/v1/models", nil)
		if *asJSON {
			printJSON(map[string]interface{}{"http_code": code, "data": res, "error": errStr(err)})
		} else {
			fmt.Printf("CLIProxyAPI (:8080) models -> code=%d err=%s\n", code, errStr(err))
		}
		if err != nil || code >= 400 {
			return 1
		}
		return 0
	case "compact":
		fs := flag.NewFlagSet("cliproxy compact", flag.ContinueOnError)
		prompt := fs.String("prompt", "", "Prompt text to compact and route")
		model := fs.String("model", "gemini-2.5-flash", "Target CLIProxyAPI model")
		maxTokens := fs.Int("max-tokens", 512, "Max output tokens")
		dryRun := fs.Bool("dry-run", false, "Preview compaction without calling CLIProxyAPI")
		asJSON := fs.Bool("json", false, "Output JSON")
		if err := fs.Parse(rest); err != nil {
			return 2
		}
		if strings.TrimSpace(*prompt) == "" {
			fmt.Fprintln(os.Stderr, "cliproxy compact requires --prompt")
			return 2
		}
		compacted, savedPct := compactPrompt(*prompt)
		payload := map[string]interface{}{
			"prompt":            compacted,
			"model":             *model,
			"max_tokens":        *maxTokens,
			"raw_chars":         len(*prompt),
			"compressed_chars":  len(compacted),
			"token_savings_pct": savedPct,
		}
		if *dryRun {
			res := map[string]interface{}{"dry_run": true, "url": hubBaseURL() + "/v1/cliproxy/route", "payload": payload}
			if *asJSON {
				printJSON(res)
			} else {
				fmt.Printf("[DRY-RUN] CLIProxyAPI compact model=%s saved=%d%% (%d->%d chars)\n", *model, savedPct, len(*prompt), len(compacted))
			}
			return 0
		}
		code, res, err := httpJSON(http.MethodPost, hubBaseURL()+"/v1/cliproxy/route", payload)
		if *asJSON {
			printJSON(map[string]interface{}{"http_code": code, "response": res, "error": errStr(err)})
		} else {
			fmt.Printf("CLIProxyAPI route -> code=%d saved=%d%% err=%s\n", code, savedPct, errStr(err))
		}
		if err != nil || code >= 400 {
			return 1
		}
		return 0
	default:
		fmt.Fprintf(os.Stderr, "unknown cliproxy subcommand: %s\n", sub)
		return 2
	}
}

func defaultKnightsDir() string {
	if d := strings.TrimSpace(os.Getenv("CAMELOT_KNIGHTS_DIR")); d != "" {
		return d
	}
	candidates := []string{
		filepath.Join(".agent", "cartridges", "knights"),
		filepath.Join("..", "..", ".agent", "cartridges", "knights"),
		filepath.Join("..", "..", "..", ".agent", "cartridges", "knights"),
		filepath.Join("..", "..", "..", "..", ".agent", "cartridges", "knights"),
	}
	for _, c := range candidates {
		if st, err := os.Stat(c); err == nil && st.IsDir() {
			return c
		}
	}
	return candidates[0]
}

func runCloudroom(args []string) int {
	if len(args) == 0 {
		fmt.Fprintln(os.Stderr, "usage: vpsctl cloudroom <list|inspect> [flags]")
		return 2
	}
	sub := args[0]
	rest := args[1:]
	switch sub {
	case "list":
		fs := flag.NewFlagSet("cloudroom list", flag.ContinueOnError)
		root := fs.String("root", defaultKnightsDir(), "Path to .agent/cartridges/knights")
		asJSON := fs.Bool("json", false, "Output JSON")
		_ = fs.Parse(rest)
		entries, err := os.ReadDir(*root)
		if err != nil {
			fmt.Fprintf(os.Stderr, "cloudroom list failed: %v\n", err)
			return 1
		}
		rooms := []map[string]interface{}{}
		for _, e := range entries {
			if !e.IsDir() {
				continue
			}
			raw, rerr := os.ReadFile(filepath.Join(*root, e.Name(), "cloudroom.json"))
			if rerr != nil {
				continue
			}
			var m map[string]interface{}
			if json.Unmarshal(raw, &m) == nil {
				rooms = append(rooms, m)
			}
		}
		if *asJSON {
			printJSON(map[string]interface{}{"count": len(rooms), "cloudrooms": rooms})
		} else {
			fmt.Printf("Knight Cloudrooms (%d):\n", len(rooms))
			for _, r := range rooms {
				fmt.Printf("  %-20s %-18s %s\n", r["knight_id"], r["room_id"], r["cloudbrain_uuid"])
			}
		}
		return 0
	case "inspect":
		fs := flag.NewFlagSet("cloudroom inspect", flag.ContinueOnError)
		knight := fs.String("knight", "", "Knight ID (e.g. merlin_omega)")
		root := fs.String("root", defaultKnightsDir(), "Path to .agent/cartridges/knights")
		asJSON := fs.Bool("json", false, "Output JSON")
		if err := fs.Parse(rest); err != nil {
			return 2
		}
		if !isSafeToken(*knight) {
			fmt.Fprintln(os.Stderr, "cloudroom inspect requires a valid --knight identifier")
			return 2
		}
		raw, err := os.ReadFile(filepath.Join(*root, *knight, "cloudroom.json"))
		if err != nil {
			fmt.Fprintf(os.Stderr, "cloudroom inspect failed: %v\n", err)
			return 1
		}
		var m map[string]interface{}
		if err := json.Unmarshal(raw, &m); err != nil {
			fmt.Fprintf(os.Stderr, "invalid cloudroom.json: %v\n", err)
			return 1
		}
		if *asJSON {
			printJSON(m)
		} else {
			fmt.Printf("Cloudroom: %s (%s) | Spark: %s | Memory: %v MB\n", m["knight_name"], m["room_id"], m["spark_id"], m["memory_ceiling_mb"])
		}
		return 0
	default:
		fmt.Fprintf(os.Stderr, "unknown cloudroom subcommand: %s\n", sub)
		return 2
	}
}

func runYouTube(args []string) int {
	if len(args) == 0 {
		fmt.Fprintln(os.Stderr, "usage: vpsctl youtube <describe|funnel> [flags]")
		return 2
	}
	sub := args[0]
	rest := args[1:]
	switch sub {
	case "describe":
		fs := flag.NewFlagSet("youtube describe", flag.ContinueOnError)
		asJSON := fs.Bool("json", false, "Output JSON")
		_ = fs.Parse(rest)
		profile := map[string]interface{}{
			"label":               "1VIZION RCRDS",
			"channel_url":         "https://www.youtube.com/@1vizionrcrds",
			"subscribe_url":       "https://www.youtube.com/@1vizionrcrds?sub_confirmation=1",
			"contact":             "onevizionrecords@gmail.com",
			"sonic_signature":     "138 BPM / 32-bit mastered / -14 LUFS",
			"visual_signature":    "Chiaroscuro + Seed Dance 2 + Obsidian #050507 / Luxora Gold #D4AF37",
			"lead_knight":         "LADY_APIS",
			"supporting_knights":  []string{"INVISIONED_MARKETING", "SIR_SONUS", "SIR_BORIS", "SIR_LINK", "SIR_CODEX", "MERLIN_OMEGA", "LADY_MNEMOSYNE"},
			"last_30_days_skills": []string{"camelot-ffmpeg-forge", "camelot-interactive-cinematics", "dispatching-parallel-agents", "verification-before-completion", "plugin-dev:agent-development"},
			"sir_link_slugs": map[string]string{
				"yt": "/r/xmas26-yt",
				"tt": "/r/xmas26-tt",
				"ig": "/r/xmas26-ig",
				"fb": "/r/xmas26-fb",
				"x":  "/r/xmas26-x",
			},
		}
		if *asJSON {
			printJSON(profile)
		} else {
			fmt.Printf("1VIZION RCRDS (%s) — Lead: LADY_APIS\n", profile["subscribe_url"])
		}
		return 0
	case "funnel":
		fs := flag.NewFlagSet("youtube funnel", flag.ContinueOnError)
		platform := fs.String("platform", "yt", "Target platform: yt|ig|fb|tt|x")
		asJSON := fs.Bool("json", false, "Output JSON")
		if err := fs.Parse(rest); err != nil {
			return 2
		}
		p := strings.ToLower(strings.TrimSpace(*platform))
		slug := "/r/xmas26-" + p
		mode := "comment_to_dm"
		cta := "Comment CHRISTMAS or 1VIZION to receive " + slug + " via DM + subscribe at https://www.youtube.com/@1vizionrcrds?sub_confirmation=1"
		if p == "yt" {
			mode = "pinned_comment_and_sub_confirmation"
			cta = "Hit Like, comment CHRISTMAS, and tap the Pinned Comment (" + slug + ") | Subscribe: https://www.youtube.com/@1vizionrcrds?sub_confirmation=1"
		}
		out := map[string]interface{}{
			"platform":      p,
			"mode":          mode,
			"sir_link_slug": slug,
			"subscribe_url": "https://www.youtube.com/@1vizionrcrds?sub_confirmation=1",
			"keywords":      []string{"CHRISTMAS", "1VIZION", "CONCERT"},
			"cta":           cta,
		}
		if *asJSON {
			printJSON(out)
		} else {
			fmt.Println(cta)
		}
		return 0
	default:
		fmt.Fprintf(os.Stderr, "unknown youtube subcommand: %s\n", sub)
		return 2
	}
}

func runMesh(args []string) int {
	if len(args) == 0 || args[0] != "status" {
		fmt.Fprintln(os.Stderr, "usage: vpsctl mesh status [--json]")
		return 2
	}
	fs := flag.NewFlagSet("mesh status", flag.ContinueOnError)
	asJSON := fs.Bool("json", false, "Output JSON")
	_ = fs.Parse(args[1:])

	outBytes, err := exec.Command("tailscale", "status", "--json").Output()
	res := map[string]interface{}{
		"canonical_nodes": canonicalMeshNodes,
		"tailscale_live":  err == nil,
		"error":           errStr(err),
	}
	if err == nil {
		var parsed map[string]interface{}
		if json.Unmarshal(outBytes, &parsed) == nil {
			res["self"] = parsed["Self"]
		}
	}
	if *asJSON {
		printJSON(res)
	} else {
		fmt.Printf("Sir Heimdall Canonical Mesh (%d nodes), tailscale_live=%v\n", len(canonicalMeshNodes), err == nil)
		for _, n := range canonicalMeshNodes {
			fmt.Printf("  %-18s %-16s %-14s %s\n", n.Name, n.IP, n.LawCap, n.Role)
		}
	}
	return 0
}

func errStr(err error) string {
	if err == nil {
		return ""
	}
	return err.Error()
}

func Execute(args []string) int {
	if len(args) == 0 {
		return runDescribe(nil)
	}
	switch args[0] {
	case "describe", "help", "--help", "-h":
		return runDescribe(args[1:])
	case "capabilities":
		return runCapabilities(args[1:])
	case "status":
		return runStatus(args[1:])
	case "doctor":
		return runDoctor(args[1:])
	case "hermes":
		return runHermes(args[1:])
	case "cliproxy":
		return runCliProxy(args[1:])
	case "cloudroom":
		return runCloudroom(args[1:])
	case "youtube":
		return runYouTube(args[1:])
	case "mesh":
		return runMesh(args[1:])
	default:
		fmt.Fprintf(os.Stderr, "unknown command %q; run 'vpsctl describe'\n", args[0])
		return 2
	}
}

func main() {
	os.Exit(Execute(os.Args[1:]))
}
