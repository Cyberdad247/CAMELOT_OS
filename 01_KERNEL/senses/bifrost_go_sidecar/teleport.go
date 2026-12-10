// SPDX-License-Identifier: MIT

package main

import (
	"bytes"
	"compress/gzip"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"strings"
	"sync"
	"time"
)

const (
	// maxTeleportRequestBytes caps inbound HTTP request bodies to protect the 4GB node RAM ceiling.
	maxTeleportRequestBytes = 16 * 1024 * 1024 // 16 MiB
	// maxTeleportHistoryBytes caps decompressed session history delta size to prevent gzip bombs.
	maxTeleportHistoryBytes = 32 * 1024 * 1024 // 32 MiB
)

var (
	// ErrSecretDetected is returned when a teleport payload contains forbidden credential metadata keys.
	ErrSecretDetected = errors.New("forbidden secret metadata key detected")
	// ErrIntegrityMismatch is returned when SHA-256 verification fails for a history delta.
	ErrIntegrityMismatch = errors.New("sha256 integrity verification failed")
	// ErrSessionNotFound is returned when a requested teleport session does not exist.
	ErrSessionNotFound = errors.New("teleport session not found")
	// ErrSessionNotStaged is returned when attempting to resume a session that has not been transferred/staged.
	ErrSessionNotStaged = errors.New("teleport session is not staged for resume")
)

var forbiddenSecretSubstrings = []string{
	"secret",
	"token",
	"key",
	"password",
	"oauth",
	"credential",
	"authorization",
}

// TeleportSessionManifest describes a frozen/transferred agent session crossing nodes
// (e.g., cybertronia <-> VPS Hermes_Prime) without ever carrying OAuth/API credentials.
type TeleportSessionManifest struct {
	SessionID         string         `json:"session_id"`
	KnightID          string         `json:"knight_id,omitempty"`
	CloudBrainUUID    string         `json:"cloudbrain_uuid,omitempty"`
	VFSCoordinate     string         `json:"vfs_coordinate,omitempty"`
	Harness           string         `json:"harness"`
	Model             string         `json:"model"`
	Effort            string         `json:"effort"`
	SourceNode        string         `json:"source_node"`
	TargetNode        string         `json:"target_node"`
	NativeCursorEOF   int64          `json:"native_cursor_eof"`
	HistoryGzipBase64 string         `json:"history_gzip_base64"`
	SHA256            string         `json:"sha256"`
	CreatedUTC        string         `json:"created_utc"`
	Metadata          map[string]any `json:"metadata,omitempty"`
}

// TeleportRecord tracks the lifecycle state of a teleported session inside TeleportStore.
type TeleportRecord struct {
	Manifest   TeleportSessionManifest `json:"manifest"`
	Status     string                  `json:"status"` // "frozen", "staged", "resumed"
	UpdatedUTC string                  `json:"updated_utc"`
	ResumedAt  string                  `json:"resumed_at,omitempty"`
}

// TeleportResumeRequest is the JSON payload for POST /v1/teleport/resume.
type TeleportResumeRequest struct {
	RequestID  string `json:"request_id"`
	SessionID  string `json:"session_id"`
	TargetNode string `json:"target_node,omitempty"`
	SHA256     string `json:"sha256,omitempty"`
}

// TeleportResumeResponse is returned by POST /v1/teleport/resume and cached per request_id.
type TeleportResumeResponse struct {
	Status           string                  `json:"status"`
	SessionID        string                  `json:"session_id"`
	RequestID        string                  `json:"request_id,omitempty"`
	NativeCursorEOF  int64                   `json:"native_cursor_eof"`
	SHA256           string                  `json:"sha256"`
	History          string                  `json:"history"`
	Manifest         TeleportSessionManifest `json:"manifest"`
	IdempotentReplay bool                    `json:"idempotent_replay"`
	TraceID          string                  `json:"trace_id,omitempty"`
}

// TeleportStore holds in-memory session manifests and idempotent resume receipts.
type TeleportStore struct {
	mu             sync.RWMutex
	sessions       map[string]*TeleportRecord
	resumeReceipts map[string]TeleportResumeResponse
	resolver       *CloudBrainResolver
}

// NewTeleportStore constructs an empty, concurrency-safe TeleportStore.
func NewTeleportStore() *TeleportStore {
	return &TeleportStore{
		sessions:       make(map[string]*TeleportRecord),
		resumeReceipts: make(map[string]TeleportResumeResponse),
	}
}

