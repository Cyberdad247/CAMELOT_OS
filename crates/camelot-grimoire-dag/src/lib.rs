//! Camelot-OS Grimoire-OS + Titan-OS Polymorphic Prompt & Bootstrap DAG.
//!
//! Pure Rust standard library implementation providing:
//! 1. MoR (Mixture-of-Recursions) Adaptive Recursion Depth Router
//! 2. Active-Token Symbolect Folding with deterministic FNV-1a 64-bit Step-1 KV Prefix Cache Hash
//! 3. Polymorphic Prompt & Bootstrap DAG Compiler (Knight, Harness, and RAM-tier aware)
//! 4. Anya-Last Egress Verification & Reduction Gate with Titan-OS Cryptographic Seal

use std::collections::HashSet;
use std::fmt;

/// Immutable Titan-OS cryptographic verification seal attached by Anya-Last egress.
pub const TITAN_SEAL: &str = "[Ω-TITAN-Σ:λ24-χ:UQLE-WEB4-LEECH-0xVIZION_INFINITY_SEALED]";

/// Static Titan-OS + Grimoire-OS constitutional prefix pinned into Step-1 KV cache.
pub const STATIC_CONSTITUTIONAL_PREFIX: &str =
    "TITAN_OS::V10001::ANYA_FIRST_LAST::SYMBOLECT_QFT::RAM_LAW_4GB_8GB::NATIVE_PENTAD";

/// Default maximum allowed egress payload size in bytes (64 KiB) before bloat rejection.
pub const MAX_EGRESS_BYTES: usize = 65_536;

/// Secret leakage markers intercepted by Anya-Last egress and routed to SIR_GHOST air-gap.
pub const SECRET_LEAKAGE_MARKERS: &[&str] = &["sk-", "ghp_", "CAMELOT_GATEWAY_TOKEN="];

/// Conversational filler and low-entropy stopwords stripped during Active-Token Symbolect Folding.
const STOPWORDS: &[&str] = &[
    "a", "an", "the", "and", "or", "but", "if", "then", "else", "for", "of", "in", "on", "at",
    "to", "from", "by", "with", "about", "as", "into", "like", "through", "after", "over",
    "between", "out", "against", "during", "without", "before", "under", "around", "among",
    "is", "am", "are", "was", "were", "be", "been", "being", "have", "has", "had", "do", "does",
    "did", "will", "would", "shall", "should", "can", "could", "may", "might", "must",
    "i", "me", "my", "we", "our", "you", "your", "he", "she", "it", "its", "they", "them",
    "their", "this", "that", "these", "those", "here", "there",
    "please", "hello", "hi", "hey", "thanks", "thank", "just", "actually", "basically",
    "really", "very", "quite", "pretty", "kind", "sort", "maybe", "perhaps", "literally",
    "honestly", "simply", "um", "uh", "well", "so", "ok", "okay", "sure", "great", "awesome",
    "help", "want", "need", "like", "know", "think", "tell", "give", "make", "get", "go",
];

/// High-risk, architectural, security, and multi-agent triggers that escalate to Depth3Deep.
const DEEP_SIGNALS: &[&str] = &[
    "architecture",
    "architectural",
    "security",
    "audit",
    "vulnerability",
    "threat",
    "multi-agent",
    "multiagent",
    "swarm",
    "colmad",
    "crucible",
    "cloudbrain",
    "worldtree",
    "z3",
    "theorem",
    "cryptography",
    "zero-trust",
    "zerotrust",
    "distributed",
    "consensus",
    "sovereign",
    "migration",
    "high-risk",
    "pentest",
    "exploit",
    "sandbox",
    "isolation",
    "kernel",
    "governance",
    "//helios_macro",
    "//swarm",
    "//audit",
    "//security",
    "//think",
    "merlin_omega",
];

/// Trivial/status/single-rune triggers eligible for Depth1Fast direct native dispatch.
const FAST_SIGNALS: &[&str] = &[
    "status",
    "health",
    "ping",
    "version",
    "uptime",
    "heartbeat",
    "whoami",
    "list",
    "//status",
    "//boot",
    "//ping",
    "//list",
    "//health",
];

// ---------------------------------------------------------------------------
// 1. MoR Adaptive Recursion Depth Router
// ---------------------------------------------------------------------------

/// Mixture-of-Recursions (MoR) adaptive depth tier.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum RecursionDepth {
    /// Trivial/status/single-rune: direct native dispatch, skips enrichment/COLMAD.
    Depth1Fast,
    /// Standard build/code/edit: Symbolect active-token folding + targeted context burst.
    Depth2Standard,
    /// Architectural/high-risk/security/multi-agent: full Merlin Ω GoT/ToT + COLMAD crucible + CloudBrain WorldTree query.
    Depth3Deep,
}

impl RecursionDepth {
    pub fn as_str(&self) -> &'static str {
        match self {
            RecursionDepth::Depth1Fast => "Depth1Fast",
            RecursionDepth::Depth2Standard => "Depth2Standard",
            RecursionDepth::Depth3Deep => "Depth3Deep",
        }
    }

    pub fn level(&self) -> u8 {
        match self {
            RecursionDepth::Depth1Fast => 1,
            RecursionDepth::Depth2Standard => 2,
            RecursionDepth::Depth3Deep => 3,
        }
    }
}

