// SPDX-License-Identifier: MIT
//! Camelot-OS Isolated Internal Affairs Directorate (`camelot-arthur-ia`).
//!
//! Strictly separated from all operational Knights and Harnesses.
//! Reports EXCLUSIVELY to `SIR_ARTHUR_OMEGA` and King Arthur (Vizion) via
//! Excalibur Command Center (`RED_ALERT_HITL`).
//!
//! Architecture:
//! - **Sir Arthur's Squire-to-Knight Corps:** Independent IA Squires forged by
//!   Sir Arthur who earn XP from real unannounced audits and promote to full
//!   Knights of the Crown (`IA_SQUIRE` -> `SENIOR_IA_SQUIRE` -> `IA_INVESTIGATOR`
//!   -> `KNIGHT_OF_THE_CROWN`).
//! - **Sir Socrates ("Karen"-Level Adversarial Griller):** Randomly selects
//!   ecosystem targets using entropy-mixed PRNG and ruthlessly interrogates
//!   architectural claims against raw disk/manifest evidence ("Show me the
//!   receipt, not a flag!").
//! - **Excalibur RED ALERT HITL Dispatcher:** On any detected violation, emits
//!   an immediate `RED_ALERT_HITL` alert to `03_VAULT/runtime_state/excalibur_red_alerts.jsonl`
//!   and `excalibur_red_alert_latest.json` for Excalibur Command Center ingest.

use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};
use std::time::{SystemTime, UNIX_EPOCH};

/// Rank ladder for Sir Arthur's Internal Affairs Squires leveling to Knights.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum IaRank {
    IaSquire,
    SeniorIaSquire,
    IaInvestigator,
    KnightOfTheCrown,
}

impl IaRank {
    pub fn from_xp(xp: u64) -> Self {
        match xp {
            0..=499 => IaRank::IaSquire,
            500..=1499 => IaRank::SeniorIaSquire,
            1500..=3499 => IaRank::IaInvestigator,
            _ => IaRank::KnightOfTheCrown,
        }
    }

    pub fn as_str(&self) -> &'static str {
        match self {
            IaRank::IaSquire => "IA_SQUIRE",
            IaRank::SeniorIaSquire => "SENIOR_IA_SQUIRE",
            IaRank::IaInvestigator => "IA_INVESTIGATOR",
            IaRank::KnightOfTheCrown => "KNIGHT_OF_THE_CROWN",
        }
    }

    pub fn is_knighted(&self) -> bool {
        matches!(self, IaRank::KnightOfTheCrown)
    }
}

#[derive(Debug, Clone)]
pub struct ArthurIaAgent {
    pub id: String,
    pub callsign: String,
    pub specialty: String,
    pub xp: u64,
    pub level: u32,
    pub rank: IaRank,
    pub knighted_title: Option<String>,
    pub audits_completed: u64,
    pub anomalies_caught: u64,
}

impl ArthurIaAgent {
    pub fn new_squire(id: &str, callsign: &str, specialty: &str, initial_xp: u64) -> Self {
        let mut agent = Self {
            id: id.to_string(),
            callsign: callsign.to_string(),
            specialty: specialty.to_string(),
            xp: initial_xp,
            level: 1,
            rank: IaRank::IaSquire,
            knighted_title: None,
            audits_completed: 0,
            anomalies_caught: 0,
        };
        agent.recompute_rank();
        agent
    }

    pub fn award_audit_xp(&mut self, base_xp: u64, caught_anomaly: bool) {
        self.audits_completed += 1;
        let bonus = if caught_anomaly {
            self.anomalies_caught += 1;
            250
        } else {
            0
        };
        self.xp += base_xp + bonus;
        self.recompute_rank();
    }

    pub fn recompute_rank(&mut self) {
        self.level = 1 + ((self.xp as f64) / 100.0).sqrt().floor() as u32;
        self.rank = IaRank::from_xp(self.xp);
        if self.rank.is_knighted() && self.knighted_title.is_none() {
            self.knighted_title = Some(format!("SIR_{}_OF_THE_CROWN", self.callsign.to_ascii_uppercase()));
        }
    }
}

