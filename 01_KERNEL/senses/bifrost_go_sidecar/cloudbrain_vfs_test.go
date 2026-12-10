// SPDX-License-Identifier: MIT

package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func setupTestTissueRepo(t *testing.T) string {
	t.Helper()
	repoRoot := t.TempDir()
	tissueDir := filepath.Join(repoRoot, "03_VAULT", "runtime_state", "open_notebook")
	if err := os.MkdirAll(tissueDir, 0o755); err != nil {
		t.Fatalf("mkdir tissueDir failed: %v", err)
	}

	// Array-style tissue file matching real sir_helios_tissue.json structure.
	sirHeliosTissue := `[
  {
    "knight_id": "SIR_HELIOS",
    "worldtree_home": "a0a4bfb9-e847-4c38-be39-7aee398f0795",
    "artifact_type": "note",
    "title": "Telemetry Verification"
  },
  {
    "knight_id": "SIR_HELIOS",
    "cloudbrain_uuid": "ab8aa359-2b3b-4bc1-b41f-34979cdc184e",
    "worldtree_root": "a0a4bfb9-e847-4c38-be39-7aee398f0795",
    "status": "LIVING_CLOUDBRAIN_EMBEDDED"
  }
]`
	if err := os.WriteFile(filepath.Join(tissueDir, "sir_helios_tissue.json"), []byte(sirHeliosTissue), 0o600); err != nil {
		t.Fatalf("write sir_helios_tissue.json failed: %v", err)
	}

	// Single-object tissue file using notebook_uuid.
	ladyMnemosyneTissue := `{
  "knight_id": "LADY_MNEMOSYNE",
  "notebook_uuid": "11111111-2222-3333-4444-555555555555"
}`
	if err := os.WriteFile(filepath.Join(tissueDir, "lady_mnemosyne_tissue.json"), []byte(ladyMnemosyneTissue), 0o600); err != nil {
		t.Fatalf("write lady_mnemosyne_tissue.json failed: %v", err)
	}

	// Tissue file with no explicit CloudBrain UUID -> must fall back to WORLD_TREE.
	noUUIDTissue := `[
  {
    "knight_id": "SIR_KAY",
    "worldtree_home": "a0a4bfb9-e847-4c38-be39-7aee398f0795",
    "artifact_type": "note"
  }
]`
	if err := os.WriteFile(filepath.Join(tissueDir, "sir_kay_tissue.json"), []byte(noUUIDTissue), 0o600); err != nil {
		t.Fatalf("write sir_kay_tissue.json failed: %v", err)
	}

	return repoRoot
}