impl fmt::Display for RecursionDepth {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(self.as_str())
    }
}

/// Complete MoR routing decision for an ingress prompt.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct RoutingDecision {
    pub depth: RecursionDepth,
    pub skip_enrichment: bool,
    pub enable_symbolect_fold: bool,
    pub enable_colmad_crucible: bool,
    pub enable_merlin_got_tot: bool,
    pub enable_cloudbrain_worldtree: bool,
    pub rationale: String,
}

/// Route an ingress prompt to the optimal MoR recursion depth.
pub fn route_recursion_depth(prompt: &str) -> RoutingDecision {
    let trimmed = prompt.trim();
    let lower = trimmed.to_ascii_lowercase();
    let words: Vec<&str> = lower.split_whitespace().collect();

    // 1. Check Depth3Deep signals first (safety & architectural rigor always win).
    let deep_hit = DEEP_SIGNALS.iter().find(|&&sig| {
        if sig.starts_with("//") || sig.contains('-') || sig.contains('_') {
            lower.contains(sig)
        } else {
            words.iter().any(|w| clean_token(w) == sig)
        }
    });

    if let Some(&signal) = deep_hit {
        return RoutingDecision {
            depth: RecursionDepth::Depth3Deep,
            skip_enrichment: false,
            enable_symbolect_fold: true,
            enable_colmad_crucible: true,
            enable_merlin_got_tot: true,
            enable_cloudbrain_worldtree: true,
            rationale: format!(
                "Escalated to Depth3Deep on high-risk/architectural signal '{}' (Merlin Ω GoT/ToT + COLMAD + CloudBrain)",
                signal
            ),
        };
    }

    // Also escalate very large multi-clause prompts (>= 45 words) to Depth3Deep.
    if words.len() >= 45 {
        return RoutingDecision {
            depth: RecursionDepth::Depth3Deep,
            skip_enrichment: false,
            enable_symbolect_fold: true,
            enable_colmad_crucible: true,
            enable_merlin_got_tot: true,
            enable_cloudbrain_worldtree: true,
            rationale: format!(
                "Escalated to Depth3Deep due to high prompt complexity ({} tokens)",
                words.len()
            ),
        };
    }

    // 2. Check Depth1Fast signals (trivial, status, or single-rune dispatch).
    let is_single_rune = words.len() == 1 && words[0].starts_with("//");
    let is_short_fast = !words.is_empty()
        && words.len() <= 4
        && words.iter().any(|w| {
            let cleaned = clean_token(w);
            FAST_SIGNALS.iter().any(|&sig| cleaned == sig || *w == sig)
        });

    if words.is_empty() || is_single_rune || is_short_fast {
        return RoutingDecision {
            depth: RecursionDepth::Depth1Fast,
            skip_enrichment: true,
            enable_symbolect_fold: false,
            enable_colmad_crucible: false,
            enable_merlin_got_tot: false,
            enable_cloudbrain_worldtree: false,
            rationale: "Direct native dispatch via Depth1Fast (trivial/status/single-rune; enrichment & COLMAD bypassed)".to_string(),
        };
    }

    // 3. Default to Depth2Standard for standard build/code/edit workflows.
    RoutingDecision {
        depth: RecursionDepth::Depth2Standard,
        skip_enrichment: false,
        enable_symbolect_fold: true,
        enable_colmad_crucible: false,
        enable_merlin_got_tot: false,
        enable_cloudbrain_worldtree: false,
        rationale: "Routed to Depth2Standard (Symbolect active-token folding + targeted context burst)".to_string(),
    }
}

// ---------------------------------------------------------------------------
// 2. Active-Token Symbolect Folding & Step-1 KV Prefix Cache Hash
// ---------------------------------------------------------------------------

/// Deterministic 64-bit FNV-1a hash (pure stdlib, zero external crates).
pub fn fnv1a_64(bytes: &[u8]) -> u64 {
    const FNV_OFFSET_BASIS: u64 = 0xcbf2_9ce4_8422_2325;
    const FNV_PRIME: u64 = 0x0100_0000_01b3;

    let mut hash = FNV_OFFSET_BASIS;
    for &b in bytes {
        hash ^= u64::from(b);
        hash = hash.wrapping_mul(FNV_PRIME);
    }
    hash
}

/// Compute the deterministic Step-1 KV Prefix Cache Hash as a 16-char lowercase hex string.
///
/// Pinning static constitutional rules, harness protocol, and RAM tier into a stable prefix hash
/// ensures recursive hops reuse the KV prefix cache instead of re-paying static rule tokens.
pub fn compute_step1_kv_prefix_hash(static_prefix: &str) -> String {
    format!("{:016x}", fnv1a_64(static_prefix.as_bytes()))
}

/// Output of Active-Token Symbolect Folding.
#[derive(Debug, Clone, PartialEq)]
pub struct SymbolectFold {
    pub symbolect: String,
    pub anchors: Vec<String>,
    pub kv_prefix_hash: String,
    pub original_token_count: usize,
    pub active_token_count: usize,
    pub compression_ratio: f64,
}