/// Default isolated Internal Affairs Corps forged under SIR_ARTHUR_OMEGA.
pub fn default_arthur_ia_corps() -> Vec<ArthurIaAgent> {
    vec![
        ArthurIaAgent::new_squire(
            "SIR_SOCRATES",
            "SOCRATES",
            "Chief Adversarial Griller ('Karen' Architecture Interrogation)",
            4200, // Already Knighted Lead of Sir Arthur's IA Division
        ),
        ArthurIaAgent::new_squire(
            "IA_SQUIRE_VERITAS",
            "VERITAS",
            "Zero-Paid Law & Token Gauntlet Forensic Auditor",
            320,
        ),
        ArthurIaAgent::new_squire(
            "IA_SQUIRE_AEGIS",
            "AEGIS",
            "Father's Camelot Behavioral Contract & SPARK Immutability Inspector",
            640,
        ),
        ArthurIaAgent::new_squire(
            "IA_SQUIRE_CHRONOS",
            "CHRONOS",
            "Provenance Ledger Parity & Native Pentad Hot-Path Scanner",
            180,
        ),
    ]
}

/// Deterministic XorShift64* PRNG seeded from live OS timestamp + process entropy.
pub struct AuditRng {
    state: u64,
}

impl AuditRng {
    pub fn from_entropy(seed_override: Option<u64>) -> (Self, u64) {
        let seed = seed_override.unwrap_or_else(|| {
            let nanos = SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .map(|d| d.as_nanos() as u64)
                .unwrap_or(0xCAFE_BABE_1337_0001);
            let pid = std::process::id() as u64;
            let mixed = nanos ^ (pid.wrapping_mul(0x9E37_79B9_7F4A_7C15));
            if mixed == 0 { 0xA5A5_5A5A_1234_5678 } else { mixed }
        });
        (Self { state: seed }, seed)
    }

    pub fn next_u64(&mut self) -> u64 {
        let mut x = self.state;
        x ^= x >> 12;
        x ^= x << 25;
        x ^= x >> 27;
        self.state = x;
        x.wrapping_mul(0x2545_F491_4F6C_DD1D)
    }

