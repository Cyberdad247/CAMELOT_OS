package main

import (
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestIsTailscaleOrLoopback(t *testing.T) {
	cases := []struct {
		addr string
		want bool
	}{
		{"100.110.180.18:8095", true},
		{"100.118.224.52:54321", true},
		{"127.0.0.1:9000", true},
		{"[::1]:9000", true},
		{"162.35.107.134:443", false},
		{"8.8.8.8:80", false},
	}
	for _, tc := range cases {
		if got := isTailscaleOrLoopback(tc.addr); got != tc.want {
			t.Fatalf("isTailscaleOrLoopback(%q) = %v, want %v", tc.addr, got, tc.want)
		}
	}
}

func TestHeimdallMeshMiddleware(t *testing.T) {
	handler := heimdallMeshMiddleware(http.HandlerFunc(handleHeimdallMesh))

	reqWAN := httptest.NewRequest(http.MethodGet, "/v1/heimdall/mesh", nil)
	reqWAN.RemoteAddr = "162.35.107.134:12345"
	rrWAN := httptest.NewRecorder()
	handler.ServeHTTP(rrWAN, reqWAN)
	if rrWAN.Code != http.StatusForbidden {
		t.Fatalf("expected 403 for WAN IP, got %d", rrWAN.Code)
	}

	reqTS := httptest.NewRequest(http.MethodGet, "/v1/heimdall/mesh", nil)
	reqTS.RemoteAddr = "100.118.224.52:12345"
	rrTS := httptest.NewRecorder()
	handler.ServeHTTP(rrTS, reqTS)
	if rrTS.Code != http.StatusOK {
		t.Fatalf("expected 200 for Tailscale IP, got %d", rrTS.Code)
	}
}

func TestIsAllowedIntent(t *testing.T) {
	if !isAllowedIntent("sync_worldtree", "vps_hub") {
		t.Fatal("expected valid intent/target to pass")
	}
	if isAllowedIntent("sync; rm -rf /", "vps_hub") {
		t.Fatal("expected shell metacharacters to be blocked")
	}
}

func TestCompactPromptForTokenReduction(t *testing.T) {
	out, saved := compactPromptForTokenReduction("  audit   the   vps   hub    mesh  ")
	if out != "audit the vps hub mesh" {
		t.Fatalf("unexpected compacted output: %q", out)
	}
	if saved <= 0 {
		t.Fatalf("expected positive token savings, got %d", saved)
	}
}