/// Fold raw natural language into Triple-QFT Symbolect form while stripping conversational filler
/// and computing the deterministic Step-1 KV Prefix Cache Hash.
pub fn fold_to_symbolect(prompt: &str, static_prefix: Option<&str>) -> SymbolectFold {
    let prefix = static_prefix.unwrap_or(STATIC_CONSTITUTIONAL_PREFIX);
    let kv_prefix_hash = compute_step1_kv_prefix_hash(prefix);

    let raw_tokens: Vec<&str> = prompt.split_whitespace().collect();
    let original_token_count = raw_tokens.len();

    let stopword_set: HashSet<&str> = STOPWORDS.iter().copied().collect();
    let mut seen_lower: HashSet<String> = HashSet::new();
    let mut anchors: Vec<String> = Vec::new();

    for raw in raw_tokens {
        let cleaned = clean_token_preserve_case(raw);
        if cleaned.is_empty() {
            continue;
        }
        let lower = cleaned.to_ascii_lowercase();

        // Keep runic commands (`//...`) and symbolic identifiers even if short;
        // drop stopwords and single-char low-entropy noise.
        let is_rune = cleaned.starts_with("//");
        let is_high_entropy_short =
            cleaned.chars().any(|c| c.is_ascii_digit() || c == '_' || c == '/' || c == ':');

        if !is_rune && (stopword_set.contains(lower.as_str()) || (cleaned.len() < 2 && !is_high_entropy_short)) {
            continue;
        }

        if seen_lower.insert(lower) {
            anchors.push(cleaned);
        }
    }

    let active_token_count = anchors.len();
    let payload = if anchors.is_empty() {
        "NOP".to_string()
    } else {
        anchors.join("|")
    };

    let symbolect = format!("|🧠⊗(⚡💬)⟩ ⟨Omega:{}⟩", payload);
    let compression_ratio = if original_token_count == 0 {
        1.0
    } else {
        active_token_count as f64 / original_token_count as f64
    };

    SymbolectFold {
        symbolect,
        anchors,
        kv_prefix_hash,
        original_token_count,
        active_token_count,
        compression_ratio,
    }
}

fn clean_token(raw: &str) -> String {
    clean_token_preserve_case(raw).to_ascii_lowercase()
}

fn clean_token_preserve_case(raw: &str) -> String {
    let is_rune = raw.starts_with("//");
    let trimmed = raw.trim_matches(|c: char| {
        !(c.is_alphanumeric() || c == '_' || c == '-' || c == '/' || c == '.' || c == ':')
    });
    if is_rune && !trimmed.starts_with("//") {
        format!("//{}", trimmed.trim_start_matches('/'))
    } else {
        trimmed.to_string()
    }
}

// ---------------------------------------------------------------------------
// 3. Grimoire-OS + Titan-OS Polymorphic Prompt & Bootstrap DAG
// ---------------------------------------------------------------------------

/// Supported agent harness protocols for polymorphic DAG compilation.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum HarnessProtocol {
    Claude,
    Codex,
    Pi,
    Acp,
}

impl HarnessProtocol {
    pub fn parse(s: &str) -> Result<Self, String> {
        match s.trim().to_ascii_lowercase().as_str() {
            "claude" => Ok(HarnessProtocol::Claude),
            "codex" => Ok(HarnessProtocol::Codex),
            "pi" | "pig" => Ok(HarnessProtocol::Pi),
            "acp" => Ok(HarnessProtocol::Acp),
            other => Err(format!(
                "Unsupported harness '{}'; expected one of: claude, codex, pi, acp",
                other
            )),
        }
    }

    pub fn as_str(&self) -> &'static str {
        match self {
            HarnessProtocol::Claude => "claude",
            HarnessProtocol::Codex => "codex",
            HarnessProtocol::Pi => "pi",
            HarnessProtocol::Acp => "acp",
        }
    }

    pub fn adapter_profile(&self) -> &'static str {
        match self {
            HarnessProtocol::Claude => "anthropic_xml_tool_blocks",
            HarnessProtocol::Codex => "openai_codex_patch_lane",
            HarnessProtocol::Pi => "pig_go_native_goroutine_stream",
            HarnessProtocol::Acp => "agent_client_protocol_jsonrpc",
        }
    }
}

/// Global Law 3 RAM governance tiers.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum RamTier {
    /// Distributed Camelot-OS node ceiling: 4096 MB max, <= 64 MB context burst.
    Node4Gb,
    /// Central Sovereign Server allowance: 8192 MB max, <= 128 MB context burst.
    Server8Gb,
}

impl RamTier {
    pub fn parse(s: &str) -> Result<Self, String> {
        match s.trim().to_ascii_lowercase().as_str() {
            "node_4gb" | "node" | "4gb" => Ok(RamTier::Node4Gb),
            "server_8gb" | "server" | "8gb" => Ok(RamTier::Server8Gb),
            other => Err(format!(
                "Unsupported RAM tier '{}'; expected node_4gb or server_8gb",
                other
            )),
        }
    }