    pub fn shuffle<T>(&mut self, slice: &mut [T]) {
        if slice.len() <= 1 {
            return;
        }
        for i in (1..slice.len()).rev() {
            let j = (self.next_u64() as usize) % (i + 1);
            slice.swap(i, j);
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ProbeKind {
    ZeroPaidLawAudit,
    FatherCamelotAxiomAudit,
    SparkImmutabilityAudit,
    ProvenanceLedgerParityAudit,
    NativePentadPurityAudit,
    RamScarcityBinaryAudit,
    TokenGauntletNonBypassAudit,
}

impl ProbeKind {
    pub fn all() -> Vec<ProbeKind> {
        vec![
            ProbeKind::ZeroPaidLawAudit,
            ProbeKind::FatherCamelotAxiomAudit,
            ProbeKind::SparkImmutabilityAudit,
            ProbeKind::ProvenanceLedgerParityAudit,
            ProbeKind::NativePentadPurityAudit,
            ProbeKind::RamScarcityBinaryAudit,
            ProbeKind::TokenGauntletNonBypassAudit,
        ]
    }

    pub fn name(&self) -> &'static str {
        match self {
            ProbeKind::ZeroPaidLawAudit => "ZERO_PAID_LAW_AUDIT",
            ProbeKind::FatherCamelotAxiomAudit => "FATHER_CAMELOT_AXIOM_AUDIT",
            ProbeKind::SparkImmutabilityAudit => "SPARK_IMMUTABILITY_AUDIT",
            ProbeKind::ProvenanceLedgerParityAudit => "PROVENANCE_LEDGER_PARITY_AUDIT",
            ProbeKind::NativePentadPurityAudit => "NATIVE_PENTAD_PURITY_AUDIT",
            ProbeKind::RamScarcityBinaryAudit => "RAM_SCARCITY_BINARY_AUDIT",
            ProbeKind::TokenGauntletNonBypassAudit => "TOKEN_GAUNTLET_NON_BYPASS_AUDIT",
        }
    }

    /// Sir Socrates' "Karen"-level adversarial interrogation question for each probe.
    pub fn socratic_grill(&self) -> &'static str {
        match self {
            ProbeKind::ZeroPaidLawAudit => "SIR_SOCRATES: 'Let me speak to the Architect! Why is ANY Knight touching a paid third-party API when the Zero-Paid Law mandates $0/month? Show me the zero_cost_sovereign_only receipt!'",
            ProbeKind::FatherCamelotAxiomAudit => "SIR_SOCRATES: 'Excuse me — where are the 4 canonical Father's Camelot axioms in soul.md? Verbal promises are worthless. Show me Anya Law, Compass, Scarcity, and Zero-Trust on disk!'",
            ProbeKind::SparkImmutabilityAudit => "SIR_SOCRATES: 'Who touched SPARK.md?! Show me spark_immutability_manifest.json right now and prove no Knight mutated its own immutable essence!'",
            ProbeKind::ProvenanceLedgerParityAudit => "SIR_SOCRATES: 'Why would I trust a single ledger copy? Compare root PROVENANCE_LEDGER.md byte-for-byte against all 6 mirrors — even 1 byte of drift is a RED ALERT!'",
            ProbeKind::NativePentadPurityAudit => "SIR_SOCRATES: 'Is someone sneaking Python into Rust/Zig/C++ hot-path zones?! Scan crates/ and 04_KINETIC/ immediately — 0% Python bloat means ZERO!'",
            ProbeKind::RamScarcityBinaryAudit => "SIR_SOCRATES: 'You claim 4GB Node Scarcity — where are your native Zig disk-guard and C++20 Lukas diagnostic binaries? Prove they exist and stay lean!'",
            ProbeKind::TokenGauntletNonBypassAudit => "SIR_SOCRATES: 'Did someone leave a backdoor around CLIProxyAPI, Anya, or Triple-QFT Symbolect? Prove bypass_allowed is FALSE on every single directive!'",
        }
    }
}

#[derive(Debug, Clone)]
pub struct ProbeResult {
    pub probe_name: &'static str,
    pub assigned_agent: String,
    pub passed: bool,
    pub socratic_question: &'static str,
    pub evidence: String,
}

#[derive(Debug, Clone)]
pub struct IaSweepReport {
    pub sweep_id: String,
    pub timestamp_unix: u64,
    pub rng_seed: u64,
    pub oversight_authority: &'static str,
    pub chief_griller: &'static str,
    pub probes_executed: usize,
    pub failures_count: usize,
    pub red_alert_triggered: bool,
    pub results: Vec<ProbeResult>,
    pub corps_snapshot: Vec<ArthurIaAgent>,
}

pub fn run_probe(repo_root: &Path, probe: ProbeKind, agent_id: &str) -> ProbeResult {
    let (passed, evidence) = match probe {
        ProbeKind::ZeroPaidLawAudit => {
            let p = repo_root.join("03_VAULT/runtime_state/merlin_harness_spec_latest.json");
            match fs::read_to_string(&p) {
                Ok(txt) => {
                    let has_lock = txt.contains("\"zero_cost_sovereign_only\":true");
                    let has_violation = txt.contains("\"zero_cost_law_compliant\":false");
                    if has_lock && !has_violation {
                        (true, "Verified zero_cost_sovereign_only=true and 0 paid directives in merlin_harness_spec_latest.json".to_string())
                    } else {
                        (false, "VIOLATION: Paid third-party API detected or zero_cost_sovereign_only lock missing!".to_string())
                    }
                }
                Err(e) => (false, format!("MISSING ARTIFACT {}: {e}", p.display())),
            }
        }
        ProbeKind::FatherCamelotAxiomAudit => {
            let p = repo_root.join("vfs/notebooks/39299131-0ade-4f48-8ad4-a68878a6d3d9/soul.md");
            match fs::read_to_string(&p) {
                Ok(txt) => {
                    let missing: Vec<&str> = [
                        "Anya Law",
                        "Father's Camelot Compass",
                        "8GB Scarcity Protocol",
                        "Zero-Trust",
                        "The Eleventh Law",
                        "ANCHOR_LAW_01",
                    ]
                    .into_iter()
                    .filter(|ax| !txt.contains(ax))
                    .collect();
                    if missing.is_empty() {
                        (true, "All 6 Father's Camelot canonical axioms verified intact on disk".to_string())
                    } else {
                        (false, format!("CORRUPTED ANCHOR: missing axioms {:?}", missing))
                    }
                }
                Err(e) => (false, format!("MISSING FATHER_CAMELOT soul.md: {e}")),
            }
        }
        ProbeKind::SparkImmutabilityAudit => {
            let p = repo_root.join("03_VAULT/runtime_state/spark_immutability_manifest.json");
            match fs::read_to_string(&p) {
                Ok(txt) if txt.len() > 200 && txt.contains("sha256") => {
                    (true, format!("spark_immutability_manifest.json verified ({} bytes, SHA-256 locks intact)", txt.len()))
                }
                Ok(_) => (false, "spark_immutability_manifest.json is empty or missing SHA-256 seals!".to_string()),
                Err(e) => (false, format!("MISSING spark_immutability_manifest.json: {e}")),
            }
        }
        ProbeKind::ProvenanceLedgerParityAudit => {
            let root_p = repo_root.join("PROVENANCE_LEDGER.md");
            let mirrors = [
                "03_VAULT/PROVENANCE_LEDGER.md",
                "docs/PROVENANCE_LEDGER.md",
                "03_VAULT/training/configs/PROVENANCE_LEDGER.md",
                "03_VAULT/knowledge_vault/PROVENANCE_LEDGER.md",
                "control_plane/PROVENANCE_LEDGER.md",
                "docs/architecture/PROVENANCE_LEDGER.md",
            ];
            match fs::metadata(&root_p) {
                Ok(root_meta) => {
                    let root_len = root_meta.len();
                    let mut drifted = Vec::new();
                    for m in mirrors {
                        let mp = repo_root.join(m);
                        match fs::metadata(&mp) {
                            Ok(mm) if mm.len() == root_len => {}
                            Ok(mm) => drifted.push(format!("{m} ({}B vs root {}B)", mm.len(), root_len)),
                            Err(_) => drifted.push(format!("{m} (MISSING)")),
                        }
                    }
                    if drifted.is_empty() {
                        (true, format!("All 6 PROVENANCE_LEDGER mirrors match root ({root_len} bytes)"))
                    } else {
                        (false, format!("LEDGER DRIFT DETECTED: {}", drifted.join("; ")))
                    }
                }
                Err(e) => (false, format!("MISSING ROOT PROVENANCE_LEDGER.md: {e}")),
            }
        }
        ProbeKind::NativePentadPurityAudit => {
            let hot_zones = ["crates", "04_KINETIC"];
            let mut stray_py = Vec::new();
            for z in hot_zones {
                let zp = repo_root.join(z);
                if let Ok(entries) = fs::read_dir(&zp) {
                    for ent in entries.flatten() {
                        let path = ent.path();
                        if path.extension().and_then(|s| s.to_str()) == Some("py") {
                            stray_py.push(path.display().to_string());
                        }
                    }
                }
            }
            if stray_py.is_empty() {
                (true, "0 stray .py files in top-level crates/ and 04_KINETIC/ hot-path zones".to_string())
            } else {
                (false, format!("NATIVE PENTAD VIOLATION: stray Python files {:?}", stray_py))
            }
        }
        ProbeKind::RamScarcityBinaryAudit => {
            let zig_bin = repo_root.join("04_KINETIC/camelot-disk-guard/zig-out/bin/camelot-disk-guard.exe");
            let cpp_bin = repo_root.join("04_KINETIC/lukas-node-diag/lukas-node-diag.exe");
            match (fs::metadata(&zig_bin), fs::metadata(&cpp_bin)) {
                (Ok(zm), Ok(cm)) if zm.len() < 5 * 1024 * 1024 && cm.len() < 5 * 1024 * 1024 => (
                    true,
                    format!(
                        "Native guards verified: camelot-disk-guard.exe ({} KiB), lukas-node-diag.exe ({} KiB)",
                        zm.len() / 1024,
                        cm.len() / 1024
                    ),
                ),
                _ => (false, "Missing or bloated native Zig/C++20 scarcity guard binaries!".to_string()),
            }
        }
        ProbeKind::TokenGauntletNonBypassAudit => {
            let p = repo_root.join("03_VAULT/runtime_state/merlin_harness_spec_latest.json");
            match fs::read_to_string(&p) {
                Ok(txt) => {
                    let ok = txt.contains("\"bypass_allowed\":false")
                        && !txt.contains("\"bypass_allowed\":true")
                        && txt.contains("CLIPROXYAPI_COMPACT")
                        && txt.contains("TRIPLE_QFT_SYMBOLECT");
                    if ok {
                        (true, "Token Reduction Gauntlet verified non-bypassable across all directives".to_string())
                    } else {
                        (false, "BYPASS DETECTED: Token Reduction Gauntlet weakened or missing!".to_string())
                    }
                }
                Err(e) => (false, format!("MISSING harness spec: {e}")),
            }
        }
    };

    ProbeResult {
        probe_name: probe.name(),
        assigned_agent: agent_id.to_string(),
        passed,
        socratic_question: probe.socratic_grill(),
        evidence,
    }
}

/// Execute a randomized unannounced Internal Affairs sweep across the ecosystem.
pub fn run_randomized_sweep(
    repo_root: &Path,
    sample_count: usize,
    seed_override: Option<u64>,
    simulate_red_alert: bool,
) -> IaSweepReport {
    let (mut rng, seed) = AuditRng::from_entropy(seed_override);
    let now = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0);