func TestCloudBrainResolverDynamicTissueDiscoveryAndFallback(t *testing.T) {
	repoRoot := setupTestTissueRepo(t)
	resolver := NewCloudBrainResolver(repoRoot)

	// 1. Dynamic discovery of sir_helios_tissue.json (case/separator insensitive lookup).
	helios := resolver.Resolve("sir_helios")
	if helios.KnightID != "SIR_HELIOS" {
		t.Fatalf("expected KnightID SIR_HELIOS, got %q", helios.KnightID)
	}
	if helios.Slug != "sir_helios" {
		t.Fatalf("expected Slug sir_helios, got %q", helios.Slug)
	}
	if helios.CloudBrainUUID != "ab8aa359-2b3b-4bc1-b41f-34979cdc184e" {
		t.Fatalf("expected sir_helios UUID, got %q", helios.CloudBrainUUID)
	}
	if helios.FallbackToWorldTree {
		t.Fatalf("expected FallbackToWorldTree=false for sir_helios")
	}
	if helios.VFSKnightCoord != "vfs://worldtree/knights/sir_helios/" {
		t.Fatalf("unexpected VFSKnightCoord: %q", helios.VFSKnightCoord)
	}
	if helios.VFSSessionRoot != "vfs://worldtree/sessions/sir_helios/" {
		t.Fatalf("unexpected VFSSessionRoot: %q", helios.VFSSessionRoot)
	}
	if !strings.HasSuffix(filepath.ToSlash(helios.GraphitiDB), "/03_VAULT/memory/graphiti/sir_helios_graphiti.db") {
		t.Fatalf("unexpected GraphitiDB path: %q", helios.GraphitiDB)
	}
	if got := resolver.SessionVFSCoord("SIR-HELIOS", "sess-42"); got != "vfs://worldtree/sessions/sir_helios/sess-42" {
		t.Fatalf("unexpected SessionVFSCoord: %q", got)
	}

	// 2. Single-object tissue discovery via notebook_uuid.
	mnemosyne := resolver.Resolve("LADY_MNEMOSYNE")
	if mnemosyne.CloudBrainUUID != "11111111-2222-3333-4444-555555555555" || mnemosyne.FallbackToWorldTree {
		t.Fatalf("unexpected lady_mnemosyne binding: %+v", mnemosyne)
	}

	// 3. Tissue without explicit UUID falls back to WORLD_TREE root.
	kay := resolver.Resolve("sir_kay")
	if kay.CloudBrainUUID != WorldTreeRootUUID || !kay.FallbackToWorldTree {
		t.Fatalf("expected WORLD_TREE fallback for sir_kay, got %+v", kay)
	}

	// 4. Completely unknown knight falls back to WORLD_TREE root.
	unknown := resolver.Resolve("sir_unknown_wanderer")
	if unknown.KnightID != "SIR_UNKNOWN_WANDERER" {
		t.Fatalf("expected KnightID SIR_UNKNOWN_WANDERER, got %q", unknown.KnightID)
	}
	if unknown.Slug != "sir_unknown_wanderer" {
		t.Fatalf("expected slug sir_unknown_wanderer, got %q", unknown.Slug)
	}
	if unknown.CloudBrainUUID != WorldTreeRootUUID {
		t.Fatalf("expected WORLD_TREE root UUID %q, got %q", WorldTreeRootUUID, unknown.CloudBrainUUID)
	}
	if !unknown.FallbackToWorldTree {
		t.Fatalf("expected FallbackToWorldTree=true for unknown knight")
	}
	if unknown.VFSKnightCoord != "vfs://worldtree/knights/sir_unknown_wanderer/" {
		t.Fatalf("unexpected VFSKnightCoord for unknown knight: %q", unknown.VFSKnightCoord)
	}
}

func TestCloudBrainResolverLiveRepoSirHeliosTissue(t *testing.T) {
	root := detectRepoRoot()
	if root == "" {
		t.Skip("repo root not detected")
	}
	resolver := NewCloudBrainResolver(root)
	binding := resolver.Resolve("sir_helios")
	if binding.CloudBrainUUID != "ab8aa359-2b3b-4bc1-b41f-34979cdc184e" {
		t.Fatalf("expected live sir_helios_tissue.json UUID ab8aa359-2b3b-4bc1-b41f-34979cdc184e, got %q", binding.CloudBrainUUID)
	}
	if binding.FallbackToWorldTree {
		t.Fatalf("expected FallbackToWorldTree=false for live sir_helios")
	}
}

func TestAuthenticatedVFSKnightRoute(t *testing.T) {
	repoRoot := setupTestTissueRepo(t)
	resolver := NewCloudBrainResolver(repoRoot)
	cfg := config{
		GatewayToken: "camelot-vfs-bearer",
	}
	mux := http.NewServeMux()
	RegisterAuthenticatedCloudBrainVFSRoutes(mux, resolver, cfg)

	// Missing auth -> 401
	unauthReq := httptest.NewRequest(http.MethodGet, "/v1/vfs/knight/sir_helios", nil)
	unauthRec := httptest.NewRecorder()
	mux.ServeHTTP(unauthRec, unauthReq)
	if unauthRec.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 without token, got %d", unauthRec.Code)
	}

	// Wrong auth -> 401
	wrongReq := httptest.NewRequest(http.MethodGet, "/v1/vfs/knight/sir_helios", nil)
	wrongReq.Header.Set("Authorization", "Bearer invalid-token")
	wrongRec := httptest.NewRecorder()
	mux.ServeHTTP(wrongRec, wrongReq)
	if wrongRec.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 with wrong token, got %d", wrongRec.Code)
	}

	// Wrong HTTP method -> 405
	postReq := httptest.NewRequest(http.MethodPost, "/v1/vfs/knight/sir_helios", nil)
	postReq.Header.Set("Authorization", "Bearer camelot-vfs-bearer")
	postRec := httptest.NewRecorder()
	mux.ServeHTTP(postRec, postReq)
	if postRec.Code != http.StatusMethodNotAllowed {
		t.Fatalf("expected 405 for POST, got %d", postRec.Code)
	}

	// Valid Bearer token -> 200 + KnightCloudBrainBinding JSON
	okReq := httptest.NewRequest(http.MethodGet, "/v1/vfs/knight/sir_helios", nil)
	okReq.Header.Set("Authorization", "Bearer camelot-vfs-bearer")
	okRec := httptest.NewRecorder()
	mux.ServeHTTP(okRec, okReq)
	if okRec.Code != http.StatusOK {
		t.Fatalf("expected 200 with valid token, got %d: %s", okRec.Code, okRec.Body.String())
	}

	var binding KnightCloudBrainBinding
	if err := json.Unmarshal(okRec.Body.Bytes(), &binding); err != nil {
		t.Fatalf("unmarshal binding failed: %v", err)
	}
	if binding.KnightID != "SIR_HELIOS" {
		t.Fatalf("expected KnightID SIR_HELIOS, got %q", binding.KnightID)
	}
	if binding.CloudBrainUUID != "ab8aa359-2b3b-4bc1-b41f-34979cdc184e" {
		t.Fatalf("expected sir_helios CloudBrainUUID, got %q", binding.CloudBrainUUID)
	}
	if binding.VFSKnightCoord != "vfs://worldtree/knights/sir_helios/" {
		t.Fatalf("unexpected VFSKnightCoord: %q", binding.VFSKnightCoord)
	}
	if binding.VFSSessionRoot != "vfs://worldtree/sessions/sir_helios/" {
		t.Fatalf("unexpected VFSSessionRoot: %q", binding.VFSSessionRoot)
	}
	if binding.FallbackToWorldTree {
		t.Fatalf("expected FallbackToWorldTree=false")
	}
}