// NewTeleportStoreWithResolver constructs a TeleportStore wired to a CloudBrainResolver
// for automatic Knight->CloudBrain and VFS session tether enrichment.
func NewTeleportStoreWithResolver(resolver *CloudBrainResolver) *TeleportStore {
	s := NewTeleportStore()
	s.resolver = resolver
	return s
}

// SetCloudBrainResolver attaches or updates the CloudBrainResolver used during Freeze/Transfer.
func (s *TeleportStore) SetCloudBrainResolver(resolver *CloudBrainResolver) {
	s.mu.Lock()
	s.resolver = resolver
	s.mu.Unlock()
}

// isForbiddenSecretKey returns true if a key name contains any forbidden secret/credential substring.
func isForbiddenSecretKey(key string) bool {
	lower := strings.ToLower(strings.TrimSpace(key))
	for _, sub := range forbiddenSecretSubstrings {
		if strings.Contains(lower, sub) {
			return true
		}
	}
	return false
}

// ValidateNoSecrets recursively inspects a metadata map and returns ErrSecretDetected
// if any key (at any nesting depth) contains secret, token, key, password, oauth, credential, or authorization.
func ValidateNoSecrets(metadata map[string]any) error {
	if len(metadata) == 0 {
		return nil
	}
	return validateValueNoSecrets(metadata, "")
}

func validateValueNoSecrets(val any, prefix string) error {
	switch typed := val.(type) {
	case map[string]any:
		for k, v := range typed {
			path := k
			if prefix != "" {
				path = prefix + "." + k
			}
			if isForbiddenSecretKey(k) {
				return fmt.Errorf("%w: %q", ErrSecretDetected, path)
			}
			if err := validateValueNoSecrets(v, path); err != nil {
				return err
			}
		}
	case []any:
		for i, item := range typed {
			path := fmt.Sprintf("%s[%d]", prefix, i)
			if err := validateValueNoSecrets(item, path); err != nil {
				return err
			}
		}
	}
	return nil
}

// SanitizeMetadata returns a deep copy of metadata with any secret/credential keys stripped.
func SanitizeMetadata(metadata map[string]any) map[string]any {
	if len(metadata) == 0 {
		return nil
	}
	cleaned := make(map[string]any, len(metadata))
	for k, v := range metadata {
		if isForbiddenSecretKey(k) {
			continue
		}
		cleaned[k] = sanitizeValue(v)
	}
	if len(cleaned) == 0 {
		return nil
	}
	return cleaned
}

func sanitizeValue(val any) any {
	switch typed := val.(type) {
	case map[string]any:
		return SanitizeMetadata(typed)
	case []any:
		out := make([]any, 0, len(typed))
		for _, item := range typed {
			out = append(out, sanitizeValue(item))
		}
		return out
	default:
		return val
	}
}

// CompressHistory gzips raw session history bytes deterministically, returns the
// standard base64 encoding of the gzip stream and the lowercase hex SHA-256 digest
// of the uncompressed history bytes.
func CompressHistory(raw []byte) (string, string, error) {
	sum := sha256.Sum256(raw)
	digest := hex.EncodeToString(sum[:])

	var buf bytes.Buffer
	gz, err := gzip.NewWriterLevel(&buf, gzip.DefaultCompression)
	if err != nil {
		return "", "", fmt.Errorf("gzip writer init failed: %w", err)
	}
	gz.ModTime = time.Time{}
	if _, err := gz.Write(raw); err != nil {
		_ = gz.Close()
		return "", "", fmt.Errorf("gzip write failed: %w", err)
	}
	if err := gz.Close(); err != nil {
		return "", "", fmt.Errorf("gzip close failed: %w", err)
	}

	encoded := base64.StdEncoding.EncodeToString(buf.Bytes())
	return encoded, digest, nil
}

