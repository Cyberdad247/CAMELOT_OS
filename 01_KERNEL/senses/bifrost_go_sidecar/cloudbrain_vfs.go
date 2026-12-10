// SPDX-License-Identifier: MIT

package main

import (
	"encoding/json"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"sync"
)

const (
	// WorldTreeRootUUID is the canonical fallback NotebookLM CloudBrain UUID when a knight
	// does not declare an explicit CloudBrain/Notebook UUID in its local tissue file.
	WorldTreeRootUUID = "a0a4bfb9-e847-4c38-be39-7aee398f0795"
	// SkillsCloudBrainUUID is the live "Skills" CloudBrain notebook UUID inherited by all Knights.
	SkillsCloudBrainUUID = "052fee28-9137-4c65-884c-9cab6a55e4be"
	// ChimeraCloudBrainUUID is the live Ancestral Chimera Swarm CloudBrain notebook UUID.
	ChimeraCloudBrainUUID = "17e08fe2-5db4-4d93-b34c-f4f6c61f1fce"
)

// KnightCloudBrainBinding describes a knight's resolved CloudBrain UUID, Graphiti partition,
// and position-addressed VFS coordinates on the Camelot WorldTree.
type KnightCloudBrainBinding struct {
	KnightID             string `json:"knight_id"`
	Slug                 string `json:"slug"`
	CloudBrainUUID       string `json:"cloudbrain_uuid"`
	SkillsCloudBrainUUID string `json:"skills_cloudbrain_uuid"`
	WorldTreeRootUUID    string `json:"worldtree_root_uuid"`
	GraphitiDB           string `json:"graphiti_db"`
	VFSKnightCoord       string `json:"vfs_knight_coord"`
	VFSSessionRoot       string `json:"vfs_session_root"`
	FallbackToWorldTree  bool   `json:"fallback_to_worldtree"`
}

// CloudBrainResolver indexes local Open-Notebook knight tissue files (*_tissue.json)
// using pure filesystem JSON scans (zero LLM tokens) and resolves knight-to-CloudBrain
// bindings with automatic WorldTree fallback.
type CloudBrainResolver struct {
	mu       sync.RWMutex
	repoRoot string
	bindings map[string]KnightCloudBrainBinding // keyed by normalized knight slug
}

// NewCloudBrainResolver scans <repoRoot>/03_VAULT/runtime_state/open_notebook/*_tissue.json
// at startup and builds an in-memory knight-to-CloudBrain lookup table.
func NewCloudBrainResolver(repoRoot string) *CloudBrainResolver {
	root := strings.TrimSpace(repoRoot)
	if root == "" {
		root = detectRepoRoot()
	}
	r := &CloudBrainResolver{
		repoRoot: root,
		bindings: make(map[string]KnightCloudBrainBinding),
	}
	if root != "" {
		tissueDir := filepath.Join(root, "03_VAULT", "runtime_state", "open_notebook")
		r.loadTissueDir(tissueDir)
	}
	return r
}

func normalizeKnightSlug(raw string) string {
	s := strings.ToLower(strings.TrimSpace(raw))
	if s == "" {
		return "worldtree"
	}
	var b strings.Builder
	b.Grow(len(s))
	lastUnderscore := false
	for _, ch := range s {
		if (ch >= 'a' && ch <= 'z') || (ch >= '0' && ch <= '9') {
			b.WriteRune(ch)
			lastUnderscore = false
		} else if ch == '_' || ch == '-' || ch == ' ' {
			if !lastUnderscore && b.Len() > 0 {
				b.WriteByte('_')
				lastUnderscore = true
			}
		}
	}
	out := strings.Trim(b.String(), "_")
	if out == "" {
		return "worldtree"
	}
	return out
}

func (r *CloudBrainResolver) graphitiDBPath(slug string) string {
	filename := slug + "_graphiti.db"
	if r.repoRoot != "" {
		return filepath.Join(r.repoRoot, "03_VAULT", "memory", "graphiti", filename)
	}
	return filepath.ToSlash(filepath.Join("03_VAULT", "memory", "graphiti", filename))
}

func (r *CloudBrainResolver) buildBinding(knightID, slug, uuid string) KnightCloudBrainBinding {
	cleanSlug := normalizeKnightSlug(slug)
	cleanKnightID := strings.TrimSpace(knightID)
	if cleanKnightID == "" {
		cleanKnightID = strings.ToUpper(cleanSlug)
	}
	cleanUUID := strings.TrimSpace(uuid)
	fallback := false
	if cleanUUID == "" {
		cleanUUID = WorldTreeRootUUID
		fallback = true
	}
	return KnightCloudBrainBinding{
		KnightID:             cleanKnightID,
		Slug:                 cleanSlug,
		CloudBrainUUID:       cleanUUID,
		SkillsCloudBrainUUID: SkillsCloudBrainUUID,
		WorldTreeRootUUID:    WorldTreeRootUUID,
		GraphitiDB:           r.graphitiDBPath(cleanSlug),
		VFSKnightCoord:       "vfs://worldtree/knights/" + cleanSlug + "/",
		VFSSessionRoot:       "vfs://worldtree/sessions/" + cleanSlug + "/",
		FallbackToWorldTree:  fallback,
	}
}

func isUUIDLike(s string) bool {
	if len(s) != 36 {
		return false
	}
	for i := 0; i < 36; i++ {
		c := s[i]
		if i == 8 || i == 13 || i == 18 || i == 23 {
			if c != '-' {
				return false
			}
			continue
		}
		if !((c >= '0' && c <= '9') || (c >= 'a' && c <= 'f') || (c >= 'A' && c <= 'F')) {
			return false
		}
	}
	return true
}

