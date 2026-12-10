// SPDX-License-Identifier: MIT
package main

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"net/http"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"sync"
	"time"
)

const defaultSirMuseEndpoint = "100.80.15.18:8400"

// SirMuseHandshakeRequest is sent by any Camelot-OS Knight to establish a
// verified SKILLS + WorldTree + Sir Muse veil handshake over Bifrost :8011.
type SirMuseHandshakeRequest struct {
	KnightID     string   `json:"knight_id"`
	SparkSHA256  string   `json:"spark_sha256,omitempty"`
	Capabilities []string `json:"capabilities,omitempty"`
}

// SirMuseHandshakeReceipt records a live, zero-secret Knight <-> SIR_MUSE binding.
type SirMuseHandshakeReceipt struct {
	HandshakeID          string   `json:"handshake_id"`
	KnightID             string   `json:"knight_id"`
	Slug                 string   `json:"slug"`
	MuseEndpoint         string   `json:"muse_endpoint"`
	CloudBrainUUID       string   `json:"cloudbrain_uuid"`
	SkillsCloudBrainUUID string   `json:"skills_cloudbrain_uuid"`
	WorldTreeRootUUID    string   `json:"worldtree_root_uuid"`
	ChimeraCloudBrain    string   `json:"chimera_cloudbrain_uuid"`
	VFSKnightCoord       string   `json:"vfs_knight_coord"`
	SparkVerified        bool     `json:"spark_verified"`
	Capabilities         []string `json:"capabilities"`
	Status               string   `json:"status"`
	HandshakedUTC        string   `json:"handshaked_utc"`
}

type sparkManifestFile struct {
	Sparks map[string]struct {
		SHA256 string `json:"sha256"`
	} `json:"sparks"`
}

// SirMuseHandshakeStore tracks verified Knight <-> SIR_MUSE handshakes in memory
// with optional SPARK.md SHA-256 verification against spark_immutability_manifest.json.
type SirMuseHandshakeStore struct {
	mu           sync.RWMutex
	resolver     *CloudBrainResolver
	repoRoot     string
	museEndpoint string
	sparkHashes  map[string]string
	receipts     map[string]SirMuseHandshakeReceipt
}

func NewSirMuseHandshakeStore(resolver *CloudBrainResolver, repoRoot string) *SirMuseHandshakeStore {
	ep := strings.TrimSpace(os.Getenv("MUSE_NODE_ENDPOINT"))
	if ep == "" {
		ep = defaultSirMuseEndpoint
	}
	s := &SirMuseHandshakeStore{
		resolver:     resolver,
		repoRoot:     repoRoot,
		museEndpoint: ep,
		sparkHashes:  make(map[string]string),
		receipts:     make(map[string]SirMuseHandshakeReceipt),
	}
	s.loadSparkManifest()
	return s
}

func (s *SirMuseHandshakeStore) loadSparkManifest() {
	if s.repoRoot == "" {
		return
	}
	p := filepath.Join(s.repoRoot, "03_VAULT", "runtime_state", "spark_immutability_manifest.json")
	raw, err := os.ReadFile(p)
	if err != nil {
		return
	}
	var m sparkManifestFile
	if err := json.Unmarshal(raw, &m); err != nil {
		return
	}
	for slug, entry := range m.Sparks {
		if entry.SHA256 != "" {
			s.sparkHashes[normalizeKnightSlug(slug)] = strings.ToLower(strings.TrimSpace(entry.SHA256))
		}
	}
}