// DecompressHistoryVerified decodes base64, gunzips with a bounded reader, and verifies
// the SHA-256 hex digest of the uncompressed payload in constant time.
func DecompressHistoryVerified(gzipBase64 string, expectedSHA256 string) ([]byte, error) {
	expected := strings.ToLower(strings.TrimSpace(expectedSHA256))
	if len(expected) != 64 {
		return nil, fmt.Errorf("%w: expected 64-char hex sha256", ErrIntegrityMismatch)
	}
	if _, err := hex.DecodeString(expected); err != nil {
		return nil, fmt.Errorf("%w: invalid sha256 hex", ErrIntegrityMismatch)
	}

	compressed, err := base64.StdEncoding.DecodeString(strings.TrimSpace(gzipBase64))
	if err != nil {
		return nil, fmt.Errorf("invalid base64 history payload: %w", err)
	}

	gz, err := gzip.NewReader(bytes.NewReader(compressed))
	if err != nil {
		return nil, fmt.Errorf("invalid gzip history payload: %w", err)
	}
	defer gz.Close()

	limited := io.LimitReader(gz, maxTeleportHistoryBytes+1)
	raw, err := io.ReadAll(limited)
	if err != nil {
		return nil, fmt.Errorf("gzip decompression failed: %w", err)
	}
	if len(raw) > maxTeleportHistoryBytes {
		return nil, fmt.Errorf("decompressed history exceeds limit of %d bytes", maxTeleportHistoryBytes)
	}

	sum := sha256.Sum256(raw)
	actual := hex.EncodeToString(sum[:])
	if subtle.ConstantTimeCompare([]byte(actual), []byte(expected)) != 1 {
		return nil, fmt.Errorf("%w: computed %s != expected %s", ErrIntegrityMismatch, actual, expected)
	}
	return raw, nil
}

// Freeze records a frozen session manifest and its native EOF cursor.
func (s *TeleportStore) Freeze(manifest TeleportSessionManifest) (*TeleportRecord, error) {
	manifest.SessionID = strings.TrimSpace(manifest.SessionID)
	manifest.KnightID = strings.TrimSpace(manifest.KnightID)
	manifest.CloudBrainUUID = strings.TrimSpace(manifest.CloudBrainUUID)
	manifest.VFSCoordinate = strings.TrimSpace(manifest.VFSCoordinate)
	manifest.SourceNode = strings.TrimSpace(manifest.SourceNode)
	manifest.TargetNode = strings.TrimSpace(manifest.TargetNode)
	if manifest.SessionID == "" {
		return nil, errors.New("session_id is required")
	}
	if manifest.SourceNode == "" {
		return nil, errors.New("source_node is required")
	}
	if manifest.NativeCursorEOF < 0 {
		return nil, errors.New("native_cursor_eof must be >= 0")
	}
	if err := ValidateNoSecrets(manifest.Metadata); err != nil {
		return nil, err
	}
	if strings.TrimSpace(manifest.CreatedUTC) == "" {
		manifest.CreatedUTC = time.Now().UTC().Format(time.RFC3339)
	}
	manifest.Metadata = SanitizeMetadata(manifest.Metadata)

	s.mu.RLock()
	resolver := s.resolver
	s.mu.RUnlock()
	if manifest.KnightID != "" && resolver != nil {
		binding := resolver.Resolve(manifest.KnightID)
		if manifest.CloudBrainUUID == "" {
			manifest.CloudBrainUUID = binding.CloudBrainUUID
		}
		if manifest.VFSCoordinate == "" {
			manifest.VFSCoordinate = resolver.SessionVFSCoord(manifest.KnightID, manifest.SessionID)
		}
	}

	now := time.Now().UTC().Format(time.RFC3339)
	rec := &TeleportRecord{
		Manifest:   manifest,
		Status:     "frozen",
		UpdatedUTC: now,
	}

	s.mu.Lock()
	s.sessions[manifest.SessionID] = rec
	s.mu.Unlock()

	copied := *rec
	return &copied, nil
}

