use std::env;
use std::io::{self, Read};
use std::process::ExitCode;

use camelot_cmd_guard::evaluate_command;

fn main() -> ExitCode {
    let args: Vec<String> = env::args().skip(1).collect();

    let raw_input = if args.is_empty() {
        let mut buf = String::new();
        let _ = io::stdin().read_to_string(&mut buf);
        buf
    } else if args[0] == "--cmd" || args[0] == "-c" {
        args[1..].join(" ")
    } else {
        args.join(" ")
    };

    let verdict = evaluate_command(&raw_input);
    println!("{}", verdict.to_json());
    ExitCode::from(verdict.decision.exit_code() as u8)
}