    pub fn as_str(&self) -> &'static str {
        match self {
            RamTier::Node4Gb => "node_4gb",
            RamTier::Server8Gb => "server_8gb",
        }
    }

    pub fn ceiling_mb(&self) -> u32 {
        match self {
            RamTier::Node4Gb => 4096,
            RamTier::Server8Gb => 8192,
        }
    }

    pub fn context_burst_cap_mb(&self) -> u32 {
        match self {
            RamTier::Node4Gb => 64,
            RamTier::Server8Gb => 128,
        }
    }
}

/// Canonical Grimoire-OS + Titan-OS prompt DAG node stages.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum DagNodeKind {
    IngressParse,
    GrimoireSpellBind,
    SymbolectFold,
    KnightDispatch,
    AnyaEgressVerify,
}

impl DagNodeKind {
    pub fn as_str(&self) -> &'static str {
        match self {
            DagNodeKind::IngressParse => "IngressParse",
            DagNodeKind::GrimoireSpellBind => "GrimoireSpellBind",
            DagNodeKind::SymbolectFold => "SymbolectFold",
            DagNodeKind::KnightDispatch => "KnightDispatch",
            DagNodeKind::AnyaEgressVerify => "AnyaEgressVerify",
        }
    }

    pub fn id(&self) -> &'static str {
        match self {
            DagNodeKind::IngressParse => "ingress_parse",
            DagNodeKind::GrimoireSpellBind => "grimoire_spell_bind",
            DagNodeKind::SymbolectFold => "symbolect_fold",
            DagNodeKind::KnightDispatch => "knight_dispatch",
            DagNodeKind::AnyaEgressVerify => "anya_egress_verify",
        }
    }
}

/// Single executable node in the compiled polymorphic prompt DAG.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct DagNode {
    pub id: String,
    pub kind: DagNodeKind,
    pub depends_on: Vec<String>,
    pub enabled: bool,
    pub budget_mb: u32,
    pub harness_adapter: String,
    pub kv_cache_pinned: bool,
    pub directive: String,
}

/// Polymorphic Prompt & Bootstrap DAG compiled for a specific Knight, Harness, and RAM tier.
#[derive(Debug, Clone, PartialEq)]
pub struct PolymorphicDag {
    pub schema_version: String,
    pub knight_id: String,
    pub harness: HarnessProtocol,
    pub tier: RamTier,
    pub ram_ceiling_mb: u32,
    pub context_burst_mb: u32,
    pub routing: RoutingDecision,
    pub fold: SymbolectFold,
    pub nodes: Vec<DagNode>,
}