// Transfer validates SHA-256 integrity and the zero-secret invariant, then stages
// the gzipped history delta for the target node.
func (s *TeleportStore) Transfer(manifest TeleportSessionManifest) (*TeleportRecord, int, error) {
	manifest.SessionID = strings.TrimSpace(manifest.SessionID)
	manifest.KnightID = strings.TrimSpace(manifest.KnightID)
	manifest.CloudBrainUUID = strings.TrimSpace(manifest.CloudBrainUUID)
	manifest.VFSCoordinate = strings.TrimSpace(manifest.VFSCoordinate)
	manifest.SourceNode = strings.TrimSpace(manifest.SourceNode)
	manifest.TargetNode = strings.TrimSpace(manifest.TargetNode)
	if manifest.SessionID == "" {
		return nil, 0, errors.New("session_id is required")
	}
	if manifest.TargetNode == "" {
		return nil, 0, errors.New("target_node is required")
	}
	if strings.TrimSpace(manifest.HistoryGzipBase64) == "" {
		return nil, 0, errors.New("history_gzip_base64 is required")
	}
	if strings.TrimSpace(manifest.SHA256) == "" {
		return nil, 0, errors.New("sha256 is required")
	}
	if err := ValidateNoSecrets(manifest.Metadata); err != nil {
		return nil, 0, err
	}

	raw, err := DecompressHistoryVerified(manifest.HistoryGzipBase64, manifest.SHA256)
	if err != nil {
		return nil, 0, err
	}

	s.mu.Lock()
	defer s.mu.Unlock()

	if existing, ok := s.sessions[manifest.SessionID]; ok {
		if manifest.KnightID == "" {
			manifest.KnightID = existing.Manifest.KnightID
		}
		if manifest.CloudBrainUUID == "" {
			manifest.CloudBrainUUID = existing.Manifest.CloudBrainUUID
		}
		if manifest.VFSCoordinate == "" {
			manifest.VFSCoordinate = existing.Manifest.VFSCoordinate
		}
		if manifest.Harness == "" {
			manifest.Harness = existing.Manifest.Harness
		}
		if manifest.Model == "" {
			manifest.Model = existing.Manifest.Model
		}
		if manifest.Effort == "" {
			manifest.Effort = existing.Manifest.Effort
		}
		if manifest.SourceNode == "" {
			manifest.SourceNode = existing.Manifest.SourceNode
		}
		if manifest.NativeCursorEOF == 0 && existing.Manifest.NativeCursorEOF > 0 {
			manifest.NativeCursorEOF = existing.Manifest.NativeCursorEOF
		}
		if manifest.CreatedUTC == "" {
			manifest.CreatedUTC = existing.Manifest.CreatedUTC
		}
		if len(manifest.Metadata) == 0 && len(existing.Manifest.Metadata) > 0 {
			manifest.Metadata = existing.Manifest.Metadata
		}
	}
	if manifest.KnightID != "" && s.resolver != nil {
		binding := s.resolver.Resolve(manifest.KnightID)
		if manifest.CloudBrainUUID == "" {
			manifest.CloudBrainUUID = binding.CloudBrainUUID
		}
		if manifest.VFSCoordinate == "" {
			manifest.VFSCoordinate = s.resolver.SessionVFSCoord(manifest.KnightID, manifest.SessionID)
		}
	}

	if strings.TrimSpace(manifest.CreatedUTC) == "" {
		manifest.CreatedUTC = time.Now().UTC().Format(time.RFC3339)
	}
	manifest.SHA256 = strings.ToLower(strings.TrimSpace(manifest.SHA256))
	manifest.Metadata = SanitizeMetadata(manifest.Metadata)

	rec := &TeleportRecord{
		Manifest:   manifest,
		Status:     "staged",
		UpdatedUTC: time.Now().UTC().Format(time.RFC3339),
	}
	s.sessions[manifest.SessionID] = rec

	copied := *rec
	return &copied, len(raw), nil
}

