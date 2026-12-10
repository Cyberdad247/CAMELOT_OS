// SPDX-License-Identifier: MIT

package main

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func postJSON(t *testing.T, handler http.Handler, path string, payload any, headers map[string]string) *httptest.ResponseRecorder {
	t.Helper()
	body, err := json.Marshal(payload)
	if err != nil {
		t.Fatalf("marshal payload failed: %v", err)
	}
	req := httptest.NewRequest(http.MethodPost, path, bytes.NewReader(body))
	req.Header.Set("Content-Type", "application/json")
	for k, v := range headers {
		req.Header.Set(k, v)
	}
	rec := httptest.NewRecorder()
	handler.ServeHTTP(rec, req)
	return rec
}

func TestTeleportFullRoundTrip(t *testing.T) {
	mux := http.NewServeMux()
	store := NewTeleportStore()
	RegisterTeleportRoutes(mux, store)

	rawHistory := `{"turn":1,"knight":"SIR_HELIO","event":"checkpoint_cybertronia"}` + "\n" +
		`{"turn":2,"knight":"HERMES_PRIME","event":"ready_for_resume"}`

	gzipB64, digest, err := CompressHistory([]byte(rawHistory))
	if err != nil {
		t.Fatalf("CompressHistory failed: %v", err)
	}

	// 1. Freeze on cybertronia
	freezeManifest := TeleportSessionManifest{
		SessionID:       "sess-camelot-001",
		Harness:         "camelot-cloudroom-v1",
		Model:           "gemini-3.8-flash",
		Effort:          "high",
		SourceNode:      "cybertronia",
		TargetNode:      "VPS Hermes_Prime",
		NativeCursorEOF: 4096,
		Metadata: map[string]any{
			"workspace": "CAMELOT_OS",
			"knight":    "SIR_HELIO",
		},
	}
	freezeRec := postJSON(t, mux, "/v1/teleport/freeze", freezeManifest, nil)
	if freezeRec.Code != http.StatusOK {
		t.Fatalf("freeze expected 200, got %d: %s", freezeRec.Code, freezeRec.Body.String())
	}

	var freezeBody map[string]any
	if err := json.Unmarshal(freezeRec.Body.Bytes(), &freezeBody); err != nil {
		t.Fatalf("unmarshal freeze response failed: %v", err)
	}
	if freezeBody["status"] != "frozen" {
		t.Fatalf("expected status frozen, got %v", freezeBody["status"])
	}

	// 2. Transfer gzipped delta + SHA-256 to VPS Hermes_Prime
	transferManifest := TeleportSessionManifest{
		SessionID:         "sess-camelot-001",
		TargetNode:        "VPS Hermes_Prime",
		HistoryGzipBase64: gzipB64,
		SHA256:            digest,
	}
	transferRec := postJSON(t, mux, "/v1/teleport/transfer", transferManifest, nil)
	if transferRec.Code != http.StatusOK {
		t.Fatalf("transfer expected 200, got %d: %s", transferRec.Code, transferRec.Body.String())
	}

	var transferBody map[string]any
	if err := json.Unmarshal(transferRec.Body.Bytes(), &transferBody); err != nil {
		t.Fatalf("unmarshal transfer response failed: %v", err)
	}
	if transferBody["status"] != "staged" {
		t.Fatalf("expected status staged, got %v", transferBody["status"])
	}
	if transferBody["sha256"] != digest {
		t.Fatalf("expected sha256 %q, got %v", digest, transferBody["sha256"])
	}

	// 3. Resume on VPS Hermes_Prime at EOF cursor
	resumeReq := TeleportResumeRequest{
		RequestID:  "req-resume-001",
		SessionID:  "sess-camelot-001",
		TargetNode: "VPS Hermes_Prime",
		SHA256:     digest,
	}
	resumeRec := postJSON(t, mux, "/v1/teleport/resume", resumeReq, nil)
	if resumeRec.Code != http.StatusOK {
		t.Fatalf("resume expected 200, got %d: %s", resumeRec.Code, resumeRec.Body.String())
	}

	var resumeResp TeleportResumeResponse
	if err := json.Unmarshal(resumeRec.Body.Bytes(), &resumeResp); err != nil {
		t.Fatalf("unmarshal resume response failed: %v", err)
	}
	if resumeResp.Status != "resumed" {
		t.Fatalf("expected status resumed, got %q", resumeResp.Status)
	}
	if resumeResp.NativeCursorEOF != 4096 {
		t.Fatalf("expected native_cursor_eof 4096, got %d", resumeResp.NativeCursorEOF)
	}
	if resumeResp.History != rawHistory {
		t.Fatalf("decompressed history mismatch:\ngot:  %q\nwant: %q", resumeResp.History, rawHistory)
	}
	if resumeResp.Manifest.SourceNode != "cybertronia" || resumeResp.Manifest.Model != "gemini-3.8-flash" {
		t.Fatalf("expected frozen manifest fields preserved, got %+v", resumeResp.Manifest)
	}
	if resumeResp.IdempotentReplay {
		t.Fatalf("first resume must not be marked idempotent_replay")
	}
}