func (s *SirMuseHandshakeStore) PerformHandshake(req SirMuseHandshakeRequest) (SirMuseHandshakeReceipt, bool) {
	if strings.TrimSpace(req.KnightID) == "" {
		return SirMuseHandshakeReceipt{}, false
	}
	var binding KnightCloudBrainBinding
	if s.resolver != nil {
		binding = s.resolver.Resolve(req.KnightID)
	} else {
		slug := normalizeKnightSlug(req.KnightID)
		binding = KnightCloudBrainBinding{
			KnightID:             strings.ToUpper(slug),
			Slug:                 slug,
			CloudBrainUUID:       WorldTreeRootUUID,
			SkillsCloudBrainUUID: SkillsCloudBrainUUID,
			WorldTreeRootUUID:    WorldTreeRootUUID,
			VFSKnightCoord:       "vfs://worldtree/knights/" + slug + "/",
		}
	}

	s.mu.RLock()
	expectedSpark := s.sparkHashes[binding.Slug]
	s.mu.RUnlock()

	providedSpark := strings.ToLower(strings.TrimSpace(req.SparkSHA256))
	sparkVerified := expectedSpark != "" && providedSpark != "" && providedSpark == expectedSpark

	caps := req.Capabilities
	if len(caps) == 0 {
		caps = []string{"skills_6phase_bind", "worldtree_sync", "sir_muse_mirror", "autonomous_growth"}
	}

	sum := sha256.Sum256([]byte(binding.Slug + "|" + binding.CloudBrainUUID + "|" + SkillsCloudBrainUUID + "|" + s.museEndpoint))
	hid := "MUSE-" + strings.ToUpper(hex.EncodeToString(sum[:6]))

	status := "HANDSHAKE_ACTIVE"
	if sparkVerified {
		status = "HANDSHAKE_SPARK_VERIFIED"
	}

	receipt := SirMuseHandshakeReceipt{
		HandshakeID:          hid,
		KnightID:             binding.KnightID,
		Slug:                 binding.Slug,
		MuseEndpoint:         s.museEndpoint,
		CloudBrainUUID:       binding.CloudBrainUUID,
		SkillsCloudBrainUUID: SkillsCloudBrainUUID,
		WorldTreeRootUUID:    WorldTreeRootUUID,
		ChimeraCloudBrain:    ChimeraCloudBrainUUID,
		VFSKnightCoord:       binding.VFSKnightCoord,
		SparkVerified:        sparkVerified,
		Capabilities:         caps,
		Status:               status,
		HandshakedUTC:        time.Now().UTC().Format(time.RFC3339),
	}

	s.mu.Lock()
	s.receipts[binding.Slug] = receipt
	s.mu.Unlock()
	return receipt, true
}

func (s *SirMuseHandshakeStore) ListHandshakes() []SirMuseHandshakeReceipt {
	s.mu.RLock()
	defer s.mu.RUnlock()
	out := make([]SirMuseHandshakeReceipt, 0, len(s.receipts))
	for _, r := range s.receipts {
		out = append(out, r)
	}
	sort.Slice(out, func(i, j int) bool { return out[i].Slug < out[j].Slug })
	return out
}

func RegisterAuthenticatedSirMuseRoutes(mux *http.ServeMux, store *SirMuseHandshakeStore, cfg config) {
	mux.HandleFunc("/v1/muse/handshake", requireSidecarAuth(cfg, func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost {
			writeJSON(w, http.StatusMethodNotAllowed, map[string]string{"error": "method not allowed"})
			return
		}
		var req SirMuseHandshakeRequest
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid json payload"})
			return
		}
		receipt, ok := store.PerformHandshake(req)
		if !ok {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "knight_id is required"})
			return
		}
		writeJSON(w, http.StatusOK, receipt)
	}))

	mux.HandleFunc("/v1/muse/handshakes", requireSidecarAuth(cfg, func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet {
			writeJSON(w, http.StatusMethodNotAllowed, map[string]string{"error": "method not allowed"})
			return
		}
		list := store.ListHandshakes()
		writeJSON(w, http.StatusOK, map[string]any{
			"muse_endpoint":          store.museEndpoint,
			"skills_cloudbrain_uuid": SkillsCloudBrainUUID,
			"worldtree_root_uuid":    WorldTreeRootUUID,
			"active_count":           len(list),
			"handshakes":             list,
		})
	}))
}