// Resume verifies the staged digest, decompresses the history delta, and marks the
// session resumed at its native EOF cursor. Duplicate request_id calls are idempotent.
func (s *TeleportStore) Resume(req TeleportResumeRequest, traceID string) (*TeleportResumeResponse, error) {
	req.RequestID = strings.TrimSpace(req.RequestID)
	req.SessionID = strings.TrimSpace(req.SessionID)
	req.TargetNode = strings.TrimSpace(req.TargetNode)
	req.SHA256 = strings.ToLower(strings.TrimSpace(req.SHA256))

	s.mu.Lock()
	defer s.mu.Unlock()

	if req.RequestID != "" {
		if cached, ok := s.resumeReceipts[req.RequestID]; ok {
			cached.IdempotentReplay = true
			if traceID != "" {
				cached.TraceID = traceID
			}
			return &cached, nil
		}
	}

	if req.SessionID == "" {
		return nil, errors.New("session_id is required")
	}

	rec, ok := s.sessions[req.SessionID]
	if !ok {
		return nil, fmt.Errorf("%w: %s", ErrSessionNotFound, req.SessionID)
	}
	if rec.Status != "staged" && rec.Status != "resumed" {
		return nil, fmt.Errorf("%w: current status is %q", ErrSessionNotStaged, rec.Status)
	}
	if req.TargetNode != "" && rec.Manifest.TargetNode != "" && !strings.EqualFold(req.TargetNode, rec.Manifest.TargetNode) {
		return nil, fmt.Errorf("target_node mismatch: expected %q, got %q", rec.Manifest.TargetNode, req.TargetNode)
	}

	expectedDigest := rec.Manifest.SHA256
	if req.SHA256 != "" {
		if subtle.ConstantTimeCompare([]byte(req.SHA256), []byte(strings.ToLower(expectedDigest))) != 1 {
			return nil, fmt.Errorf("%w: request sha256 does not match staged manifest", ErrIntegrityMismatch)
		}
		expectedDigest = req.SHA256
	}

	raw, err := DecompressHistoryVerified(rec.Manifest.HistoryGzipBase64, expectedDigest)
	if err != nil {
		return nil, err
	}

	now := time.Now().UTC().Format(time.RFC3339)
	rec.Status = "resumed"
	rec.UpdatedUTC = now
	if rec.ResumedAt == "" {
		rec.ResumedAt = now
	}

	resp := TeleportResumeResponse{
		Status:           "resumed",
		SessionID:        rec.Manifest.SessionID,
		RequestID:        req.RequestID,
		NativeCursorEOF:  rec.Manifest.NativeCursorEOF,
		SHA256:           rec.Manifest.SHA256,
		History:          string(raw),
		Manifest:         rec.Manifest,
		IdempotentReplay: false,
		TraceID:          traceID,
	}

	if req.RequestID != "" {
		s.resumeReceipts[req.RequestID] = resp
	}
	return &resp, nil
}

// decodeAndCheckNoSecretKeys reads a bounded JSON body, verifies no top-level or nested key
// violates the zero-secret invariant, and unmarshals into dst.
func decodeAndCheckNoSecretKeys(r *http.Request, dst any) error {
	body, err := io.ReadAll(io.LimitReader(r.Body, maxTeleportRequestBytes+1))
	if err != nil {
		return fmt.Errorf("failed to read request body: %w", err)
	}
	if len(body) > maxTeleportRequestBytes {
		return fmt.Errorf("request body exceeds %d bytes", maxTeleportRequestBytes)
	}
	if len(bytes.TrimSpace(body)) == 0 {
		return errors.New("empty request body")
	}

	var rawMap map[string]any
	if err := json.Unmarshal(body, &rawMap); err != nil {
		return fmt.Errorf("invalid json payload: %w", err)
	}
	if err := ValidateNoSecrets(rawMap); err != nil {
		return err
	}
	if err := json.Unmarshal(body, dst); err != nil {
		return fmt.Errorf("invalid manifest payload: %w", err)
	}
	return nil
}

func requireSidecarAuth(cfg config, next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		token := extractTokenFromHeaders(r.Header)
		if token == "" && cfg.AllowEnvTokenFallback {
			token = cfg.GatewayToken
		}
		if token == "" {
			writeJSON(w, http.StatusUnauthorized, map[string]any{
				"error": "missing auth token",
			})
			return
		}
		if cfg.GatewayToken != "" && subtle.ConstantTimeCompare([]byte(token), []byte(cfg.GatewayToken)) != 1 {
			writeJSON(w, http.StatusUnauthorized, map[string]any{
				"error": "invalid auth token",
			})
			return
		}
		next(w, r)
	}
}

// RegisterTeleportRoutes wires the three Session Teleportation endpoints onto mux.
func RegisterTeleportRoutes(mux *http.ServeMux, store *TeleportStore) {
	registerTeleportRoutesWithMiddleware(mux, store, nil)
}

// RegisterAuthenticatedTeleportRoutes wires the Session Teleportation endpoints behind
// the sidecar's bearer/token authentication middleware.
func RegisterAuthenticatedTeleportRoutes(mux *http.ServeMux, store *TeleportStore, cfg config) {
	registerTeleportRoutesWithMiddleware(mux, store, func(next http.HandlerFunc) http.HandlerFunc {
		return requireSidecarAuth(cfg, next)
	})
}

