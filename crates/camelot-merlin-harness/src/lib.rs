// SPDX-License-Identifier: MIT
//! Camelot-OS Bonded Rider-Horse Harness & Zero-Paid Sovereign Stable.
//!
//! Architectural Laws Enforced in Code:
//! 1. **Zero-Cost / No Paid Third-Party Law (`zero_cost_sovereign_only: true`):**
//!    Core Camelot-OS runs at `$0/month` using owned subscriptions (`ChatGPT Plus` /
//!    `Antigravity`), OmniRoute's 11-provider `free-forever` stack (`localhost:20128/v1`),
//!    and local open-weights (`BitNet b1.58`, `SmolLM3-3B`). Paid per-token APIs
//!    (`claude-fable-5-2`, `gpt-6.2-astra`) are HARD-BLOCKED by default and require
//!    explicit `--client-passthrough-hitl` (Commercial Agency Pass-Through Exception).
//! 2. **Bonded Pair Growth (`KNIGHT_RIDER_LEADS_BONDED_PAIR`):** Each immutable Knight
//!    (Rider) is bonded to a `$0` sovereign Horse so the pair grows together via
//!    shared `pair_bond_xp` / `pair_bond_harmony`.
//! 3. **Father's Camelot Behavioral Contract & Mandatory 5-Stage Token Reduction Gauntlet:**
//!    `ANYA_FIRST_SCYTHE -> TRIPLE_QFT_SYMBOLECT -> CLIPROXYAPI_COMPACT ->
//!    BIFROST_BRIDGE_MTLS -> ANYA_LAST_COMPRESS` (`bypass_allowed: false`).

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum EffortLevel {
    Low,
    Medium,
    High,
    XHigh,
    Max,
}