func TestTeleportSHA256TamperRejection(t *testing.T) {
	mux := http.NewServeMux()
	store := NewTeleportStore()
	RegisterTeleportRoutes(mux, store)

	gzipB64, validDigest, err := CompressHistory([]byte("trusted-history-payload"))
	if err != nil {
		t.Fatalf("CompressHistory failed: %v", err)
	}

	// Flip last hex character to simulate digest tampering.
	tamperedDigest := validDigest[:len(validDigest)-1] + "0"
	if tamperedDigest == validDigest {
		tamperedDigest = validDigest[:len(validDigest)-1] + "1"
	}

	// Transfer with tampered digest must be rejected with 422.
	transferRec := postJSON(t, mux, "/v1/teleport/transfer", TeleportSessionManifest{
		SessionID:         "sess-tamper-001",
		SourceNode:        "cybertronia",
		TargetNode:        "VPS Hermes_Prime",
		HistoryGzipBase64: gzipB64,
		SHA256:            tamperedDigest,
	}, nil)
	if transferRec.Code != http.StatusUnprocessableEntity {
		t.Fatalf("expected 422 on tampered transfer digest, got %d: %s", transferRec.Code, transferRec.Body.String())
	}

	// Stage valid payload, then tamper with stored gzip delta to verify resume catches it.
	validTransfer := postJSON(t, mux, "/v1/teleport/transfer", TeleportSessionManifest{
		SessionID:         "sess-tamper-002",
		SourceNode:        "cybertronia",
		TargetNode:        "VPS Hermes_Prime",
		HistoryGzipBase64: gzipB64,
		SHA256:            validDigest,
	}, nil)
	if validTransfer.Code != http.StatusOK {
		t.Fatalf("valid transfer expected 200, got %d: %s", validTransfer.Code, validTransfer.Body.String())
	}

	tamperedGzip, _, err := CompressHistory([]byte("tampered-history-payload"))
	if err != nil {
		t.Fatalf("CompressHistory failed: %v", err)
	}
	store.mu.Lock()
	store.sessions["sess-tamper-002"].Manifest.HistoryGzipBase64 = tamperedGzip
	store.mu.Unlock()

	resumeRec := postJSON(t, mux, "/v1/teleport/resume", TeleportResumeRequest{
		RequestID: "req-tamper-resume",
		SessionID: "sess-tamper-002",
	}, nil)
	if resumeRec.Code != http.StatusUnprocessableEntity {
		t.Fatalf("expected 422 on tampered staged delta during resume, got %d: %s", resumeRec.Code, resumeRec.Body.String())
	}
}

func TestTeleportSecretLeakRejectionAndSanitizer(t *testing.T) {
	mux := http.NewServeMux()
	store := NewTeleportStore()
	RegisterTeleportRoutes(mux, store)

	gzipB64, digest, err := CompressHistory([]byte("clean-history"))
	if err != nil {
		t.Fatalf("CompressHistory failed: %v", err)
	}

	secretCases := []struct {
		name     string
		metadata map[string]any
	}{
		{"secret_key", map[string]any{"client_secret": "s3cr3t"}},
		{"token_key", map[string]any{"oauth_token": "tok_live_123"}},
		{"api_key", map[string]any{"nested": map[string]any{"openai_api_key": "sk-123"}}},
		{"password_key", map[string]any{"items": []any{map[string]any{"db_password": "pw"}}}},
	}

	for _, tc := range secretCases {
		t.Run("freeze_"+tc.name, func(t *testing.T) {
			rec := postJSON(t, mux, "/v1/teleport/freeze", TeleportSessionManifest{
				SessionID:       "sess-secret-" + tc.name,
				SourceNode:      "cybertronia",
				TargetNode:      "VPS Hermes_Prime",
				NativeCursorEOF: 100,
				Metadata:        tc.metadata,
			}, nil)
			if rec.Code != http.StatusBadRequest {
				t.Fatalf("expected 400 on secret leak %s, got %d: %s", tc.name, rec.Code, rec.Body.String())
			}
			if !strings.Contains(strings.ToLower(rec.Body.String()), "secret") {
				t.Fatalf("expected secret error detail, got %s", rec.Body.String())
			}
		})

		t.Run("transfer_"+tc.name, func(t *testing.T) {
			rec := postJSON(t, mux, "/v1/teleport/transfer", TeleportSessionManifest{
				SessionID:         "sess-secret-xfer-" + tc.name,
				SourceNode:        "cybertronia",
				TargetNode:        "VPS Hermes_Prime",
				HistoryGzipBase64: gzipB64,
				SHA256:            digest,
				Metadata:          tc.metadata,
			}, nil)
			if rec.Code != http.StatusBadRequest {
				t.Fatalf("expected 400 on transfer secret leak %s, got %d: %s", tc.name, rec.Code, rec.Body.String())
			}
		})
	}

	// Verify SanitizeMetadata strips secret keys while retaining safe fields.
	sanitized := SanitizeMetadata(map[string]any{
		"knight":        "SIR_HELIO",
		"api_key":       "should-strip",
		"refresh_token": "should-strip",
		"nested": map[string]any{
			"region":        "tailnet",
			"user_password": "should-strip",
			"client_secret": "should-strip",
		},
	})
	if sanitized["knight"] != "SIR_HELIO" {
		t.Fatalf("expected safe key preserved, got %+v", sanitized)
	}
	if _, exists := sanitized["api_key"]; exists {
		t.Fatalf("expected api_key stripped")
	}
	if _, exists := sanitized["refresh_token"]; exists {
		t.Fatalf("expected refresh_token stripped")
	}
	nested, ok := sanitized["nested"].(map[string]any)
	if !ok || nested["region"] != "tailnet" || len(nested) != 1 {
		t.Fatalf("expected only safe nested key preserved, got %+v", nested)
	}
}