func registerTeleportRoutesWithMiddleware(
	mux *http.ServeMux,
	store *TeleportStore,
	wrap func(http.HandlerFunc) http.HandlerFunc,
) {
	if store == nil {
		store = NewTeleportStore()
	}
	apply := func(h http.HandlerFunc) http.HandlerFunc {
		if wrap != nil {
			return wrap(h)
		}
		return h
	}

	mux.HandleFunc("/v1/teleport/freeze", apply(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost {
			writeJSON(w, http.StatusMethodNotAllowed, map[string]string{"error": "method not allowed"})
			return
		}
		traceID := ensureTraceID(r.Header.Get("x-trace-id"))
		w.Header().Set("x-trace-id", traceID)

		var manifest TeleportSessionManifest
		if err := decodeAndCheckNoSecretKeys(r, &manifest); err != nil {
			status := http.StatusBadRequest
			if errors.Is(err, ErrSecretDetected) {
				status = http.StatusBadRequest
			}
			writeJSON(w, status, map[string]any{
				"error":    err.Error(),
				"trace_id": traceID,
			})
			return
		}

		rec, err := store.Freeze(manifest)
		if err != nil {
			writeJSON(w, http.StatusBadRequest, map[string]any{
				"error":    err.Error(),
				"trace_id": traceID,
			})
			return
		}

		writeJSON(w, http.StatusOK, map[string]any{
			"status":            rec.Status,
			"session_id":        rec.Manifest.SessionID,
			"native_cursor_eof": rec.Manifest.NativeCursorEOF,
			"manifest":          rec.Manifest,
			"updated_utc":       rec.UpdatedUTC,
			"trace_id":          traceID,
		})
	}))

	mux.HandleFunc("/v1/teleport/transfer", apply(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost {
			writeJSON(w, http.StatusMethodNotAllowed, map[string]string{"error": "method not allowed"})
			return
		}
		traceID := ensureTraceID(r.Header.Get("x-trace-id"))
		w.Header().Set("x-trace-id", traceID)

		var manifest TeleportSessionManifest
		if err := decodeAndCheckNoSecretKeys(r, &manifest); err != nil {
			writeJSON(w, http.StatusBadRequest, map[string]any{
				"error":    err.Error(),
				"trace_id": traceID,
			})
			return
		}

		rec, uncompressedBytes, err := store.Transfer(manifest)
		if err != nil {
			status := http.StatusBadRequest
			if errors.Is(err, ErrIntegrityMismatch) {
				status = http.StatusUnprocessableEntity
			}
			writeJSON(w, status, map[string]any{
				"error":    err.Error(),
				"trace_id": traceID,
			})
			return
		}

		writeJSON(w, http.StatusOK, map[string]any{
			"status":             rec.Status,
			"session_id":         rec.Manifest.SessionID,
			"source_node":        rec.Manifest.SourceNode,
			"target_node":        rec.Manifest.TargetNode,
			"sha256":             rec.Manifest.SHA256,
			"bytes_compressed":   len(rec.Manifest.HistoryGzipBase64),
			"bytes_uncompressed": uncompressedBytes,
			"manifest":           rec.Manifest,
			"updated_utc":        rec.UpdatedUTC,
			"trace_id":           traceID,
		})
	}))

	mux.HandleFunc("/v1/teleport/resume", apply(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost {
			writeJSON(w, http.StatusMethodNotAllowed, map[string]string{"error": "method not allowed"})
			return
		}
		traceID := ensureTraceID(r.Header.Get("x-trace-id"))
		w.Header().Set("x-trace-id", traceID)

		var req TeleportResumeRequest
		if err := decodeAndCheckNoSecretKeys(r, &req); err != nil {
			writeJSON(w, http.StatusBadRequest, map[string]any{
				"error":    err.Error(),
				"trace_id": traceID,
			})
			return
		}

		resp, err := store.Resume(req, traceID)
		if err != nil {
			status := http.StatusBadRequest
			switch {
			case errors.Is(err, ErrSessionNotFound):
				status = http.StatusNotFound
			case errors.Is(err, ErrSessionNotStaged):
				status = http.StatusConflict
			case errors.Is(err, ErrIntegrityMismatch):
				status = http.StatusUnprocessableEntity
			}
			writeJSON(w, status, map[string]any{
				"error":    err.Error(),
				"trace_id": traceID,
			})
			return
		}

		writeJSON(w, http.StatusOK, resp)
	}))
}
