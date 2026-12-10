// SPDX-License-Identifier: MIT
use camelot_merlin_harness::{
    engine_catalog, knight_catalog, render_directive_json, render_engine_json, ride_engine,
    TaskTier, MANDATORY_REDUCTION_STAGES,
};
use std::env;
use std::fs;
use std::path::PathBuf;
use std::process::ExitCode;

fn main() -> ExitCode {
    let args: Vec<String> = env::args().skip(1).collect();
    let mut knight_id: Option<String> = None;
    let mut engine_id: Option<String> = None;
    let mut bond_xp_override: Option<u64> = None;
    let mut tier = TaskTier::Standard;
    let mut allow_client_passthrough = false;
    let mut fleet_audit = false;
    let mut list_stable = false;
    let mut write_out: Option<PathBuf> = None;

    let mut i = 0;
    while i < args.len() {
        match args[i].as_str() {
            "--audit" | "--ride" if i + 1 < args.len() => {
                knight_id = Some(args[i + 1].clone());
                i += 2;
            }
            "--engine" | "--horse" if i + 1 < args.len() => {
                engine_id = Some(args[i + 1].clone());
                i += 2;
            }
            "--xp" | "--bond-xp" if i + 1 < args.len() => {
                bond_xp_override = args[i + 1].parse::<u64>().ok();
                i += 2;
            }
            "--tier" if i + 1 < args.len() => {
                tier = TaskTier::parse(&args[i + 1]);
                i += 2;
            }
            "--client-passthrough-hitl" => {
                allow_client_passthrough = true;
                i += 1;
            }
            "--fleet-audit" => {
                fleet_audit = true;
                i += 1;
            }
            "--stable" => {
                list_stable = true;
                i += 1;
            }
            "--write" if i + 1 < args.len() => {
                write_out = Some(PathBuf::from(&args[i + 1]));
                i += 2;
            }
            "--help" | "-h" => {
                println!("camelot-merlin-harness [--ride <KNIGHT> [--horse <ENGINE>] [--bond-xp <N>] [--tier routine|standard|critical|one_way_door] [--client-passthrough-hitl]] [--stable] [--fleet-audit [--write <PATH>]]");
                return ExitCode::SUCCESS;
            }
            _ => i += 1,
        }
    }

    if list_stable {
        let horses: Vec<String> = engine_catalog().iter().map(render_engine_json).collect();
        println!(
            "{{\"schema\":\"camelot.engine_stable.v4\",\"zero_cost_law_enforced\":true,\"engines_count\":{},\"mandatory_token_reduction\":true,\"engines\":[{}]}}",
            horses.len(),
            horses.join(",")
        );
        return ExitCode::SUCCESS;
    }

    if fleet_audit || knight_id.is_none() {
        let items: Vec<String> = knight_catalog()
            .iter()
            .filter_map(|k| {
                ride_engine(
                    k.knight_id,
                    engine_id.as_deref(),
                    bond_xp_override,
                    tier,
                    allow_client_passthrough,
                )
                .ok()
            })
            .map(|d| render_directive_json(&d))
            .collect();
        let stages: Vec<String> = MANDATORY_REDUCTION_STAGES
            .iter()
            .map(|s| format!("\"{}\"", s))
            .collect();
        let payload = format!(
            "{{\"schema\":\"camelot.merlin_zero_paid_bonded_harness.v5\",\"control_authority\":\"KNIGHT_RIDER_LEADS_BONDED_PAIR\",\"behavioral_contract\":\"FATHER_CAMELOT\",\"zero_cost_sovereign_only\":{},\"merlin_primary_horse\":\"codex_chatgpt_plus\",\"fable5_notebook_uuid\":\"af680369-825c-4b50-9ed9-c9c3b29af0b9\",\"engines_in_stable\":{},\"mandatory_token_reduction_stages\":[{}],\"knights_audited\":{},\"directives\":[{}]}}\n",
            !allow_client_passthrough,
            engine_catalog().len(),
            stages.join(","),
            items.len(),
            items.join(",")
        );
        if let Some(path) = write_out {
            if let Some(parent) = path.parent() {
                let _ = fs::create_dir_all(parent);
            }
            if let Err(e) = fs::write(&path, &payload) {
                eprintln!("failed to write {}: {e}", path.display());
                return ExitCode::FAILURE;
            }
        }
        print!("{payload}");
        return ExitCode::SUCCESS;
    }

    let k = knight_id.unwrap();
    match ride_engine(
        &k,
        engine_id.as_deref(),
        bond_xp_override,
        tier,
        allow_client_passthrough,
    ) {
        Ok(d) => {
            println!("{}", render_directive_json(&d));
            ExitCode::SUCCESS
        }
        Err(msg) => {
            eprintln!("{msg}");
            ExitCode::FAILURE
        }
    }
}