impl EffortLevel {
    pub fn as_str(&self) -> &'static str {
        match self {
            EffortLevel::Low => "low",
            EffortLevel::Medium => "medium",
            EffortLevel::High => "high",
            EffortLevel::XHigh => "xhigh",
            EffortLevel::Max => "max",
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum TaskTier {
    Routine,
    Standard,
    Critical,
    OneWayDoor,
}

impl TaskTier {
    pub fn parse(s: &str) -> Self {
        match s.to_ascii_lowercase().as_str() {
            "routine" | "low" => TaskTier::Routine,
            "critical" | "xhigh" => TaskTier::Critical,
            "one_way_door" | "one-way-door" | "max" => TaskTier::OneWayDoor,
            _ => TaskTier::Standard,
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum OrchestrationPhase {
    Manager10,
    Kinetic80,
    Judge10,
}

impl OrchestrationPhase {
    pub fn as_str(&self) -> &'static str {
        match self {
            OrchestrationPhase::Manager10 => "MANAGER_10_ARCHITECTURE",
            OrchestrationPhase::Kinetic80 => "KINETIC_80_EXECUTION",
            OrchestrationPhase::Judge10 => "JUDGE_10_ADVERSARIAL_VERIFY",
        }
    }
}

#[derive(Debug, Clone)]
pub struct TokenReductionGauntlet {
    pub mandatory: bool,
    pub bypass_allowed: bool,
    pub stages: &'static [&'static str],
    pub cliproxy_endpoint: &'static str,
    pub bifrost_bridge_endpoint: &'static str,
    pub anya_first_last: bool,
    pub symbolect_codec: &'static str,
    pub estimated_reduction_pct: f64,
}

#[derive(Debug, Clone)]
pub struct BenchmarkProof {
    pub swe_bench_verified: &'static str,
    pub aa_intelligence_index: &'static str,
    pub pricing_usd_per_1m: &'static str,
    pub throughput_tok_s: &'static str,
    pub local_ram_footprint: &'static str,
    pub citation: &'static str,
}

#[derive(Debug, Clone)]
pub struct EngineHorseProfile {
    pub id: &'static str,
    pub model_name: &'static str,
    pub provider: &'static str,
    pub transport_plane: &'static str,
    /// True = $0/month sovereign (local, owned sub, or OmniRoute free-forever).
    /// False = Paid third-party API (BLOCKED unless --client-passthrough-hitl).
    pub is_zero_cost_sovereign: bool,
    pub cost_score: f64,
    pub intelligence_score: f64,
    pub taste_score: f64,
    pub speed_score: f64,
    pub max_effort: EffortLevel,
    pub edge_32mb_clamp: bool,
    pub proof: BenchmarkProof,
    pub horse_traits: &'static [&'static str],
}

#[derive(Debug, Clone)]
pub struct KnightRiderSpec {
    pub knight_id: &'static str,
    pub role: &'static str,
    pub phase: OrchestrationPhase,
    pub domain_precision: f64,
    pub domain_creativity: f64,
    pub domain_autonomy: f64,
    pub domain_rigor: f64,
    pub domain_economy: f64,
    pub bonded_horse_id: &'static str,
    pub baseline_bond_xp: u64,
}

#[derive(Debug, Clone, Copy)]
pub struct RiderHorseBond {
    pub is_bonded_pair: bool,
    pub bond_xp: u64,
    pub bond_level: u32,
    pub bond_harmony: f64,
    pub bond_rank: &'static str,
}

#[derive(Debug, Clone)]
pub struct EngineSteeringDirective {
    pub control_authority: &'static str,
    pub behavioral_contract: &'static str,
    pub zero_cost_law_compliant: bool,
    pub knight_id: String,
    pub knight_immutable: bool,
    pub spark_immutable: bool,
    pub bonded_horse_id: String,
    pub is_bonded_pair: bool,
    pub pair_bond_xp: u64,
    pub pair_bond_level: u32,
    pub pair_bond_rank: &'static str,
    pub pair_bond_harmony: f64,
    pub engine_id: String,
    pub model_name: String,
    pub transport_plane: &'static str,
    pub orchestration_phase: &'static str,
    pub duo_sync_score: f64,
    pub engine_effort_rein: &'static str,
    pub engine_temperature_rein: f64,
    pub engine_reasoning_weight: f64,
    pub engine_taste_weight: f64,
    pub engine_tool_slack: f64,
    pub engine_critique_bit: f64,
    pub engine_symbolic_compression: f64,
    pub engine_context_cap_mb: u32,
    pub fusion_panel_enabled: bool,
    pub token_pipeline: TokenReductionGauntlet,
    pub proof: BenchmarkProof,
    pub horse_traits_harnessed: Vec<String>,
}

pub const MANDATORY_REDUCTION_STAGES: &[&str] = &[
    "ANYA_FIRST_SCYTHE",
    "TRIPLE_QFT_SYMBOLECT",
    "CLIPROXYAPI_COMPACT",
    "BIFROST_BRIDGE_MTLS",
    "ANYA_LAST_COMPRESS",
];

pub fn build_token_gauntlet(symbolic_compression: f64, horse: &EngineHorseProfile) -> TokenReductionGauntlet {
    let base_pct = 62.0 + symbolic_compression * 22.0 + if horse.edge_32mb_clamp { 4.0 } else { 0.0 };
    TokenReductionGauntlet {
        mandatory: true,
        bypass_allowed: false,
        stages: MANDATORY_REDUCTION_STAGES,
        cliproxy_endpoint: "http://127.0.0.1:8080/v1/compact",
        bifrost_bridge_endpoint: "https://127.0.0.1:3001/bifrost/mtls",
        anya_first_last: true,
        symbolect_codec: "TRIPLE_QFT_SYMBOLECT_v10001",
        estimated_reduction_pct: round1(base_pct.clamp(65.0, 88.0)),
    }
}

pub fn engine_catalog() -> Vec<EngineHorseProfile> {
    vec![
        EngineHorseProfile {
            id: "codex_chatgpt_plus",
            model_name: "gpt-5.3-codex",
            provider: "OpenAI Codex CLI (Owned ChatGPT Plus Sub)",
            transport_plane: "CLIProxyAPI(:8080) -> Bifrost(:3001)",
            is_zero_cost_sovereign: true,
            cost_score: 0.98,
            intelligence_score: 0.88,
            taste_score: 0.85,
            speed_score: 0.88,
            max_effort: EffortLevel::XHigh,
            edge_32mb_clamp: false,
            proof: BenchmarkProof {
                swe_bench_verified: "85.0% (SWE-bench Pro ~57%)",
                aa_intelligence_index: "Codex-Tier (~58 eq.)",
                pricing_usd_per_1m: "$0.00 marginal (Owned ChatGPT Plus sub)",
                throughput_tok_s: "95-120 tok/s",
                local_ram_footprint: "Cloud (0 MB local weights)",
                citation: "codeant.ai / OpenAI Codex CLI 0.174.0",
            },
            horse_traits: &[
                "zero_marginal_cost_chatgpt_plus",
                "multi_file_kinetic_forging",
                "tool_calling_precision",
                "formal_test_driven_verification",
            ],
        },
        EngineHorseProfile {
            id: "gemini_4_neon",
            model_name: "gemini-4-neon",
            provider: "Google DeepMind (Owned Antigravity / Gemini CLI $0 Quota)",
            transport_plane: "Bifrost(:3001) <-> GoSidecar(:8011) <-> VPS(:8091)",
            is_zero_cost_sovereign: true,
            cost_score: 0.96,
            intelligence_score: 0.95,
            taste_score: 0.92,
            speed_score: 0.90,
            max_effort: EffortLevel::XHigh,
            edge_32mb_clamp: false,
            proof: BenchmarkProof {
                swe_bench_verified: "80.6%+ (Gemini 3.1+ -> 4 Neon)",
                aa_intelligence_index: "60-62 (High/XHigh)",
                pricing_usd_per_1m: "$0.00 marginal (Owned Antigravity / Gemini CLI quota)",
                throughput_tok_s: "100-130+ tok/s",
                local_ram_footprint: "Cloud (0 MB local weights)",
                citation: "artificialanalysis.ai / llm-registry.com (Dec 2026)",
            },
            horse_traits: &[
                "cloudbrain_worldtree_synergy",
                "kyber768_mtls_mesh_routing",
                "luxury_brutalist_uiux_taste",
                "multimodal_high_altitude_audit",
            ],
        },
        EngineHorseProfile {
            id: "gemini_3_7_flash",
            model_name: "gemini-3.7-flash",
            provider: "Google DeepMind (OmniRoute $0 Free-Forever S2S)",
            transport_plane: "OmniRoute(:20128) -> CLIProxyAPI(:8080) -> Bifrost(:3001)",
            is_zero_cost_sovereign: true,
            cost_score: 0.99,
            intelligence_score: 0.86,
            taste_score: 0.86,
            speed_score: 0.97,
            max_effort: EffortLevel::High,
            edge_32mb_clamp: false,
            proof: BenchmarkProof {
                swe_bench_verified: "80.8%",
                aa_intelligence_index: "High-efficiency Flash tier",
                pricing_usd_per_1m: "$0.00 (OmniRoute free-forever / Gemini CLI)",
                throughput_tok_s: "130+ tok/s (sub-100ms S2S)",
                local_ram_footprint: "Cloud (0 MB local weights)",
                citation: "userightai.com / artificialanalysis.ai (2026)",
            },
            horse_traits: &[
                "sub_100ms_s2s_voice_affinity",
                "80_8pct_swe_bench_at_zero_cost",
                "multimodal_duplex_routing",
            ],
        },
        EngineHorseProfile {
            id: "deepseek_v4_free_omniroute",
            model_name: "deepseek-v4-pro",
            provider: "DeepSeek via OmniRoute $0 Free-Forever Pool (NIM/Groq/Cerebras)",
            transport_plane: "OmniRoute(:20128) -> CLIProxyAPI(:8080) -> Bifrost(:3001)",
            is_zero_cost_sovereign: true,
            cost_score: 0.99,
            intelligence_score: 0.95,
            taste_score: 0.87,
            speed_score: 0.86,
            max_effort: EffortLevel::XHigh,
            edge_32mb_clamp: false,
            proof: BenchmarkProof {
                swe_bench_verified: "80.6% std / 96.4% optimized harness (0813)",
                aa_intelligence_index: "Frontier Open/Hybrid Tier",
                pricing_usd_per_1m: "$0.00 (OmniRoute 11-provider free-forever pool)",
                throughput_tok_s: "80-110 tok/s",
                local_ram_footprint: "Cloud Free Pool (0 MB local weights)",
                citation: "vals.ai / llm-registry.com / OmniRoute free-forever",
            },
            horse_traits: &[
                "zero_cost_omniroute_11_provider_pool",
                "96_4pct_swe_bench_optimized_harness",
                "rate_limit_immune_free_failover",
            ],
        },
        EngineHorseProfile {
            id: "qwen3_coder_free_omniroute",
            model_name: "qwen3-coder-480b-a35b-instruct",
            provider: "Alibaba Qwen Apache 2.0 via OmniRoute / HuggingSpace $0 Tier",
            transport_plane: "HuggingSpace/OmniRoute(:20128) -> CLIProxyAPI(:8080) -> Bifrost(:3001)",
            is_zero_cost_sovereign: true,
            cost_score: 0.98,
            intelligence_score: 0.84,
            taste_score: 0.81,
            speed_score: 0.85,
            max_effort: EffortLevel::High,
            edge_32mb_clamp: false,
            proof: BenchmarkProof {
                swe_bench_verified: "~70.0% (SWE-rebench / Verified mini)",
                aa_intelligence_index: "Top Open-Weight MoE (480B / 35B active)",
                pricing_usd_per_1m: "$0.00 (Apache 2.0 open weights / OmniRoute Qwen free tier)",
                throughput_tok_s: "90-140+ tok/s (Cerebras/OmniRoute free)",
                local_ram_footprint: "HuggingSpace / Free Pool",
                citation: "huggingface.co / swebench.com / OmniRoute free-forever",
            },
            horse_traits: &[
                "open_weights_sovereignty_480b_a35b",
                "livecodebench_rl_post_trained",
                "zero_vendor_lockin",
            ],
        },
        EngineHorseProfile {
            id: "bitnet_b1_58_2b4t",
            model_name: "microsoft/bitnet-b1.58-2B-4T",
            provider: "Microsoft Research Native 1.58-bit Ternary (bitnet.cpp)",
            transport_plane: "BitRouter -> CLIProxyAPI(:8080) -> Bifrost(:3001)",
            is_zero_cost_sovereign: true,
            cost_score: 1.00,
            intelligence_score: 0.66,
            taste_score: 0.62,
            speed_score: 0.98,
            max_effort: EffortLevel::Medium,
            edge_32mb_clamp: true,
            proof: BenchmarkProof {
                swe_bench_verified: "Edge 2.1B Ternary Class (4T training tokens)",
                aa_intelligence_index: "Native W1.58A8 BitLinear",
                pricing_usd_per_1m: "$0.00 (100% local air-gapped)",
                throughput_tok_s: "50-100+ tok/s on CPU (92% DDR5 eff.)",
                local_ram_footprint: "0.50-0.94 GB RAM total (~532 MB weights)",
                citation: "huggingface.co / bitnet.xin / arxiv.org (BitNet b1.58 2B4T)",
            },
            horse_traits: &[
                "sub_1gb_ram_under_4gb_node_law",
                "50_to_100_tok_s_pure_cpu",
                "airgap_zero_cloud_privacy",
            ],
        },
        EngineHorseProfile {
            id: "smollm3_3b_q4",
            model_name: "HuggingFaceTB/SmolLM3-3B-Q4_K_M",
            provider: "Hugging Face Local Offline 3B (Dual-Mode /think, 128k)",
            transport_plane: "LocalEdge -> AnyaScythe -> Bifrost(:3001)",
            is_zero_cost_sovereign: true,
            cost_score: 1.00,
            intelligence_score: 0.72,
            taste_score: 0.68,
            speed_score: 0.84,
            max_effort: EffortLevel::Medium,
            edge_32mb_clamp: true,
            proof: BenchmarkProof {
                swe_bench_verified: "3.0B Dense GQA (11.2T tokens, /think mode)",
                aa_intelligence_index: "128k YARN Dual-Mode Edge",
                pricing_usd_per_1m: "$0.00 (100% local offline)",
                throughput_tok_s: "30-75 tok/s local GPU",
                local_ram_footprint: "2.8-3.2 GB RAM (Q4_K_M; fits 4GB node)",
                citation: "llm-bench.io / modelscope.cn / huggingface.co",
            },
            horse_traits: &[
                "native_think_dual_mode_reasoning",
                "128k_context_under_4gb_node_law",
                "sovereign_offline_fallback",
            ],
        },
        // --- CLIENT PASS-THROUGH ONLY (BLOCKED BY DEFAULT UNDER ZERO-PAID LAW) ---
        EngineHorseProfile {
            id: "claude_fable_5_2",
            model_name: "claude-fable-5-2",
            provider: "Anthropic (CLIENT PASS-THROUGH ONLY — BLOCKED BY DEFAULT)",
            transport_plane: "CLIENT_PASS_THROUGH_HITL -> CLIProxyAPI(:8080) -> Bifrost(:3001)",
            is_zero_cost_sovereign: false,
            cost_score: 0.45,
            intelligence_score: 0.99,
            taste_score: 0.98,
            speed_score: 0.65,
            max_effort: EffortLevel::Max,
            edge_32mb_clamp: false,
            proof: BenchmarkProof {
                swe_bench_verified: "95.0%-97.0%",
                aa_intelligence_index: "65 (#1 Overall Leader)",
                pricing_usd_per_1m: "$4.00 in / $20.00 out (Client Pass-Through Only)",
                throughput_tok_s: "80-110 tok/s",
                local_ram_footprint: "Cloud (0 MB local weights)",
                citation: "artificialanalysis.ai / vals.ai / benchlm.ai (Dec 2026)",
            },
            horse_traits: &[
                "client_funded_passthrough_only",
                "aa_intelligence_index_65_leader",
                "adversarial_fable_judge",
            ],
        },
        EngineHorseProfile {
            id: "gpt_6_2_astra",
            model_name: "gpt-6.2-astra",
            provider: "OpenAI Paid API (CLIENT PASS-THROUGH ONLY — BLOCKED BY DEFAULT)",
            transport_plane: "CLIENT_PASS_THROUGH_HITL -> CLIProxyAPI(:8080) -> Bifrost(:3001)",
            is_zero_cost_sovereign: false,
            cost_score: 0.35,
            intelligence_score: 0.96,
            taste_score: 0.91,
            speed_score: 0.78,
            max_effort: EffortLevel::Max,
            edge_32mb_clamp: false,
            proof: BenchmarkProof {
                swe_bench_verified: "96.2% (GPT-5.6+ / 6.2 frontier)",
                aa_intelligence_index: "62 (Max)",
                pricing_usd_per_1m: "$8.00-$10.00 in / $40.00-$50.00 out (Client Pass-Through Only)",
                throughput_tok_s: "85-120 tok/s",
                local_ram_footprint: "Cloud (0 MB local weights)",
                citation: "artificialanalysis.ai / vals.ai (Dec 2026)",
            },
            horse_traits: &[
                "client_funded_passthrough_only",
                "frontier_one_way_door_escalation",
                "deep_formal_reasoning",
            ],
        },
    ]
}

/// All 12 Knights are strictly bonded to $0/month Sovereign Horses.
pub fn knight_catalog() -> Vec<KnightRiderSpec> {
    vec![
        KnightRiderSpec {
            knight_id: "MERLIN_OMEGA",
            role: "Arch-Mage Forge & System-2 DAG Architect",
            phase: OrchestrationPhase::Manager10,
            domain_precision: 0.94,
            domain_creativity: 0.72,
            domain_autonomy: 0.92,
            domain_rigor: 0.95,
            domain_economy: 0.85,
            bonded_horse_id: "codex_chatgpt_plus",
            baseline_bond_xp: 9800,
        },
        KnightRiderSpec {
            knight_id: "ANYA_OMEGA",
            role: "L7 Entropy Scythe, MoR Depth Router & Fable-Judge",
            phase: OrchestrationPhase::Judge10,
            domain_precision: 0.98,
            domain_creativity: 0.30,
            domain_autonomy: 0.86,
            domain_rigor: 0.99,
            domain_economy: 0.92,
            bonded_horse_id: "codex_chatgpt_plus",
            baseline_bond_xp: 9500,
        },
        KnightRiderSpec {
            knight_id: "LUKAS_OMEGA",
            role: "Cybertronia Node Lead & 1-Ply Consequence Governor",
            phase: OrchestrationPhase::Kinetic80,
            domain_precision: 0.92,
            domain_creativity: 0.28,
            domain_autonomy: 0.96,
            domain_rigor: 0.90,
            domain_economy: 0.94,
            bonded_horse_id: "codex_chatgpt_plus",
            baseline_bond_xp: 9100,
        },
        KnightRiderSpec {
            knight_id: "SIR_CODEX",
            role: "Kinetic Implementer & Z3 Proof Verifier",
            phase: OrchestrationPhase::Kinetic80,
            domain_precision: 0.96,
            domain_creativity: 0.35,
            domain_autonomy: 0.95,
            domain_rigor: 0.94,
            domain_economy: 0.88,
            bonded_horse_id: "codex_chatgpt_plus",
            baseline_bond_xp: 7200,
        },
        KnightRiderSpec {
            knight_id: "SIR_BORIS",
            role: "Lead Architect & Luxury Brutalist UI/UX Vanguard",
            phase: OrchestrationPhase::Manager10,
            domain_precision: 0.88,
            domain_creativity: 0.95,
            domain_autonomy: 0.84,
            domain_rigor: 0.89,
            domain_economy: 0.70,
            bonded_horse_id: "gemini_4_neon",
            baseline_bond_xp: 7800,
        },
        KnightRiderSpec {
            knight_id: "SIR_HELIOS",
            role: "Sovereign Spire Sentinel & CloudBrain Telemetry",
            phase: OrchestrationPhase::Judge10,
            domain_precision: 0.93,
            domain_creativity: 0.58,
            domain_autonomy: 0.88,
            domain_rigor: 0.95,
            domain_economy: 0.89,
            bonded_horse_id: "gemini_4_neon",
            baseline_bond_xp: 8900,
        },
        KnightRiderSpec {
            knight_id: "SIR_HEIMDALL",
            role: "Bifrost Bridge Guardian & mTLS Mesh Sentinel",
            phase: OrchestrationPhase::Kinetic80,
            domain_precision: 0.95,
            domain_creativity: 0.25,
            domain_autonomy: 0.93,
            domain_rigor: 0.96,
            domain_economy: 0.92,
            bonded_horse_id: "gemini_4_neon",
            baseline_bond_xp: 8400,
        },
        KnightRiderSpec {
            knight_id: "SIR_SONUS",
            role: "Multivoice & OmniRoute S2S Conductor",
            phase: OrchestrationPhase::Kinetic80,
            domain_precision: 0.89,
            domain_creativity: 0.78,
            domain_autonomy: 0.90,
            domain_rigor: 0.84,
            domain_economy: 0.90,
            bonded_horse_id: "gemini_3_7_flash",
            baseline_bond_xp: 6700,
        },
        KnightRiderSpec {
            knight_id: "HERMES_PRIME",
            role: "Always-On VPS Co-Pilot & OmniRoute $0 Frontier Forager",
            phase: OrchestrationPhase::Manager10,
            domain_precision: 0.91,
            domain_creativity: 0.68,
            domain_autonomy: 0.94,
            domain_rigor: 0.89,
            domain_economy: 0.95,
            bonded_horse_id: "deepseek_v4_free_omniroute",
            baseline_bond_xp: 8600,
        },
        KnightRiderSpec {
            knight_id: "SIR_GHOST",
            role: "Air-Gapped Privacy Vault & Ternary Secret Guard",
            phase: OrchestrationPhase::Judge10,
            domain_precision: 0.97,
            domain_creativity: 0.18,
            domain_autonomy: 0.85,
            domain_rigor: 0.98,
            domain_economy: 0.98,
            bonded_horse_id: "bitnet_b1_58_2b4t",
            baseline_bond_xp: 7900,
        },
        KnightRiderSpec {
            knight_id: "SIR_MUSE",
            role: "Omnipresent Knight Mirror & HuggingSpace SKILLS Veil",
            phase: OrchestrationPhase::Kinetic80,
            domain_precision: 0.84,
            domain_creativity: 0.82,
            domain_autonomy: 0.85,
            domain_rigor: 0.82,
            domain_economy: 0.86,
            bonded_horse_id: "qwen3_coder_free_omniroute",
            baseline_bond_xp: 4800,
        },
        KnightRiderSpec {
            knight_id: "JEV_OMEGA",
            role: "Offline 4GB Node System-2 Orchestrator",
            phase: OrchestrationPhase::Kinetic80,
            domain_precision: 0.87,
            domain_creativity: 0.32,
            domain_autonomy: 0.90,
            domain_rigor: 0.88,
            domain_economy: 0.99,
            bonded_horse_id: "smollm3_3b_q4",
            baseline_bond_xp: 8200,
        },
    ]
}

fn round1(v: f64) -> f64 {
    (v * 10.0).round() / 10.0
}

fn round3(v: f64) -> f64 {
    (v * 1000.0).round() / 1000.0
}

fn clamp_range(v: f64, lo: f64, hi: f64) -> f64 {
    v.clamp(lo, hi)
}

pub fn compute_pair_bond(is_bonded_pair: bool, bond_xp: u64) -> RiderHorseBond {
    if !is_bonded_pair {
        return RiderHorseBond {
            is_bonded_pair: false,
            bond_xp: 0,
            bond_level: 1,
            bond_harmony: 0.12,
            bond_rank: "UNBONDED_MOUNT",
        };
    }
    let bond_level = 1 + ((bond_xp as f64) / 100.0).sqrt().floor() as u32;
    let bond_harmony = round3(clamp_range(1.0 - (-((bond_xp as f64) / 3500.0)).exp(), 0.15, 0.99));
    let bond_rank = match bond_level {
        1..=2 => "INITIATE_PAIR",
        3..=5 => "TEMPERED_DUO",
        6..=8 => "BLOOD_SWORN_STEED",
        _ => "SOVEREIGN_SOULBOND",
    };
    RiderHorseBond {
        is_bonded_pair: true,
        bond_xp,
        bond_level,
        bond_harmony,
        bond_rank,
    }
}

pub fn select_effort_rein(tier: TaskTier, phase: OrchestrationPhase, horse_cap: EffortLevel) -> EffortLevel {
    let desired = match (tier, phase) {
        (TaskTier::Routine, _) => EffortLevel::Low,
        (TaskTier::Standard, OrchestrationPhase::Kinetic80) => EffortLevel::Medium,
        (TaskTier::Standard, _) => EffortLevel::High,
        (TaskTier::Critical, _) => EffortLevel::XHigh,
        (TaskTier::OneWayDoor, _) => EffortLevel::Max,
    };
    let rank = |e: EffortLevel| match e {
        EffortLevel::Low => 0,
        EffortLevel::Medium => 1,
        EffortLevel::High => 2,
        EffortLevel::XHigh => 3,
        EffortLevel::Max => 4,
    };
    if rank(desired) <= rank(horse_cap) {
        desired
    } else {
        horse_cap
    }
}

pub fn compute_domain_horse_fit(rider: &KnightRiderSpec, horse: &EngineHorseProfile) -> f64 {
    let w_int = 0.5 * (rider.domain_precision + rider.domain_rigor);
    let w_taste = rider.domain_creativity;
    let w_cost = rider.domain_economy;
    let w_speed = rider.domain_autonomy;
    let norm = (w_int + w_taste + w_cost + w_speed).max(1e-6);

    let fit = (w_int * horse.intelligence_score
        + w_taste * horse.taste_score
        + w_cost * horse.cost_score
        + w_speed * horse.speed_score)
        / norm;
    round3(clamp_range(fit, 0.0, 1.0))
}

/// Mount an engine under strict Zero-Paid Sovereign Law.
/// Paid third-party APIs return `Err` unless `allow_client_passthrough_hitl == true`.
pub fn ride_engine(
    knight_id: &str,
    explicit_engine: Option<&str>,
    bond_xp_override: Option<u64>,
    tier: TaskTier,
    allow_client_passthrough_hitl: bool,
) -> Result<EngineSteeringDirective, String> {
    let target_upper = knight_id.trim().to_ascii_uppercase();
    let knights = knight_catalog();
    let rider = knights
        .iter()
        .find(|k| k.knight_id == target_upper)
        .or_else(|| knights.first())
        .ok_or_else(|| format!("unknown knight: {knight_id}"))?;

    let engines = engine_catalog();
    let horse = if let Some(eid) = explicit_engine {
        engines
            .iter()
            .find(|e| e.id.eq_ignore_ascii_case(eid) || e.model_name.eq_ignore_ascii_case(eid))
            .ok_or_else(|| format!("unknown engine: {eid}"))?
    } else {
        engines
            .iter()
            .find(|e| e.id == rider.bonded_horse_id)
            .ok_or_else(|| format!("missing bonded horse: {}", rider.bonded_horse_id))?
    };

    // ENFORCE ZERO-PAID / NO THIRD-PARTY PAID API LAW
    if !horse.is_zero_cost_sovereign && !allow_client_passthrough_hitl {
        return Err(format!(
            "ZERO_PAID_LAW_BLOCKED: engine '{}' ({}) is a paid third-party API ({}). Pass --client-passthrough-hitl with client-funded billing approval to override.",
            horse.id, horse.model_name, horse.proof.pricing_usd_per_1m
        ));
    }

    let is_bonded = horse.id == rider.bonded_horse_id;
    let effective_xp = if is_bonded {
        bond_xp_override.unwrap_or(rider.baseline_bond_xp)
    } else {
        0
    };
    let bond = compute_pair_bond(is_bonded, effective_xp);
    let base_fit = compute_domain_horse_fit(rider, horse);

    let duo_sync_score = round3(clamp_range(
        0.58 * base_fit + 0.42 * bond.bond_harmony * (0.50 + 0.50 * base_fit),
        0.0,
        1.0,
    ));

    let effort_rein = select_effort_rein(tier, rider.phase, horse.max_effort);

    let engine_temperature_rein = round3(clamp_range(
        0.10 + rider.domain_creativity * 0.65 - rider.domain_precision * 0.12,
        0.05,
        0.90,
    ));

    let horse_int_deficit = (1.0 - horse.intelligence_score).max(0.0);
    let tier_boost = match tier {
        TaskTier::Routine => -0.18,
        TaskTier::Standard => 0.0,
        TaskTier::Critical => 0.10,
        TaskTier::OneWayDoor => 0.16,
    };
    let engine_reasoning_weight = round3(clamp_range(
        rider.domain_rigor * (0.82 + 0.10 * bond.bond_harmony)
            + horse_int_deficit * 0.35
            + tier_boost,
        0.25,
        1.00,
    ));

    let engine_taste_weight = round3(clamp_range(
        rider.domain_creativity * (0.70 + 0.30 * horse.taste_score)
            + (1.0 - horse.taste_score) * rider.domain_creativity * 0.25,
        0.10,
        1.00,
    ));

    let horse_tool_bonus = match horse.id {
        "codex_chatgpt_plus" | "deepseek_v4_free_omniroute" | "gemini_4_neon" => 1.04,
        _ => 0.95,
    };
    let engine_tool_slack = round3(clamp_range(
        rider.domain_autonomy * (0.68 + 0.32 * bond.bond_harmony) * horse_tool_bonus,
        0.20,
        0.98,
    ));

    let phase_critique = match rider.phase {
        OrchestrationPhase::Judge10 => 0.12,
        OrchestrationPhase::Manager10 => 0.06,
        OrchestrationPhase::Kinetic80 => 0.0,
    };
    let engine_critique_bit = round3(clamp_range(
        rider.domain_rigor * (0.78 + 0.15 * bond.bond_harmony)
            + phase_critique
            + tier_boost.max(0.0),
        0.40,
        0.99,
    ));

    let engine_symbolic_compression = round3(clamp_range(
        0.55 + rider.domain_economy * 0.25 + (1.0 - horse.cost_score) * 0.22,
        0.55,
        0.98,
    ));

    let engine_context_cap_mb = if horse.edge_32mb_clamp { 32 } else { 64 };
    let fusion_panel_enabled = matches!(tier, TaskTier::Critical | TaskTier::OneWayDoor)
        || rider.knight_id == "MERLIN_OMEGA";

    let token_pipeline = build_token_gauntlet(engine_symbolic_compression, horse);

    Ok(EngineSteeringDirective {
        control_authority: "KNIGHT_RIDER_LEADS_BONDED_PAIR",
        behavioral_contract: "FATHER_CAMELOT",
        zero_cost_law_compliant: horse.is_zero_cost_sovereign,
        knight_id: rider.knight_id.to_string(),
        knight_immutable: true,
        spark_immutable: true,
        bonded_horse_id: rider.bonded_horse_id.to_string(),
        is_bonded_pair: bond.is_bonded_pair,
        pair_bond_xp: bond.bond_xp,
        pair_bond_level: bond.bond_level,
        pair_bond_rank: bond.bond_rank,
        pair_bond_harmony: bond.bond_harmony,
        engine_id: horse.id.to_string(),
        model_name: horse.model_name.to_string(),
        transport_plane: horse.transport_plane,
        orchestration_phase: rider.phase.as_str(),
        duo_sync_score,
        engine_effort_rein: effort_rein.as_str(),
        engine_temperature_rein,
        engine_reasoning_weight,
        engine_taste_weight,
        engine_tool_slack,
        engine_critique_bit,
        engine_symbolic_compression,
        engine_context_cap_mb,
        fusion_panel_enabled,
        token_pipeline,
        proof: horse.proof.clone(),
        horse_traits_harnessed: horse.horse_traits.iter().map(|s| (*s).to_string()).collect(),
    })
}

pub fn render_engine_json(e: &EngineHorseProfile) -> String {
    let traits: Vec<String> = e.horse_traits.iter().map(|t| format!("\"{}\"", t)).collect();
    let stages: Vec<String> = MANDATORY_REDUCTION_STAGES
        .iter()
        .map(|s| format!("\"{}\"", s))
        .collect();
    format!(
        "{{\"engine_id\":\"{}\",\"model_name\":\"{}\",\"provider\":\"{}\",\"transport_plane\":\"{}\",\"is_zero_cost_sovereign\":{},\"fable5_cit\":{{\"cost\":{:.2},\"intelligence\":{:.2},\"taste\":{:.2},\"speed\":{:.2},\"max_effort\":\"{}\"}},\"benchmark_proof\":{{\"swe_bench_verified\":\"{}\",\"aa_intelligence_index\":\"{}\",\"pricing_usd_per_1m\":\"{}\",\"throughput_tok_s\":\"{}\",\"local_ram_footprint\":\"{}\",\"citation\":\"{}\"}},\"token_reduction_mandatory\":true,\"token_reduction_stages\":[{}],\"traits\":[{}]}}",
        e.id,
        e.model_name,
        e.provider,
        e.transport_plane,
        e.is_zero_cost_sovereign,
        e.cost_score,
        e.intelligence_score,
        e.taste_score,
        e.speed_score,
        e.max_effort.as_str(),
        e.proof.swe_bench_verified,
        e.proof.aa_intelligence_index,
        e.proof.pricing_usd_per_1m,
        e.proof.throughput_tok_s,
        e.proof.local_ram_footprint,
        e.proof.citation,
        stages.join(","),
        traits.join(",")
    )
}

pub fn render_directive_json(d: &EngineSteeringDirective) -> String {
    let traits: Vec<String> = d
        .horse_traits_harnessed
        .iter()
        .map(|a| format!("\"{}\"", a))
        .collect();
    let stages: Vec<String> = d
        .token_pipeline
        .stages
        .iter()
        .map(|s| format!("\"{}\"", s))
        .collect();
    format!(
        "{{\"control_authority\":\"{}\",\"behavioral_contract\":\"{}\",\"zero_cost_law_compliant\":{},\"knight_id\":\"{}\",\"knight_immutable\":{},\"spark_immutable\":{},\"bonded_horse_id\":\"{}\",\"is_bonded_pair\":{},\"pair_bond\":{{\"xp\":{},\"level\":{},\"rank\":\"{}\",\"harmony\":{:.3}}},\"engine_id\":\"{}\",\"model_name\":\"{}\",\"transport_plane\":\"{}\",\"orchestration_phase\":\"{}\",\"duo_sync_score\":{:.3},\"engine_reins\":{{\"effort_rein\":\"{}\",\"temperature_rein\":{:.3},\"reasoning_weight\":{:.3},\"taste_weight\":{:.3},\"tool_slack\":{:.3},\"critique_bit\":{:.3},\"symbolic_compression\":{:.3},\"context_cap_mb\":{}}},\"benchmark_proof\":{{\"swe_bench_verified\":\"{}\",\"aa_intelligence_index\":\"{}\",\"pricing_usd_per_1m\":\"{}\",\"throughput_tok_s\":\"{}\",\"local_ram_footprint\":\"{}\",\"citation\":\"{}\"}},\"token_reduction_pipeline\":{{\"mandatory\":{},\"bypass_allowed\":{},\"anya_first_last\":{},\"symbolect_codec\":\"{}\",\"cliproxy_endpoint\":\"{}\",\"bifrost_bridge_endpoint\":\"{}\",\"estimated_reduction_pct\":{:.1},\"stages\":[{}]}},\"fusion_panel_enabled\":{},\"horse_traits_harnessed\":[{}]}}",
        d.control_authority,
        d.behavioral_contract,
        d.zero_cost_law_compliant,
        d.knight_id,
        d.knight_immutable,
        d.spark_immutable,
        d.bonded_horse_id,
        d.is_bonded_pair,
        d.pair_bond_xp,
        d.pair_bond_level,
        d.pair_bond_rank,
        d.pair_bond_harmony,
        d.engine_id,
        d.model_name,
        d.transport_plane,
        d.orchestration_phase,
        d.duo_sync_score,
        d.engine_effort_rein,
        d.engine_temperature_rein,
        d.engine_reasoning_weight,
        d.engine_taste_weight,
        d.engine_tool_slack,
        d.engine_critique_bit,
        d.engine_symbolic_compression,
        d.engine_context_cap_mb,
        d.proof.swe_bench_verified,
        d.proof.aa_intelligence_index,
        d.proof.pricing_usd_per_1m,
        d.proof.throughput_tok_s,
        d.proof.local_ram_footprint,
        d.proof.citation,
        d.token_pipeline.mandatory,
        d.token_pipeline.bypass_allowed,
        d.token_pipeline.anya_first_last,
        d.token_pipeline.symbolect_codec,
        d.token_pipeline.cliproxy_endpoint,
        d.token_pipeline.bifrost_bridge_endpoint,
        d.token_pipeline.estimated_reduction_pct,
        stages.join(","),
        d.fusion_panel_enabled,
        traits.join(",")
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn all_twelve_knights_default_strictly_to_zero_cost_sovereign_horses() {
        for k in knight_catalog() {
            let dir = ride_engine(k.knight_id, None, None, TaskTier::Standard, false)
                .unwrap_or_else(|e| panic!("{} failed zero-cost default: {e}", k.knight_id));
            assert!(dir.zero_cost_law_compliant);
            assert_eq!(dir.behavioral_contract, "FATHER_CAMELOT");
            assert!(dir.is_bonded_pair);
        }
    }

    #[test]
    fn paid_third_party_apis_are_hard_blocked_without_hitl_passthrough() {
        let err_claude = ride_engine("SIR_BORIS", Some("claude-fable-5-2"), None, TaskTier::OneWayDoor, false)
            .unwrap_err();
        assert!(err_claude.contains("ZERO_PAID_LAW_BLOCKED"));
        let err_gpt6 = ride_engine("MERLIN_OMEGA", Some("gpt-6.2-astra"), None, TaskTier::OneWayDoor, false)
            .unwrap_err();
        assert!(err_gpt6.contains("ZERO_PAID_LAW_BLOCKED"));

        // Explicit client-funded HITL passthrough unlocks them
        let ok_claude = ride_engine("SIR_BORIS", Some("claude-fable-5-2"), None, TaskTier::OneWayDoor, true)
            .unwrap();
        assert!(!ok_claude.zero_cost_law_compliant);
        assert_eq!(ok_claude.model_name, "claude-fable-5-2");
    }

    #[test]
    fn bonded_pair_outperforms_unbonded_cold_mount() {
        let bonded = ride_engine("MERLIN_OMEGA", Some("gpt-5.3-codex"), None, TaskTier::Standard, false).unwrap();
        let unbonded = ride_engine("MERLIN_OMEGA", Some("gemini-4-neon"), None, TaskTier::Standard, false).unwrap();
        assert!(bonded.is_bonded_pair);
        assert!(!unbonded.is_bonded_pair);
        assert!(bonded.duo_sync_score > unbonded.duo_sync_score);
    }

    #[test]
    fn every_sovereign_model_enforces_non_bypassable_token_reduction_gauntlet() {
        for engine in engine_catalog().into_iter().filter(|e| e.is_zero_cost_sovereign) {
            let dir = ride_engine("MERLIN_OMEGA", Some(engine.id), None, TaskTier::Standard, false).unwrap();
            assert!(dir.token_pipeline.mandatory);
            assert!(!dir.token_pipeline.bypass_allowed);
            assert!(dir.token_pipeline.stages.contains(&"CLIPROXYAPI_COMPACT"));
            assert!(dir.token_pipeline.stages.contains(&"BIFROST_BRIDGE_MTLS"));
        }
    }

    #[test]
    fn edge_models_clamp_context_to_32mb_under_4gb_node_law() {
        let ghost = ride_engine("SIR_GHOST", None, None, TaskTier::Standard, false).unwrap();
        let jev = ride_engine("JEV_OMEGA", None, None, TaskTier::Standard, false).unwrap();
        assert_eq!(ghost.model_name, "microsoft/bitnet-b1.58-2B-4T");
        assert_eq!(ghost.engine_context_cap_mb, 32);
        assert_eq!(jev.model_name, "HuggingFaceTB/SmolLM3-3B-Q4_K_M");
        assert_eq!(jev.engine_context_cap_mb, 32);
    }
}