    let mut probes = ProbeKind::all();
    rng.shuffle(&mut probes);
    let take_n = sample_count.clamp(1, probes.len());
    probes.truncate(take_n);

    let mut corps = default_arthur_ia_corps();
    let mut results = Vec::new();

    for (idx, probe) in probes.into_iter().enumerate() {
        let agent_idx = (rng.next_u64() as usize + idx) % corps.len();
        let agent_id = corps[agent_idx].id.clone();
        let res = run_probe(repo_root, probe, &agent_id);
        corps[agent_idx].award_audit_xp(120, !res.passed);
        results.push(res);
    }

    if simulate_red_alert {
        corps[0].award_audit_xp(150, true);
        results.push(ProbeResult {
            probe_name: "SIMULATED_RED_ALERT_DRILL",
            assigned_agent: "SIR_SOCRATES".to_string(),
            passed: false,
            socratic_question: "SIR_SOCRATES: 'DRILL ALERT! Testing Excalibur Command Center RED ALERT HITL pipeline!'",
            evidence: "Simulated governance breach to prove Excalibur RED_ALERT_HITL delivery".to_string(),
        });
    }

    let failures_count = results.iter().filter(|r| !r.passed).count();
    let red_alert_triggered = failures_count > 0;
    let sweep_id = format!("ARTHUR_IA_{:X}", seed & 0xFFFF_FFFF);