/// Compile a Grimoire-OS + Titan-OS polymorphic prompt DAG adapted to target Knight,
/// harness protocol, and Global Law 3 RAM tier.
pub fn compile_polymorphic_dag(
    prompt: &str,
    knight_id: &str,
    harness: HarnessProtocol,
    tier: RamTier,
) -> PolymorphicDag {
    let normalized_knight = if knight_id.trim().is_empty() {
        "MERLIN_OMEGA".to_string()
    } else {
        knight_id.trim().to_ascii_uppercase()
    };

    let routing = route_recursion_depth(prompt);
    let static_prefix = format!(
        "{}::KNIGHT={}::HARNESS={}::TIER={}",
        STATIC_CONSTITUTIONAL_PREFIX,
        normalized_knight,
        harness.as_str(),
        tier.as_str()
    );
    let fold = fold_to_symbolect(prompt, Some(&static_prefix));

    let burst_cap = tier.context_burst_cap_mb();
    let adapter = harness.adapter_profile().to_string();

    let (spell_directive, spell_budget_mb) = match routing.depth {
        RecursionDepth::Depth1Fast => (
            format!(
                "Direct rune binding for {} via {}; skip enrichment and COLMAD",
                normalized_knight,
                harness.as_str()
            ),
            8,
        ),
        RecursionDepth::Depth2Standard => (
            format!(
                "Bind Grimoire spellpack for {} via {}; targeted context burst <= {}MB",
                normalized_knight,
                harness.as_str(),
                burst_cap
            ),
            burst_cap / 2,
        ),
        RecursionDepth::Depth3Deep => (
            format!(
                "Bind full Merlin Ω GoT/ToT + COLMAD crucible + CloudBrain WorldTree for {} via {} (burst cap {}MB)",
                normalized_knight,
                harness.as_str(),
                burst_cap
            ),
            burst_cap,
        ),
    };

    let fold_enabled = routing.enable_symbolect_fold;
    let fold_directive = if fold_enabled {
        format!(
            "Active-Token Symbolect fold ({} -> {} tokens, kv_prefix={})",
            fold.original_token_count, fold.active_token_count, fold.kv_prefix_hash
        )
    } else {
        format!(
            "Fast-pass bypass on Depth1Fast (kv_prefix={} pinned)",
            fold.kv_prefix_hash
        )
    };

    let dispatch_budget_mb = match (routing.depth, tier) {
        (RecursionDepth::Depth1Fast, _) => 16,
        (RecursionDepth::Depth2Standard, RamTier::Node4Gb) => 48,
        (RecursionDepth::Depth2Standard, RamTier::Server8Gb) => 96,
        (RecursionDepth::Depth3Deep, RamTier::Node4Gb) => 64,
        (RecursionDepth::Depth3Deep, RamTier::Server8Gb) => 128,
    };

    let nodes = vec![
        DagNode {
            id: DagNodeKind::IngressParse.id().to_string(),
            kind: DagNodeKind::IngressParse,
            depends_on: vec![],
            enabled: true,
            budget_mb: 4,
            harness_adapter: adapter.clone(),
            kv_cache_pinned: true,
            directive: format!(
                "Anya-First ingress scrub & MoR classification => {}",
                routing.depth
            ),
        },
        DagNode {
            id: DagNodeKind::GrimoireSpellBind.id().to_string(),
            kind: DagNodeKind::GrimoireSpellBind,
            depends_on: vec![DagNodeKind::IngressParse.id().to_string()],
            enabled: true,
            budget_mb: spell_budget_mb,
            harness_adapter: adapter.clone(),
            kv_cache_pinned: true,
            directive: spell_directive,
        },
        DagNode {
            id: DagNodeKind::SymbolectFold.id().to_string(),
            kind: DagNodeKind::SymbolectFold,
            depends_on: vec![DagNodeKind::GrimoireSpellBind.id().to_string()],
            enabled: fold_enabled,
            budget_mb: if fold_enabled { 8 } else { 0 },
            harness_adapter: adapter.clone(),
            kv_cache_pinned: true,
            directive: fold_directive,
        },
        DagNode {
            id: DagNodeKind::KnightDispatch.id().to_string(),
            kind: DagNodeKind::KnightDispatch,
            depends_on: vec![DagNodeKind::SymbolectFold.id().to_string()],
            enabled: true,
            budget_mb: dispatch_budget_mb,
            harness_adapter: adapter.clone(),
            kv_cache_pinned: false,
            directive: format!(
                "Dispatch {} on harness '{}' under {} ceiling ({}MB)",
                normalized_knight,
                harness.as_str(),
                tier.as_str(),
                tier.ceiling_mb()
            ),
        },
        DagNode {
            id: DagNodeKind::AnyaEgressVerify.id().to_string(),
            kind: DagNodeKind::AnyaEgressVerify,
            depends_on: vec![DagNodeKind::KnightDispatch.id().to_string()],
            enabled: true,
            budget_mb: 4,
            harness_adapter: adapter,
            kv_cache_pinned: true,
            directive: format!(
                "Anya-Last secret scan, bloat gate, and Titan seal {}",
                TITAN_SEAL
            ),
        },
    ];

    PolymorphicDag {
        schema_version: "grimoire-titan-dag/v1".to_string(),
        knight_id: normalized_knight,
        harness,
        tier,
        ram_ceiling_mb: tier.ceiling_mb(),
        context_burst_mb: burst_cap,
        routing,
        fold,
        nodes,
    }
}

/// Emit the canonical Grimoire-OS + Titan-OS Bootstrap Prompt DAG.
pub fn bootstrap_prompt_dag() -> PolymorphicDag {
    compile_polymorphic_dag(
        "Initialize Grimoire-OS Titan-OS sovereign architecture bootstrap with Merlin_Omega and Anya_Omega",
        "MERLIN_OMEGA",
        HarnessProtocol::Acp,
        RamTier::Node4Gb,
    )
}

// ---------------------------------------------------------------------------
// 4. Anya-Last Egress Reduction & Verification Gate
// ---------------------------------------------------------------------------

/// Result of Anya-Last egress inspection, secret blocking, bloat gating, and sealing.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct EgressVerification {
    pub approved: bool,
    pub blocked_reason: Option<String>,
    pub detected_secrets: Vec<String>,
    pub byte_length: usize,
    pub max_bytes: usize,
    pub seal: Option<String>,
    pub output: String,
}

/// Run Anya-Last egress verification on candidate output text.
///
/// - Blocks any payload containing secret leakage markers (`sk-`, `ghp_`, `CAMELOT_GATEWAY_TOKEN=`).
/// - Rejects payloads exceeding `MAX_EGRESS_BYTES` (bloat guard).
/// - Trims excess whitespace and attaches the immutable Titan-OS cryptographic seal.
pub fn verify_egress(text: &str) -> EgressVerification {
    verify_egress_with_limit(text, MAX_EGRESS_BYTES)
}

