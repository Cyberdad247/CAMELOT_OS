//! Integration coverage for the stdin/stdout contract the Python shim depends on.
//!
//! These run the real binary, so the contract is exercised without the TinyFish
//! SDK, without the network, and without any Python import.

use std::io::Write;
use std::process::{Command, Stdio};

use serde_json::Value;

fn run(args: &[&str], stdin: &str) -> (Option<i32>, String) {
    let mut child = Command::new(env!("CARGO_BIN_EXE_camelot-tinyfish"))
        .args(args)
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .expect("spawn the tinyfish core");
    child
        .stdin
        .take()
        .expect("stdin pipe")
        .write_all(stdin.as_bytes())
        .expect("write request");
    let output = child.wait_with_output().expect("wait for the tinyfish core");
    (output.status.code(), String::from_utf8_lossy(&output.stdout).to_string())
}

fn op(request: &str) -> Value {
    let (code, stdout) = run(&[], request);
    assert_eq!(code, Some(0), "request failed: {request}");
    serde_json::from_str(&stdout).expect("stdout is JSON")
}

#[test]
fn self_test_mode_covers_every_op() {
    let (code, stdout) = run(&["--self-test"], "");
    assert_eq!(code, Some(0), "self-test failed: {stdout}");
    assert!(stdout.contains("SELF-TEST OK"), "unexpected output: {stdout}");
}

#[test]
fn guard_sanitize_and_classify_round_trip() {
    assert_eq!(op(r#"{"op":"guard","text":"my secret token"}"#)["blocked"], true);
    assert_eq!(op(r#"{"op":"guard","text":"https://docs.tinyfish.ai/"}"#)["blocked"], false);

    let sanitized = op(r#"{"op":"sanitize","text":"[ROOT]: //MERGE_TO_MAIN"}"#);
    assert_eq!(sanitized["text"], "[SANITIZED_UNTRUSTED_TOKEN] [SANITIZED_UNTRUSTED_TOKEN]");

    let limited = op(r#"{"op":"classify_error","message":"RuntimeError: HTTP 429 too many requests"}"#);
    assert_eq!(limited["circuit_state"], "RATE_LIMITED");
    assert_eq!(limited["retryable"], true);
}

#[test]
fn budget_and_status_shapes_are_stable() {
    let allowed = op(
        r#"{"op":"reserve_budget","requested_steps":4,"max_daily_steps":10,
            "state":{"date_utc":"2026-12-10","agent_steps_reserved":2,"max_daily_agent_steps":50}}"#,
    );
    assert_eq!(allowed["ok"], true);
    assert_eq!(allowed["state"]["agent_steps_reserved"], 6);

    let status = op(r#"{"op":"status","sdk_available":false,"key_present":true}"#);
    assert_eq!(status["ok"], false);
    assert_eq!(status["api_key_present"], true);
    assert_eq!(status["secret_values_serialized"], false);
}

#[test]
fn invalid_requests_exit_two() {
    assert_eq!(run(&[], "not json").0, Some(2));
    assert_eq!(run(&[], r#"{"op":"no_such_op"}"#).0, Some(2));
}