func (r *CloudBrainResolver) loadTissueDir(dir string) {
	entries, err := os.ReadDir(dir)
	if err != nil {
		return
	}
	for _, entry := range entries {
		if entry.IsDir() {
			continue
		}
		name := entry.Name()
		if !strings.HasSuffix(strings.ToLower(name), "_tissue.json") {
			continue
		}
		rawStem := strings.TrimSuffix(name, name[len(name)-len("_tissue.json"):])
		fileSlug := normalizeKnightSlug(rawStem)
		data, err := os.ReadFile(filepath.Join(dir, name))
		if err != nil {
			continue
		}
		knightID, uuid := extractTissueIdentity(data)
		if uuid == "" && isUUIDLike(rawStem) {
			uuid = strings.ToLower(rawStem)
		}
		binding := r.buildBinding(knightID, fileSlug, uuid)

		r.mu.Lock()
		r.bindings[fileSlug] = binding
		if knightID != "" {
			idSlug := normalizeKnightSlug(knightID)
			if idSlug != "" && idSlug != fileSlug {
				if _, exists := r.bindings[idSlug]; !exists {
					r.bindings[idSlug] = binding
				}
			}
		}
		r.mu.Unlock()
	}
}

// extractTissueIdentity parses a tissue JSON document (either a single JSON object
// or an array of JSON objects) and extracts the knight_id and any cloudbrain_uuid,
// notebook_uuid, or uuid field.
func extractTissueIdentity(data []byte) (string, string) {
	var parsed any
	if err := json.Unmarshal(data, &parsed); err != nil {
		return "", ""
	}
	switch v := parsed.(type) {
	case map[string]any:
		return extractFromTissueObject(v)
	case []any:
		var foundKnightID, foundUUID string
		for _, item := range v {
			obj, ok := item.(map[string]any)
			if !ok {
				continue
			}
			kID, u := extractFromTissueObject(obj)
			if kID != "" && foundKnightID == "" {
				foundKnightID = kID
			}
			if u != "" {
				foundUUID = u
			}
		}
		return foundKnightID, foundUUID
	default:
		return "", ""
	}
}

func extractFromTissueObject(obj map[string]any) (string, string) {
	var knightID string
	if raw, ok := obj["knight_id"].(string); ok {
		knightID = strings.TrimSpace(raw)
	}
	for _, key := range []string{"cloudbrain_uuid", "notebook_uuid", "uuid"} {
		if raw, ok := obj[key].(string); ok {
			trimmed := strings.TrimSpace(raw)
			if trimmed != "" {
				return knightID, trimmed
			}
		}
	}
	return knightID, ""
}

// Resolve returns the KnightCloudBrainBinding for knightID, falling back to the
// canonical WorldTree root UUID if the knight is unknown or lacks an explicit UUID.
func (r *CloudBrainResolver) Resolve(knightID string) KnightCloudBrainBinding {
	slug := normalizeKnightSlug(knightID)
	if r != nil {
		r.mu.RLock()
		binding, ok := r.bindings[slug]
		r.mu.RUnlock()
		if ok {
			return binding
		}
	}
	if r == nil {
		return (&CloudBrainResolver{}).buildBinding(strings.ToUpper(slug), slug, "")
	}
	return r.buildBinding(strings.ToUpper(slug), slug, "")
}

// SessionVFSCoord builds the position-addressed VFS coordinate for a knight's session.
func (r *CloudBrainResolver) SessionVFSCoord(knightID, sessionID string) string {
	binding := r.Resolve(knightID)
	cleanSession := strings.Trim(strings.TrimSpace(sessionID), "/")
	if cleanSession == "" {
		return binding.VFSSessionRoot
	}
	return binding.VFSSessionRoot + cleanSession
}

// RegisterCloudBrainVFSRoutes wires GET /v1/vfs/knight/{knight_id} without auth middleware.
func RegisterCloudBrainVFSRoutes(mux *http.ServeMux, resolver *CloudBrainResolver) {
	registerCloudBrainVFSRoutesWithMiddleware(mux, resolver, nil)
}

// RegisterAuthenticatedCloudBrainVFSRoutes wires GET /v1/vfs/knight/{knight_id} behind
// the sidecar's bearer/token authentication middleware.
func RegisterAuthenticatedCloudBrainVFSRoutes(mux *http.ServeMux, resolver *CloudBrainResolver, cfg config) {
	registerCloudBrainVFSRoutesWithMiddleware(mux, resolver, func(next http.HandlerFunc) http.HandlerFunc {
		return requireSidecarAuth(cfg, next)
	})
}

func registerCloudBrainVFSRoutesWithMiddleware(
	mux *http.ServeMux,
	resolver *CloudBrainResolver,
	wrap func(http.HandlerFunc) http.HandlerFunc,
) {
	if resolver == nil {
		resolver = NewCloudBrainResolver("")
	}
	apply := func(h http.HandlerFunc) http.HandlerFunc {
		if wrap != nil {
			return wrap(h)
		}
		return h
	}

	mux.HandleFunc("/v1/vfs/knight/", apply(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet {
			writeJSON(w, http.StatusMethodNotAllowed, map[string]string{"error": "method not allowed"})
			return
		}
		traceID := ensureTraceID(r.Header.Get("x-trace-id"))
		w.Header().Set("x-trace-id", traceID)

		rawKnightID := strings.Trim(strings.TrimPrefix(r.URL.Path, "/v1/vfs/knight/"), "/")
		if rawKnightID == "" || strings.Contains(rawKnightID, "/") {
			writeJSON(w, http.StatusBadRequest, map[string]any{
				"error":    "knight_id path parameter is required",
				"trace_id": traceID,
			})
			return
		}

		binding := resolver.Resolve(rawKnightID)
		writeJSON(w, http.StatusOK, binding)
	}))
}