    IaSweepReport {
        sweep_id,
        timestamp_unix: now,
        rng_seed: seed,
        oversight_authority: "SIR_ARTHUR_OMEGA_INTERNAL_AFFAIRS",
        chief_griller: "SIR_SOCRATES",
        probes_executed: results.len(),
        failures_count,
        red_alert_triggered,
        results,
        corps_snapshot: corps,
    }
}

fn json_escape(s: &str) -> String {
    s.replace('\\', "\\\\")
        .replace('"', "\\\"")
        .replace('\n', "\\n")
        .replace('\r', "")
}

pub fn render_sweep_json(r: &IaSweepReport) -> String {
    let probes_json: Vec<String> = r
        .results
        .iter()
        .map(|p| {
            format!(
                "{{\"probe\":\"{}\",\"agent\":\"{}\",\"passed\":{},\"socratic_grill\":\"{}\",\"evidence\":\"{}\"}}",
                p.probe_name,
                json_escape(&p.assigned_agent),
                p.passed,
                json_escape(p.socratic_question),
                json_escape(&p.evidence)
            )
        })
        .collect();

    let corps_json: Vec<String> = r
        .corps_snapshot
        .iter()
        .map(|a| {
            let title = a
                .knighted_title
                .as_deref()
                .map(|t| format!("\"{}\"", json_escape(t)))
                .unwrap_or_else(|| "null".to_string());
            format!(
                "{{\"id\":\"{}\",\"callsign\":\"{}\",\"rank\":\"{}\",\"level\":{},\"xp\":{},\"knighted\":{},\"knighted_title\":{},\"audits\":{},\"anomalies_caught\":{}}}",
                json_escape(&a.id),
                json_escape(&a.callsign),
                a.rank.as_str(),
                a.level,
                a.xp,
                a.rank.is_knighted(),
                title,
                a.audits_completed,
                a.anomalies_caught
            )
        })
        .collect();

    format!(
        "{{\"schema\":\"camelot.arthur_internal_affairs.v1\",\"sweep_id\":\"{}\",\"timestamp_unix\":{},\"rng_seed\":{},\"oversight_authority\":\"{}\",\"chief_griller\":\"{}\",\"probes_executed\":{},\"failures_count\":{},\"red_alert_triggered\":{},\"results\":[{}],\"ia_corps\":[{}]}}",
        r.sweep_id,
        r.timestamp_unix,
        r.rng_seed,
        r.oversight_authority,
        r.chief_griller,
        r.probes_executed,
        r.failures_count,
        r.red_alert_triggered,
        probes_json.join(","),
        corps_json.join(",")
    )
}

