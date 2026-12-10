//! CLI entrypoint for `camelot-grimoire-dag`.
//!
//! Usage:
//!   camelot-grimoire-dag --ingress "<prompt>" [--knight <id>] [--harness <claude|codex|pi|acp>] [--tier <node_4gb|server_8gb>]
//!   camelot-grimoire-dag --egress "<text>"
//!   camelot-grimoire-dag --bootstrap-dag

use std::env;
use std::process;

use camelot_grimoire_dag::{
    bootstrap_prompt_dag, compile_polymorphic_dag, json_escape, verify_egress, HarnessProtocol,
    RamTier,
};

enum Mode {
    Ingress {
        prompt: String,
        knight: String,
        harness: HarnessProtocol,
        tier: RamTier,
    },
    Egress {
        text: String,
    },
    BootstrapDag,
}

fn print_usage() {
    eprintln!(
        "camelot-grimoire-dag — Grimoire-OS + Titan-OS Polymorphic Prompt DAG CLI\n\n\
         USAGE:\n\
         \tcamelot-grimoire-dag --ingress \"<prompt>\" [--knight <id>] [--harness <claude|codex|pi|acp>] [--tier <node_4gb|server_8gb>]\n\
         \tcamelot-grimoire-dag --egress \"<text>\"\n\
         \tcamelot-grimoire-dag --bootstrap-dag\n"
    );
}

fn parse_args(args: &[String]) -> Result<Mode, String> {
    if args.is_empty() {
        return Err("Missing required flag: --ingress, --egress, or --bootstrap-dag".to_string());
    }

    let mut ingress_prompt: Option<String> = None;
    let mut egress_text: Option<String> = None;
    let mut bootstrap = false;
    let mut knight = "MERLIN_OMEGA".to_string();
    let mut harness = HarnessProtocol::Acp;
    let mut tier = RamTier::Node4Gb;

    let mut i = 0;
    while i < args.len() {
        match args[i].as_str() {
            "-h" | "--help" => {
                print_usage();
                process::exit(0);
            }
            "--ingress" => {
                i += 1;
                let val = args
                    .get(i)
                    .ok_or_else(|| "Expected value after --ingress".to_string())?;
                ingress_prompt = Some(val.clone());
            }
            "--egress" => {
                i += 1;
                let val = args
                    .get(i)
                    .ok_or_else(|| "Expected value after --egress".to_string())?;
                egress_text = Some(val.clone());
            }
            "--bootstrap-dag" => {
                bootstrap = true;
            }
            "--knight" => {
                i += 1;
                let val = args
                    .get(i)
                    .ok_or_else(|| "Expected value after --knight".to_string())?;
                knight = val.clone();
            }
            "--harness" => {
                i += 1;
                let val = args
                    .get(i)
                    .ok_or_else(|| "Expected value after --harness".to_string())?;
                harness = HarnessProtocol::parse(val)?;
            }
            "--tier" => {
                i += 1;
                let val = args
                    .get(i)
                    .ok_or_else(|| "Expected value after --tier".to_string())?;
                tier = RamTier::parse(val)?;
            }
            other => {
                return Err(format!("Unknown argument: {}", other));
            }
        }
        i += 1;
    }

    let mode_count = usize::from(ingress_prompt.is_some())
        + usize::from(egress_text.is_some())
        + usize::from(bootstrap);

    if mode_count == 0 {
        return Err("Specify one of --ingress, --egress, or --bootstrap-dag".to_string());
    }
    if mode_count > 1 {
        return Err("Flags --ingress, --egress, and --bootstrap-dag are mutually exclusive".to_string());
    }

    if let Some(prompt) = ingress_prompt {
        Ok(Mode::Ingress {
            prompt,
            knight,
            harness,
            tier,
        })
    } else if let Some(text) = egress_text {
        Ok(Mode::Egress { text })
    } else {
        Ok(Mode::BootstrapDag)
    }
}

fn main() {
    let args: Vec<String> = env::args().skip(1).collect();
    match parse_args(&args) {
        Ok(Mode::Ingress {
            prompt,
            knight,
            harness,
            tier,
        }) => {
            let dag = compile_polymorphic_dag(&prompt, &knight, harness, tier);
            println!("{}", dag.to_json());
        }
        Ok(Mode::Egress { text }) => {
            let verification = verify_egress(&text);
            println!("{}", verification.to_json());
        }
        Ok(Mode::BootstrapDag) => {
            let dag = bootstrap_prompt_dag();
            println!("{}", dag.to_json());
        }
        Err(err) => {
            eprintln!("{{\"error\":{}}}", json_escape(&err));
            print_usage();
            process::exit(2);
        }
    }
}