func TestTeleportResumeIdempotency(t *testing.T) {
	mux := http.NewServeMux()
	store := NewTeleportStore()
	RegisterTeleportRoutes(mux, store)

	rawHistory := "idempotent-session-delta-payload"
	gzipB64, digest, err := CompressHistory([]byte(rawHistory))
	if err != nil {
		t.Fatalf("CompressHistory failed: %v", err)
	}

	if rec := postJSON(t, mux, "/v1/teleport/freeze", TeleportSessionManifest{
		SessionID:       "sess-idem-001",
		SourceNode:      "cybertronia",
		TargetNode:      "VPS Hermes_Prime",
		NativeCursorEOF: 2048,
	}, nil); rec.Code != http.StatusOK {
		t.Fatalf("freeze failed: %d %s", rec.Code, rec.Body.String())
	}

	if rec := postJSON(t, mux, "/v1/teleport/transfer", TeleportSessionManifest{
		SessionID:         "sess-idem-001",
		TargetNode:        "VPS Hermes_Prime",
		HistoryGzipBase64: gzipB64,
		SHA256:            digest,
	}, nil); rec.Code != http.StatusOK {
		t.Fatalf("transfer failed: %d %s", rec.Code, rec.Body.String())
	}

	reqPayload := TeleportResumeRequest{
		RequestID:  "req-idempotent-42",
		SessionID:  "sess-idem-001",
		TargetNode: "VPS Hermes_Prime",
	}

	firstRec := postJSON(t, mux, "/v1/teleport/resume", reqPayload, nil)
	if firstRec.Code != http.StatusOK {
		t.Fatalf("first resume expected 200, got %d: %s", firstRec.Code, firstRec.Body.String())
	}
	var firstResp TeleportResumeResponse
	if err := json.Unmarshal(firstRec.Body.Bytes(), &firstResp); err != nil {
		t.Fatalf("unmarshal first resume failed: %v", err)
	}
	if firstResp.IdempotentReplay {
		t.Fatalf("expected first resume idempotent_replay=false")
	}

	// Duplicate request_id must return cached idempotent replay with identical history & EOF cursor.
	secondRec := postJSON(t, mux, "/v1/teleport/resume", reqPayload, nil)
	if secondRec.Code != http.StatusOK {
		t.Fatalf("second resume expected 200, got %d: %s", secondRec.Code, secondRec.Body.String())
	}
	var secondResp TeleportResumeResponse
	if err := json.Unmarshal(secondRec.Body.Bytes(), &secondResp); err != nil {
		t.Fatalf("unmarshal second resume failed: %v", err)
	}
	if !secondResp.IdempotentReplay {
		t.Fatalf("expected duplicate request_id to return idempotent_replay=true")
	}
	if secondResp.History != firstResp.History || secondResp.NativeCursorEOF != firstResp.NativeCursorEOF || secondResp.SHA256 != firstResp.SHA256 {
		t.Fatalf("idempotent replay mismatch:\nfirst:  %+v\nsecond: %+v", firstResp, secondResp)
	}
}

func TestTeleportAuthenticatedRoutes(t *testing.T) {
	mux := http.NewServeMux()
	store := NewTeleportStore()
	cfg := config{
		GatewayToken: "camelot-test-bearer",
	}
	RegisterAuthenticatedTeleportRoutes(mux, store, cfg)

	manifest := TeleportSessionManifest{
		SessionID:       "sess-auth-001",
		SourceNode:      "cybertronia",
		TargetNode:      "VPS Hermes_Prime",
		NativeCursorEOF: 128,
	}

	// Missing auth header -> 401
	unauthRec := postJSON(t, mux, "/v1/teleport/freeze", manifest, nil)
	if unauthRec.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 without token, got %d", unauthRec.Code)
	}

	// Wrong token -> 401
	wrongRec := postJSON(t, mux, "/v1/teleport/freeze", manifest, map[string]string{
		"Authorization": "Bearer wrong-token",
	})
	if wrongRec.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 with wrong token, got %d", wrongRec.Code)
	}

	// Valid bearer token -> 200
	okRec := postJSON(t, mux, "/v1/teleport/freeze", manifest, map[string]string{
		"Authorization": "Bearer camelot-test-bearer",
	})
	if okRec.Code != http.StatusOK {
		t.Fatalf("expected 200 with valid token, got %d: %s", okRec.Code, okRec.Body.String())
	}
}
