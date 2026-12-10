//! stdin/stdout contract used by the Python Hermes edge MCP shim.
//!
//! Request: `{"op": "server" | "tools" | "dispatch" | "wrap_result" | "guard_probe"
//!          | "guard_action" | "tailnet_guard" | "fleet_summary", ...}`
//! Response: the operation's JSON result on stdout. Exit 2 on a malformed
//! request or unknown op; 0 otherwise.

use std::io::Read;

use serde_json::{json, Value};

use camelot_edge_mcp::{
    dispatch, fleet_summary, guard_action, guard_probe, is_tailscale_ip, server_info, tools,
    wrap_result,
};

fn text<'a>(req: &'a Value, key: &str) -> &'a str {
    req.get(key).and_then(|v| v.as_str()).unwrap_or("")
}

fn int_at(req: &Value, key: &str) -> i64 {
    req.get(key)
        .and_then(|v| v.as_i64().or_else(|| v.as_f64().map(|f| f as i64)))
        .unwrap_or(0)
}

fn main() {
    let mut raw = String::new();
    if let Err(err) = std::io::stdin().read_to_string(&mut raw) {
        eprintln!("edge-mcp: cannot read request: {err}");
        std::process::exit(2);
    }

    let req: Value = match serde_json::from_str(&raw) {
        Ok(value) => value,
        Err(err) => {
            eprintln!("edge-mcp: invalid JSON request: {err}");
            std::process::exit(2);
        }
    };

    let out = match text(&req, "op") {
        "server" => server_info(),
        "tools" => json!({"tools": tools()}),
        "dispatch" => dispatch(req.get("request").unwrap_or(&Value::Null)),
        "wrap_result" => wrap_result(
            req.get("call_id").cloned().unwrap_or(Value::Null),
            text(&req, "text"),
        ),
        "guard_probe" => guard_probe(text(&req, "host"), int_at(&req, "port")),
        "guard_action" => {
            guard_action(text(&req, "host"), text(&req, "action"), text(&req, "note"))
        }
        "tailnet_guard" => json!({"tailscale": is_tailscale_ip(text(&req, "host"))}),
        "fleet_summary" => fleet_summary(req.get("data").unwrap_or(&Value::Null)),
        other => {
            eprintln!("edge-mcp: unknown op '{other}'");
            std::process::exit(2);
        }
    };

    println!("{out}");
}