/// Configurable-limit variant of `verify_egress` for testing and custom node budgets.
pub fn verify_egress_with_limit(text: &str, max_bytes: usize) -> EgressVerification {
    let mut detected_secrets = Vec::new();
    for &marker in SECRET_LEAKAGE_MARKERS {
        if text.contains(marker) {
            detected_secrets.push(marker.to_string());
        }
    }

    if !detected_secrets.is_empty() {
        return EgressVerification {
            approved: false,
            blocked_reason: Some(format!(
                "SECRET_LEAKAGE_DETECTED: markers [{}] routed to SIR_GHOST air-gap",
                detected_secrets.join(", ")
            )),
            detected_secrets,
            byte_length: text.len(),
            max_bytes,
            seal: None,
            output: "[BLOCKED_BY_ANYA_EGRESS::SIR_GHOST_AIRGAP]".to_string(),
        };
    }

    let trimmed = text.trim();
    if trimmed.len() > max_bytes {
        return EgressVerification {
            approved: false,
            blocked_reason: Some(format!(
                "EGRESS_BLOAT_EXCEEDED: {} bytes > {} byte ceiling",
                trimmed.len(),
                max_bytes
            )),
            detected_secrets: Vec::new(),
            byte_length: trimmed.len(),
            max_bytes,
            seal: None,
            output: "[BLOCKED_BY_ANYA_EGRESS::BLOAT_CEILING_EXCEEDED]".to_string(),
        };
    }

    let sealed_output = if trimmed.contains(TITAN_SEAL) {
        trimmed.to_string()
    } else if trimmed.is_empty() {
        TITAN_SEAL.to_string()
    } else {
        format!("{}\n{}", trimmed, TITAN_SEAL)
    };

    EgressVerification {
        approved: true,
        blocked_reason: None,
        detected_secrets: Vec::new(),
        byte_length: sealed_output.len(),
        max_bytes,
        seal: Some(TITAN_SEAL.to_string()),
        output: sealed_output,
    }
}

// ---------------------------------------------------------------------------
// 5. Pure-Stdlib JSON Serialization
// ---------------------------------------------------------------------------

/// Escape a string for valid JSON emission without external crates.
pub fn json_escape(input: &str) -> String {
    let mut out = String::with_capacity(input.len() + 2);
    out.push('"');
    for ch in input.chars() {
        match ch {
            '"' => out.push_str("\\\""),
            '\\' => out.push_str("\\\\"),
            '\n' => out.push_str("\\n"),
            '\r' => out.push_str("\\r"),
            '\t' => out.push_str("\\t"),
            c if (c as u32) < 0x20 => {
                out.push_str(&format!("\\u{:04x}", c as u32));
            }
            c => out.push(c),
        }
    }
    out.push('"');
    out
}

fn json_string_array(items: &[String]) -> String {
    let inner: Vec<String> = items.iter().map(|s| json_escape(s)).collect();
    format!("[{}]", inner.join(","))
}

impl RoutingDecision {
    pub fn to_json(&self) -> String {
        format!(
            concat!(
                "{{",
                "\"depth\":{},",
                "\"level\":{},",
                "\"skip_enrichment\":{},",
                "\"enable_symbolect_fold\":{},",
                "\"enable_colmad_crucible\":{},",
                "\"enable_merlin_got_tot\":{},",
                "\"enable_cloudbrain_worldtree\":{},",
                "\"rationale\":{}",
                "}}"
            ),
            json_escape(self.depth.as_str()),
            self.depth.level(),
            self.skip_enrichment,
            self.enable_symbolect_fold,
            self.enable_colmad_crucible,
            self.enable_merlin_got_tot,
            self.enable_cloudbrain_worldtree,
            json_escape(&self.rationale)
        )
    }
}

impl SymbolectFold {
    pub fn to_json(&self) -> String {
        format!(
            concat!(
                "{{",
                "\"symbolect\":{},",
                "\"anchors\":{},",
                "\"kv_prefix_hash\":{},",
                "\"original_token_count\":{},",
                "\"active_token_count\":{},",
                "\"compression_ratio\":{:.4}",
                "}}"
            ),
            json_escape(&self.symbolect),
            json_string_array(&self.anchors),
            json_escape(&self.kv_prefix_hash),
            self.original_token_count,
            self.active_token_count,
            self.compression_ratio
        )
    }
}

impl DagNode {
    pub fn to_json(&self) -> String {
        format!(
            concat!(
                "{{",
                "\"id\":{},",
                "\"kind\":{},",
                "\"depends_on\":{},",
                "\"enabled\":{},",
                "\"budget_mb\":{},",
                "\"harness_adapter\":{},",
                "\"kv_cache_pinned\":{},",
                "\"directive\":{}",
                "}}"
            ),
            json_escape(&self.id),
            json_escape(self.kind.as_str()),
            json_string_array(&self.depends_on),
            self.enabled,
            self.budget_mb,
            json_escape(&self.harness_adapter),
            self.kv_cache_pinned,
            json_escape(&self.directive)
        )
    }
}

impl PolymorphicDag {
    pub fn to_json(&self) -> String {
        let nodes_json: Vec<String> = self.nodes.iter().map(DagNode::to_json).collect();
        format!(
            concat!(
                "{{",
                "\"schema_version\":{},",
                "\"knight_id\":{},",
                "\"harness\":{},",
                "\"tier\":{},",
                "\"ram_ceiling_mb\":{},",
                "\"context_burst_mb\":{},",
                "\"routing\":{},",
                "\"symbolect_fold\":{},",
                "\"nodes\":[{}]",
                "}}"
            ),
            json_escape(&self.schema_version),
            json_escape(&self.knight_id),
            json_escape(self.harness.as_str()),
            json_escape(self.tier.as_str()),
            self.ram_ceiling_mb,
            self.context_burst_mb,
            self.routing.to_json(),
            self.fold.to_json(),
            nodes_json.join(",")
        )
    }
}