func TestTeleportFreezeAutoEnrichesCloudBrainAndVFS(t *testing.T) {
	repoRoot := setupTestTissueRepo(t)
	resolver := NewCloudBrainResolver(repoRoot)
	store := NewTeleportStoreWithResolver(resolver)
	cfg := config{
		GatewayToken: "camelot-teleport-bearer",
	}
	mux := http.NewServeMux()
	RegisterAuthenticatedTeleportRoutes(mux, store, cfg)

	headers := map[string]string{
		"Authorization": "Bearer camelot-teleport-bearer",
	}

	// 1. Freeze with KnightID only -> auto-populate CloudBrainUUID and VFSCoordinate.
	freezeRec := postJSON(t, mux, "/v1/teleport/freeze", TeleportSessionManifest{
		SessionID:       "sess-helios-9001",
		KnightID:        "sir_helios",
		Harness:         "camelot-cloudroom-v1",
		Model:           "gemini-3.8-flash",
		SourceNode:      "cybertronia",
		TargetNode:      "VPS Hermes_Prime",
		NativeCursorEOF: 1024,
	}, headers)
	if freezeRec.Code != http.StatusOK {
		t.Fatalf("freeze expected 200, got %d: %s", freezeRec.Code, freezeRec.Body.String())
	}

	var freezeResp struct {
		Status   string                  `json:"status"`
		Manifest TeleportSessionManifest `json:"manifest"`
	}
	if err := json.Unmarshal(freezeRec.Body.Bytes(), &freezeResp); err != nil {
		t.Fatalf("unmarshal freeze response failed: %v", err)
	}
	if freezeResp.Manifest.CloudBrainUUID != "ab8aa359-2b3b-4bc1-b41f-34979cdc184e" {
		t.Fatalf("expected auto-populated sir_helios CloudBrainUUID, got %q", freezeResp.Manifest.CloudBrainUUID)
	}
	if freezeResp.Manifest.VFSCoordinate != "vfs://worldtree/sessions/sir_helios/sess-helios-9001" {
		t.Fatalf("expected auto-populated VFSCoordinate, got %q", freezeResp.Manifest.VFSCoordinate)
	}

	// Verify transfer -> resume preserves the auto-enriched CloudBrainUUID and VFSCoordinate.
	gzipB64, digest, err := CompressHistory([]byte(`{"turn":1,"knight":"SIR_HELIOS"}`))
	if err != nil {
		t.Fatalf("CompressHistory failed: %v", err)
	}
	xferRec := postJSON(t, mux, "/v1/teleport/transfer", TeleportSessionManifest{
		SessionID:         "sess-helios-9001",
		TargetNode:        "VPS Hermes_Prime",
		HistoryGzipBase64: gzipB64,
		SHA256:            digest,
	}, headers)
	if xferRec.Code != http.StatusOK {
		t.Fatalf("transfer expected 200, got %d: %s", xferRec.Code, xferRec.Body.String())
	}

	resumeRec := postJSON(t, mux, "/v1/teleport/resume", TeleportResumeRequest{
		RequestID:  "req-helios-resume-1",
		SessionID:  "sess-helios-9001",
		TargetNode: "VPS Hermes_Prime",
		SHA256:     digest,
	}, headers)
	if resumeRec.Code != http.StatusOK {
		t.Fatalf("resume expected 200, got %d: %s", resumeRec.Code, resumeRec.Body.String())
	}
	var resumeResp TeleportResumeResponse
	if err := json.Unmarshal(resumeRec.Body.Bytes(), &resumeResp); err != nil {
		t.Fatalf("unmarshal resume response failed: %v", err)
	}
	if resumeResp.Manifest.KnightID != "sir_helios" ||
		resumeResp.Manifest.CloudBrainUUID != "ab8aa359-2b3b-4bc1-b41f-34979cdc184e" ||
		resumeResp.Manifest.VFSCoordinate != "vfs://worldtree/sessions/sir_helios/sess-helios-9001" {
		t.Fatalf("expected enriched CloudBrain/VFS fields preserved on resume, got %+v", resumeResp.Manifest)
	}

	// 2. Freeze with unknown knight -> auto-populates WORLD_TREE fallback UUID.
	fallbackRec := postJSON(t, mux, "/v1/teleport/freeze", TeleportSessionManifest{
		SessionID:       "sess-unknown-77",
		KnightID:        "sir_new_knight",
		SourceNode:      "cybertronia",
		TargetNode:      "VPS Hermes_Prime",
		NativeCursorEOF: 64,
	}, headers)
	if fallbackRec.Code != http.StatusOK {
		t.Fatalf("fallback freeze expected 200, got %d: %s", fallbackRec.Code, fallbackRec.Body.String())
	}
	var fallbackResp struct {
		Manifest TeleportSessionManifest `json:"manifest"`
	}
	if err := json.Unmarshal(fallbackRec.Body.Bytes(), &fallbackResp); err != nil {
		t.Fatalf("unmarshal fallback freeze failed: %v", err)
	}
	if fallbackResp.Manifest.CloudBrainUUID != WorldTreeRootUUID {
		t.Fatalf("expected WORLD_TREE fallback UUID %q, got %q", WorldTreeRootUUID, fallbackResp.Manifest.CloudBrainUUID)
	}
	if fallbackResp.Manifest.VFSCoordinate != "vfs://worldtree/sessions/sir_new_knight/sess-unknown-77" {
		t.Fatalf("unexpected fallback VFSCoordinate: %q", fallbackResp.Manifest.VFSCoordinate)
	}

	// 3. Explicit CloudBrainUUID and VFSCoordinate are preserved without overwriting.
	explicitRec := postJSON(t, mux, "/v1/teleport/freeze", TeleportSessionManifest{
		SessionID:       "sess-explicit-88",
		KnightID:        "sir_helios",
		CloudBrainUUID:  "99999999-8888-7777-6666-555555555555",
		VFSCoordinate:   "vfs://worldtree/custom/override/88",
		SourceNode:      "cybertronia",
		TargetNode:      "VPS Hermes_Prime",
		NativeCursorEOF: 32,
	}, headers)
	if explicitRec.Code != http.StatusOK {
		t.Fatalf("explicit freeze expected 200, got %d: %s", explicitRec.Code, explicitRec.Body.String())
	}
	var explicitResp struct {
		Manifest TeleportSessionManifest `json:"manifest"`
	}
	if err := json.Unmarshal(explicitRec.Body.Bytes(), &explicitResp); err != nil {
		t.Fatalf("unmarshal explicit freeze failed: %v", err)
	}
	if explicitResp.Manifest.CloudBrainUUID != "99999999-8888-7777-6666-555555555555" {
		t.Fatalf("expected explicit CloudBrainUUID preserved, got %q", explicitResp.Manifest.CloudBrainUUID)
	}
	if explicitResp.Manifest.VFSCoordinate != "vfs://worldtree/custom/override/88" {
		t.Fatalf("expected explicit VFSCoordinate preserved, got %q", explicitResp.Manifest.VFSCoordinate)
	}
}
