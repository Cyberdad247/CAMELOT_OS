// SPDX-License-Identifier: MIT
package main

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"testing"
)

func TestSirMuseHandshakeAndSkillsBinding(t *testing.T) {
	tmp := t.TempDir()
	rt := filepath.Join(tmp, "03_VAULT", "runtime_state")
	onb := filepath.Join(rt, "open_notebook")
	if err := os.MkdirAll(onb, 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(
		filepath.Join(onb, "lukas_omega_tissue.json"),
		[]byte(`[{"knight_id":"LUKAS_OMEGA","cloudbrain_uuid":"bebdf3e3-bbb0-455b-9c02-1469202baf74"}]`),
		0o644,
	); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(
		filepath.Join(rt, "spark_immutability_manifest.json"),
		[]byte(`{"sparks":{"lukas_omega":{"sha256":"64c2ba8e207db5a8000000000000000000000000000000000000000000000000"}}}`),
		0o644,
	); err != nil {
		t.Fatal(err)
	}

	resolver := NewCloudBrainResolver(tmp)
	store := NewSirMuseHandshakeStore(resolver, tmp)
	cfg := config{GatewayToken: "test-token"}
	mux := http.NewServeMux()
	RegisterAuthenticatedSirMuseRoutes(mux, store, cfg)

	body := []byte(`{"knight_id":"LUKAS_OMEGA","spark_sha256":"64c2ba8e207db5a8000000000000000000000000000000000000000000000000"}`)
	req := httptest.NewRequest(http.MethodPost, "/v1/muse/handshake", bytes.NewReader(body))
	req.Header.Set("Authorization", "Bearer test-token")
	rr := httptest.NewRecorder()
	mux.ServeHTTP(rr, req)

	if rr.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d: %s", rr.Code, rr.Body.String())
	}
	var receipt SirMuseHandshakeReceipt
	if err := json.Unmarshal(rr.Body.Bytes(), &receipt); err != nil {
		t.Fatal(err)
	}
	if !receipt.SparkVerified || receipt.Status != "HANDSHAKE_SPARK_VERIFIED" {
		t.Fatalf("expected HANDSHAKE_SPARK_VERIFIED, got %+v", receipt)
	}
	if receipt.SkillsCloudBrainUUID != SkillsCloudBrainUUID {
		t.Fatalf("expected Skills UUID %s, got %s", SkillsCloudBrainUUID, receipt.SkillsCloudBrainUUID)
	}
	if receipt.CloudBrainUUID != "bebdf3e3-bbb0-455b-9c02-1469202baf74" {
		t.Fatalf("expected Lukas live UUID, got %s", receipt.CloudBrainUUID)
	}

	// Verify list endpoint
	listReq := httptest.NewRequest(http.MethodGet, "/v1/muse/handshakes", nil)
	listReq.Header.Set("Authorization", "Bearer test-token")
	listRR := httptest.NewRecorder()
	mux.ServeHTTP(listRR, listReq)
	if listRR.Code != http.StatusOK {
		t.Fatalf("expected 200 on list, got %d", listRR.Code)
	}
}