impl EgressVerification {
    pub fn to_json(&self) -> String {
        let blocked_json = match &self.blocked_reason {
            Some(reason) => json_escape(reason),
            None => "null".to_string(),
        };
        let seal_json = match &self.seal {
            Some(seal) => json_escape(seal),
            None => "null".to_string(),
        };
        format!(
            concat!(
                "{{",
                "\"approved\":{},",
                "\"blocked_reason\":{},",
                "\"detected_secrets\":{},",
                "\"byte_length\":{},",
                "\"max_bytes\":{},",
                "\"seal\":{},",
                "\"output\":{}",
                "}}"
            ),
            self.approved,
            blocked_json,
            json_string_array(&self.detected_secrets),
            self.byte_length,
            self.max_bytes,
            seal_json,
            json_escape(&self.output)
        )
    }
}

// ---------------------------------------------------------------------------
// 6. Comprehensive Unit Tests
// ---------------------------------------------------------------------------

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn mor_routes_depth1_fast_for_status_and_single_rune() {
        let r1 = route_recursion_depth("//STATUS");
        assert_eq!(r1.depth, RecursionDepth::Depth1Fast);
        assert!(r1.skip_enrichment);
        assert!(!r1.enable_colmad_crucible);
        assert!(!r1.enable_merlin_got_tot);
        assert!(!r1.enable_cloudbrain_worldtree);

        let r2 = route_recursion_depth("check health");
        assert_eq!(r2.depth, RecursionDepth::Depth1Fast);
        assert!(r2.skip_enrichment);

        let r3 = route_recursion_depth("//PING");
        assert_eq!(r3.depth, RecursionDepth::Depth1Fast);
    }

    #[test]
    fn mor_routes_depth2_standard_for_code_build_edit() {
        let r = route_recursion_depth("Please refactor the button spacing in apps/pwa/src/Hero.tsx and run vitest");
        assert_eq!(r.depth, RecursionDepth::Depth2Standard);
        assert!(!r.skip_enrichment);
        assert!(r.enable_symbolect_fold);
        assert!(!r.enable_colmad_crucible);
        assert!(!r.enable_merlin_got_tot);
    }

    #[test]
    fn mor_routes_depth3_deep_for_security_architecture_multiagent() {
        let r_sec = route_recursion_depth("Run a full security audit on Bifrost mTLS and Z3 proofs");
        assert_eq!(r_sec.depth, RecursionDepth::Depth3Deep);
        assert!(r_sec.enable_colmad_crucible);
        assert!(r_sec.enable_merlin_got_tot);
        assert!(r_sec.enable_cloudbrain_worldtree);

        let r_arch = route_recursion_depth("Design distributed multi-agent swarm architecture across Tailscale");
        assert_eq!(r_arch.depth, RecursionDepth::Depth3Deep);
        assert!(r_arch.enable_cloudbrain_worldtree);

        let r_rune = route_recursion_depth("//HELIOS_MACRO");
        assert_eq!(r_rune.depth, RecursionDepth::Depth3Deep);
    }

    #[test]
    fn symbolect_folding_strips_filler_and_emits_canonical_format() {
        let folded = fold_to_symbolect(
            "Hey please could you actually build crates/camelot-grimoire-dag and verify cargo test thanks!",
            None,
        );
        assert!(folded.symbolect.starts_with("|🧠⊗(⚡💬)⟩ ⟨Omega:"));
        assert!(folded.symbolect.ends_with('⟩'));
        assert!(folded.anchors.iter().any(|a| a == "build"));
        assert!(folded.anchors.iter().any(|a| a == "crates/camelot-grimoire-dag"));
        assert!(folded.anchors.iter().any(|a| a == "cargo"));
        assert!(!folded.anchors.iter().any(|a| a.eq_ignore_ascii_case("please")));
        assert!(!folded.anchors.iter().any(|a| a.eq_ignore_ascii_case("actually")));
        assert!(folded.active_token_count < folded.original_token_count);
    }

    #[test]
    fn step1_kv_prefix_hash_is_deterministic_across_hops() {
        let h1 = compute_step1_kv_prefix_hash(STATIC_CONSTITUTIONAL_PREFIX);
        let h2 = compute_step1_kv_prefix_hash(STATIC_CONSTITUTIONAL_PREFIX);
        let h_other = compute_step1_kv_prefix_hash("DIFFERENT_STATIC_PREFIX");

        assert_eq!(h1.len(), 16);
        assert_eq!(h1, h2);
        assert_ne!(h1, h_other);

        // Folding two different user prompts against the same static prefix must yield the exact same Step-1 KV hash.
        let f1 = fold_to_symbolect("compile rust crate", Some(STATIC_CONSTITUTIONAL_PREFIX));
        let f2 = fold_to_symbolect("deploy bifrost gateway", Some(STATIC_CONSTITUTIONAL_PREFIX));
        assert_eq!(f1.kv_prefix_hash, f2.kv_prefix_hash);
        assert_ne!(f1.symbolect, f2.symbolect);
    }

    #[test]
    fn polymorphic_dag_adapts_to_knight_harness_and_ram_tier() {
        let node_dag = compile_polymorphic_dag(
            "Implement new parser in crates/camelot-grimoire-dag",
            "sir_codex",
            HarnessProtocol::Codex,
            RamTier::Node4Gb,
        );
        assert_eq!(node_dag.knight_id, "SIR_CODEX");
        assert_eq!(node_dag.ram_ceiling_mb, 4096);
        assert_eq!(node_dag.context_burst_mb, 64);
        assert_eq!(node_dag.nodes.len(), 5);
        assert_eq!(node_dag.nodes[0].kind, DagNodeKind::IngressParse);
        assert_eq!(node_dag.nodes[1].kind, DagNodeKind::GrimoireSpellBind);
        assert_eq!(node_dag.nodes[2].kind, DagNodeKind::SymbolectFold);
        assert_eq!(node_dag.nodes[3].kind, DagNodeKind::KnightDispatch);
        assert_eq!(node_dag.nodes[4].kind, DagNodeKind::AnyaEgressVerify);
        assert_eq!(node_dag.nodes[0].harness_adapter, "openai_codex_patch_lane");
        assert!(node_dag.nodes[2].enabled);

        let server_dag = compile_polymorphic_dag(
            "//STATUS",
            "sir_helios",
            HarnessProtocol::Pi,
            RamTier::Server8Gb,
        );
        assert_eq!(server_dag.knight_id, "SIR_HELIOS");
        assert_eq!(server_dag.ram_ceiling_mb, 8192);
        assert_eq!(server_dag.context_burst_mb, 128);
        assert_eq!(server_dag.routing.depth, RecursionDepth::Depth1Fast);
        assert!(!server_dag.nodes[2].enabled); // SymbolectFold bypassed on Depth1Fast
        assert_eq!(
            server_dag.nodes[3].harness_adapter,
            "pig_go_native_goroutine_stream"
        );
    }

    #[test]
    fn bootstrap_dag_has_valid_topology_and_json() {
        let dag = bootstrap_prompt_dag();
        assert_eq!(dag.knight_id, "MERLIN_OMEGA");
        assert_eq!(dag.harness, HarnessProtocol::Acp);
        assert_eq!(dag.tier, RamTier::Node4Gb);
        assert_eq!(dag.routing.depth, RecursionDepth::Depth3Deep);
        assert_eq!(dag.nodes.len(), 5);

        // Verify topological chain: each node after index 0 depends on the previous node.
        assert!(dag.nodes[0].depends_on.is_empty());
        for idx in 1..dag.nodes.len() {
            assert_eq!(dag.nodes[idx].depends_on, vec![dag.nodes[idx - 1].id.clone()]);
        }

        let json = dag.to_json();
        assert!(json.contains("\"schema_version\":\"grimoire-titan-dag/v1\""));
        assert!(json.contains("\"knight_id\":\"MERLIN_OMEGA\""));
        assert!(json.contains("\"IngressParse\""));
        assert!(json.contains("\"AnyaEgressVerify\""));
    }

    #[test]
    fn anya_egress_blocks_all_secret_markers() {
        let s1 = verify_egress("Using OpenAI key sk-1234567890abcdef in config");
        assert!(!s1.approved);
        assert!(s1.detected_secrets.contains(&"sk-".to_string()));
        assert!(!s1.output.contains("sk-"));
        assert!(s1.seal.is_none());

        let s2 = verify_egress("Token ghp_abc123XYZ leaked in log");
        assert!(!s2.approved);
        assert!(s2.detected_secrets.contains(&"ghp_".to_string()));
        assert!(!s2.output.contains("ghp_"));

        let s3 = verify_egress("export CAMELOT_GATEWAY_TOKEN=supersecret");
        assert!(!s3.approved);
        assert!(s3
            .detected_secrets
            .contains(&"CAMELOT_GATEWAY_TOKEN=".to_string()));
        assert!(!s3.output.contains("supersecret"));
    }

    #[test]
    fn anya_egress_enforces_bloat_bound_and_attaches_titan_seal() {
        let clean = verify_egress("All checks passed cleanly.");
        assert!(clean.approved);
        assert!(clean.blocked_reason.is_none());
        assert_eq!(clean.seal.as_deref(), Some(TITAN_SEAL));
        assert!(clean.output.ends_with(TITAN_SEAL));

        // Idempotent seal attachment
        let already_sealed = verify_egress(&clean.output);
        assert!(already_sealed.approved);
        assert_eq!(already_sealed.output.matches(TITAN_SEAL).count(), 1);

        // Bloat ceiling enforcement
        let oversized = "A".repeat(256);
        let bloated = verify_egress_with_limit(&oversized, 128);
        assert!(!bloated.approved);
        assert!(bloated
            .blocked_reason
            .as_deref()
            .unwrap_or_default()
            .contains("EGRESS_BLOAT_EXCEEDED"));
    }
}