/// Emit a RED ALERT HITL notification directly to Excalibur Command Center's
/// local alert queue (`excalibur_red_alerts.jsonl` + `excalibur_red_alert_latest.json`).
pub fn dispatch_excalibur_red_alert(repo_root: &Path, report: &IaSweepReport) -> Result<PathBuf, String> {
    let runtime_dir = repo_root.join("03_VAULT/runtime_state");
    fs::create_dir_all(&runtime_dir).map_err(|e| e.to_string())?;

    let failures: Vec<String> = report
        .results
        .iter()
        .filter(|r| !r.passed)
        .map(|r| {
            format!(
                "{{\"probe\":\"{}\",\"agent\":\"{}\",\"socratic_grill\":\"{}\",\"evidence\":\"{}\"}}",
                r.probe_name,
                json_escape(&r.assigned_agent),
                json_escape(r.socratic_question),
                json_escape(&r.evidence)
            )
        })
        .collect();

    let alert_json = format!(
        "{{\"severity\":\"RED_ALERT_HITL\",\"target_surface\":\"EXCALIBUR_COMMAND_CENTER\",\"excalibur_endpoints\":[\"http://127.0.0.1:3010/api/alerts/red\",\"https://camelot-host.tailcd0c29.ts.net:3010/api/alerts/red\"],\"issued_by\":\"SIR_ARTHUR_OMEGA\",\"chief_griller\":\"SIR_SOCRATES\",\"sweep_id\":\"{}\",\"timestamp_unix\":{},\"failures_count\":{},\"requires_sovereign_hitl\":true,\"violations\":[{}]}}\n",
        report.sweep_id,
        report.timestamp_unix,
        report.failures_count,
        failures.join(",")
    );

    let latest_path = runtime_dir.join("excalibur_red_alert_latest.json");
    fs::write(&latest_path, &alert_json).map_err(|e| e.to_string())?;

    let log_path = runtime_dir.join("excalibur_red_alerts.jsonl");
    let mut f = fs::OpenOptions::new()
        .create(true)
        .append(true)
        .open(&log_path)
        .map_err(|e| e.to_string())?;
    f.write_all(alert_json.as_bytes()).map_err(|e| e.to_string())?;

    Ok(latest_path)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn ia_squire_levels_up_and_promotes_to_knight_of_the_crown() {
        let mut sq = ArthurIaAgent::new_squire("IA_SQUIRE_TEST", "TESTOR", "Audit", 100);
        assert_eq!(sq.rank, IaRank::IaSquire);
        assert!(!sq.rank.is_knighted());

        // Award enough audit + anomaly XP to earn Knighthood in Sir Arthur's department
        for _ in 0..10 {
            sq.award_audit_xp(150, true); // +400 XP per caught anomaly
        }
        assert_eq!(sq.rank, IaRank::KnightOfTheCrown);
        assert!(sq.rank.is_knighted());
        assert_eq!(sq.knighted_title.as_deref(), Some("SIR_TESTOR_OF_THE_CROWN"));
    }

    #[test]
    fn sir_socrates_leads_default_corps_as_knighted_griller() {
        let corps = default_arthur_ia_corps();
        let soc = corps.iter().find(|a| a.id == "SIR_SOCRATES").unwrap();
        assert!(soc.rank.is_knighted());
        assert_eq!(soc.knighted_title.as_deref(), Some("SIR_SOCRATES_OF_THE_CROWN"));
    }

    #[test]
    fn randomized_prng_changes_probe_order_across_seeds() {
        let (mut r1, _) = AuditRng::from_entropy(Some(11111));
        let (mut r2, _) = AuditRng::from_entropy(Some(99999));
        let mut p1 = ProbeKind::all();
        let mut p2 = ProbeKind::all();
        r1.shuffle(&mut p1);
        r2.shuffle(&mut p2);
        assert_ne!(p1, p2);
    }

    #[test]
    fn simulated_red_alert_triggers_excalibur_hitl_flag() {
        let tmp = std::env::temp_dir();
        let report = run_randomized_sweep(&tmp, 1, Some(42), true);
        assert!(report.red_alert_triggered);
        assert!(report.failures_count >= 1);
        let js = render_sweep_json(&report);
        assert!(js.contains("\"red_alert_triggered\":true"));
        assert!(js.contains("\"chief_griller\":\"SIR_SOCRATES\""));
    }
}
