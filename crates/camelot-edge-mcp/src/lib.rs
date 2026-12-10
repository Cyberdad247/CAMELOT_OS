//! Native decision core for the Hermes edge hardware MCP server.
//!
//! Rust port of the decision half of `control_plane/mcp/hermes_edge_mcp_server.py`:
//! the Tailscale CGNAT guard, the action allowlist, the SIR_GHOST secret scan, the
//! tool catalog and the JSON-RPC 2.0 envelope. Python keeps the socket probes,
//! `tailscale status`, the JSONL audit trail and the stdio loop.
//!
//! Parity notes against the Python original:
//! - `ipaddress.ip_address` is reproduced by hand (four decimal octets, no leading
//!   zeros) and the CGNAT range is `100.64.0.0/10`.
//! - The SIR_GHOST scan mirrors `sk-[A-Za-z0-9_-]{16,}`, `ghp_[A-Za-z0-9]{20,}` and
//!   the PEM private-key banner, case-insensitively, over `"{action} {note}"`.

use std::ops::RangeInclusive;

use serde_json::{json, Map, Value};

pub const PROTOCOL_VERSION: &str = "2024-11-05";
pub const SERVER_NAME: &str = "camelot-edge";
pub const SERVER_VERSION: &str = "1.0.0";
pub const ALLOWED_ACTIONS: [&str; 5] =
    ["ping", "telemetry", "battery", "display_info", "heartbeat"];
const TAILNET_SECOND_OCTET: RangeInclusive<u8> = 64..=127;

fn py_truthy(value: Option<&Value>) -> bool {
    match value {
        None | Some(Value::Null) => false,
        Some(Value::Bool(flag)) => *flag,
        Some(Value::String(text)) => !text.is_empty(),
        Some(Value::Number(number)) => number.as_f64().map(|f| f != 0.0).unwrap_or(true),
        Some(Value::Array(items)) => !items.is_empty(),
        Some(Value::Object(map)) => !map.is_empty(),
    }
}

/// Is `host` a literal Tailscale CGNAT address (`100.64.0.0/10`)?
pub fn is_tailscale_ip(host: &str) -> bool {
    let host = host.trim();
    let parts: Vec<&str> = host.split('.').collect();
    if parts.len() != 4 {
        return false;
    }
    let mut octets = [0u8; 4];
    for (index, part) in parts.iter().enumerate() {
        if part.is_empty() || part.len() > 3 || !part.bytes().all(|b| b.is_ascii_digit()) {
            return false;
        }
        if part.len() > 1 && part.starts_with('0') {
            return false;
        }
        match part.parse::<u16>() {
            Ok(value) if value <= 255 => octets[index] = value as u8,
            _ => return false,
        }
    }
    octets[0] == 100 && TAILNET_SECOND_OCTET.contains(&octets[1])
}

fn has_prefixed_token(lower: &str, prefix: &str, min_len: usize, extra: &[u8]) -> bool {
    let mut from = 0usize;
    while let Some(offset) = lower[from..].find(prefix) {
        let start = from + offset + prefix.len();
        let run = lower.as_bytes()[start..]
            .iter()
            .take_while(|byte| byte.is_ascii_alphanumeric() || extra.contains(byte))
            .count();
        if run >= min_len {
            return true;
        }
        from = start;
    }
    false
}

/// SIR_GHOST scan: refuse payloads that look like credentials or private keys.
pub fn contains_secret(text: &str) -> bool {
    let lower = text.to_ascii_lowercase();
    has_prefixed_token(&lower, "sk-", 16, b"_-")
        || has_prefixed_token(&lower, "ghp_", 20, b"")
        || lower.contains("-----begin private key-----")
        || lower.contains("-----begin rsa private key-----")
        || lower.contains("-----begin ec private key-----")
        || lower.contains("-----begin openssh private key-----")
}

fn sorted_actions() -> Vec<&'static str> {
    let mut actions = ALLOWED_ACTIONS.to_vec();
    actions.sort();
    actions
}

/// The MCP tool catalog published over `tools/list`.
pub fn tools() -> Value {
    json!([
        {
            "name": "edge_fleet_status",
            "description": "List all Camelot-OS Tailscale edge hardware nodes and live online status.",
            "inputSchema": {"type": "object", "properties": {}, "additionalProperties": false}
        },
        {
            "name": "edge_probe_device",
            "description": "Probe TCP reachability of a Tailscale 100.64.0.0/10 edge device port.",
            "inputSchema": {
                "type": "object",
                "properties": {
                    "host": {"type": "string", "description": "Tailscale IP (100.64.0.0/10)"},
                    "port": {"type": "integer", "description": "TCP port (1-65535)"}
                },
                "required": ["host", "port"]
            }
        },
        {
            "name": "edge_s26_status",
            "description": "Check Samsung S26 Ultra (Excalibur) Termux SSH :8022 and sidecar :8765 readiness.",
            "inputSchema": {"type": "object", "properties": {}, "additionalProperties": false}
        },
        {
            "name": "edge_dispatch_action",
            "description": "Execute an allowlisted, audited edge hardware telemetry/heartbeat action over Tailscale.",
            "inputSchema": {
                "type": "object",
                "properties": {
                    "target_host": {"type": "string", "description": "Tailscale IP (100.64.0.0/10)"},
                    "action": {"type": "string", "enum": sorted_actions()},
                    "note": {"type": "string", "description": "Optional audit note"}
                },
                "required": ["target_host", "action"]
            }
        }
    ])
}

fn response(id: &Value, result: Value) -> Value {
    json!({"kind": "response", "response": {"jsonrpc": "2.0", "id": id, "result": result}})
}

fn error(id: &Value, message: String) -> Value {
    json!({
        "kind": "response",
        "response": {"jsonrpc": "2.0", "id": id, "error": {"code": -32601, "message": message}},
    })
}

/// Decide what a JSON-RPC request means: a ready response, silence, or a tool call.
pub fn dispatch(request: &Value) -> Value {
    let id = request.get("id").cloned().unwrap_or(Value::Null);
    let method = request.get("method").and_then(Value::as_str);
    match method {
        Some("notifications/initialized") => json!({"kind": "silent"}),
        Some("initialize") => response(
            &id,
            json!({
                "protocolVersion": PROTOCOL_VERSION,
                "capabilities": {"tools": {}},
                "serverInfo": {"name": SERVER_NAME, "version": SERVER_VERSION},
            }),
        ),
        Some("tools/list") => response(&id, json!({"tools": tools()})),
        Some("tools/call") => {
            let params = request
                .get("params")
                .filter(|value| value.is_object())
                .cloned()
                .unwrap_or_else(|| json!({}));
            let name = params.get("name").and_then(Value::as_str).unwrap_or("");
            let arguments = params
                .get("arguments")
                .filter(|value| value.is_object())
                .cloned()
                .unwrap_or_else(|| json!({}));
            if !tools()
                .as_array()
                .map(|items| {
                    items
                        .iter()
                        .any(|tool| tool.get("name").and_then(Value::as_str) == Some(name))
                })
                .unwrap_or(false)
            {
                return error(&id, format!("Unknown tool: {name}"));
            }
            json!({"kind": "call", "name": name, "arguments": arguments, "call_id": id})
        }
        other => error(
            &id,
            format!("Method not found: {}", other.unwrap_or("None")),
        ),
    }
}

/// Wrap a tool result into the MCP `content` envelope.
pub fn wrap_result(call_id: Value, text: &str) -> Value {
    json!({
        "response": {
            "jsonrpc": "2.0",
            "id": call_id,
            "result": {"content": [{"type": "text", "text": text}]},
        },
    })
}

/// Decide whether a TCP probe may run: Tailscale reach, then a valid port.
pub fn guard_probe(host: &str, port: i64) -> Value {
    if !is_tailscale_ip(host) {
        return json!({
            "tailnet": false,
            "allowed": false,
            "reason": format!("Host '{host}' is outside Tailscale 100.64.0.0/10 CGNAT range."),
        });
    }
    if !(1..=65535).contains(&port) {
        return json!({"tailnet": true, "allowed": false, "error": format!("Invalid port: {port}")});
    }
    json!({"tailnet": true, "allowed": true})
}

/// Guard an edge actuation: Tailscale target, allowlisted action, no secret material.
pub fn guard_action(host: &str, action: &str, note: &str) -> Value {
    if !is_tailscale_ip(host) {
        return json!({
            "ok": false,
            "blocked_by": "TAILNET_GUARD",
            "reason": format!("Target '{host}' is not a Tailscale 100.64.0.0/10 IP."),
        });
    }
    if !ALLOWED_ACTIONS.contains(&action) {
        let allowlist = sorted_actions()
            .iter()
            .map(|name| format!("'{name}'"))
            .collect::<Vec<_>>()
            .join(", ");
        return json!({
            "ok": false,
            "blocked_by": "ALLOWLIST_GUARD",
            "reason": format!("Action '{action}' not in allowlist: [{allowlist}]"),
        });
    }
    if contains_secret(&format!("{action} {note}")) {
        return json!({
            "ok": false,
            "blocked_by": "SIR_GHOST",
            "reason": "Credential/private-key pattern detected — edge dispatch refused.",
        });
    }
    json!({"ok": true})
}

fn node_entry(source: &Value, is_self: bool) -> Value {
    let ips = source
        .get("TailscaleIPs")
        .filter(|value| value.is_array())
        .cloned()
        .unwrap_or_else(|| json!([]));
    json!({
        "hostname": source.get("HostName").cloned().unwrap_or(Value::Null),
        "ips": ips,
        "os": source.get("OS").cloned().unwrap_or(Value::Null),
        "online": if is_self { true } else { py_truthy(source.get("Online")) },
        "self": is_self,
    })
}

/// Shape `tailscale status --json` output into the fleet summary.
pub fn fleet_summary(data: &Value) -> Value {
    let empty = json!({});
    let self_node = data
        .get("Self")
        .filter(|value| value.is_object())
        .unwrap_or(&empty);
    let peers: Map<String, Value> = data
        .get("Peer")
        .and_then(Value::as_object)
        .cloned()
        .unwrap_or_default();

    let mut nodes = vec![node_entry(self_node, true)];
    nodes.extend(peers.values().map(|peer| node_entry(peer, false)));
    let online_count = nodes
        .iter()
        .filter(|node| node["online"].as_bool() == Some(true))
        .count();
    json!({
        "ok": true,
        "online_count": online_count,
        "total_nodes": nodes.len(),
        "nodes": nodes,
    })
}

/// Metadata used by the shim's `--self-test` path.
pub fn server_info() -> Value {
    json!({
        "ok": true,
        "server": {"name": SERVER_NAME, "version": SERVER_VERSION, "protocolVersion": PROTOCOL_VERSION},
        "tools": tools()
            .as_array()
            .map(|items| items.iter().filter_map(|tool| tool.get("name").cloned()).collect::<Vec<_>>())
            .unwrap_or_default(),
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn tailnet_guard_accepts_only_cgnat_literals() {
        assert!(is_tailscale_ip("100.118.224.52"));
        assert!(is_tailscale_ip("100.64.0.1"));
        assert!(is_tailscale_ip("100.127.255.254"));
        assert!(!is_tailscale_ip("100.128.0.1"));
        assert!(!is_tailscale_ip("100.63.255.255"));
        assert!(!is_tailscale_ip("8.8.8.8"));
        assert!(!is_tailscale_ip("100.118.224"));
        assert!(!is_tailscale_ip("100.118.224.052"));
        assert!(!is_tailscale_ip("vashawns-s26-ultra"));
        assert!(!is_tailscale_ip("100.118.224.52/10"));
    }

    #[test]
    fn secret_scan_matches_the_python_patterns() {
        assert!(contains_secret("sk-tinyfish-1234567890abcdef1234567890"));
        assert!(contains_secret("ghp_abcdefghijabcdefghijabcd"));
        assert!(contains_secret("-----BEGIN RSA PRIVATE KEY-----"));
        assert!(contains_secret("-----BEGIN OPENSSH PRIVATE KEY-----"));
        assert!(!contains_secret("sk-short"));
        assert!(!contains_secret("ping nightly telemetry"));
    }

    #[test]
    fn initialize_announces_the_server() {
        let plan = dispatch(&json!({"jsonrpc": "2.0", "id": 1, "method": "initialize"}));
        assert_eq!(plan["kind"], "response");
        assert_eq!(
            plan["response"]["result"]["serverInfo"]["name"],
            "camelot-edge"
        );
        assert_eq!(plan["response"]["result"]["protocolVersion"], "2024-11-05");
    }

    #[test]
    fn tools_list_publishes_the_catalog() {
        let plan = dispatch(&json!({"jsonrpc": "2.0", "id": 2, "method": "tools/list"}));
        let names: Vec<&str> = plan["response"]["result"]["tools"]
            .as_array()
            .unwrap()
            .iter()
            .filter_map(|tool| tool["name"].as_str())
            .collect();
        assert_eq!(
            names,
            vec![
                "edge_fleet_status",
                "edge_probe_device",
                "edge_s26_status",
                "edge_dispatch_action"
            ]
        );
        let actions = plan["response"]["result"]["tools"][3]["inputSchema"]["properties"]["action"]
            ["enum"]
            .as_array()
            .unwrap();
        assert_eq!(actions[0], "battery");
        assert_eq!(actions.len(), 5);
    }

    #[test]
    fn unknown_tools_and_methods_return_minus_32601() {
        let plan = dispatch(&json!({
            "jsonrpc": "2.0", "id": 3, "method": "tools/call",
            "params": {"name": "rm_rf", "arguments": {}}
        }));
        assert_eq!(plan["response"]["error"]["code"], -32601);
        assert_eq!(plan["response"]["error"]["message"], "Unknown tool: rm_rf");

        let plan = dispatch(&json!({"jsonrpc": "2.0", "id": 4, "method": "prompts/list"}));
        assert_eq!(
            plan["response"]["error"]["message"],
            "Method not found: prompts/list"
        );
    }

    #[test]
    fn notifications_are_silent_and_calls_are_planned() {
        let plan = dispatch(&json!({"jsonrpc": "2.0", "method": "notifications/initialized"}));
        assert_eq!(plan["kind"], "silent");

        let plan = dispatch(&json!({
            "jsonrpc": "2.0", "id": 7, "method": "tools/call",
            "params": {"name": "edge_probe_device", "arguments": {"host": "100.118.224.52", "port": 3010}}
        }));
        assert_eq!(plan["kind"], "call");
        assert_eq!(plan["name"], "edge_probe_device");
        assert_eq!(plan["arguments"]["port"], 3010);
        assert_eq!(plan["call_id"], 7);
    }

    #[test]
    fn dispatch_guards_tailnet_allowlist_and_secrets() {
        let blocked = guard_action("8.8.8.8", "ping", "");
        assert_eq!(blocked["ok"], false);
        assert_eq!(blocked["blocked_by"], "TAILNET_GUARD");

        let blocked = guard_action("100.118.224.52", "rm_rf", "");
        assert_eq!(blocked["blocked_by"], "ALLOWLIST_GUARD");
        assert!(blocked["reason"]
            .as_str()
            .unwrap()
            .contains("['battery', 'display_info', 'heartbeat', 'ping', 'telemetry']"));

        let blocked = guard_action(
            "100.118.224.52",
            "ping",
            "sk-tinyfish-1234567890abcdef1234567890",
        );
        assert_eq!(blocked["blocked_by"], "SIR_GHOST");

        assert_eq!(
            guard_action("100.118.224.52", "ping", "nightly")["ok"],
            true
        );
    }

    #[test]
    fn probe_guard_rejects_off_tailnet_and_bad_ports() {
        assert_eq!(guard_probe("8.8.8.8", 80)["allowed"], false);
        assert_eq!(guard_probe("8.8.8.8", 80)["tailnet"], false);
        assert_eq!(guard_probe("100.118.224.52", 0)["error"], "Invalid port: 0");
        assert_eq!(guard_probe("100.118.224.52", 65536)["allowed"], false);
        assert_eq!(guard_probe("100.118.224.52", 3010)["allowed"], true);
    }

    #[test]
    fn fleet_summary_counts_self_and_peers() {
        let data = json!({
            "Self": {"HostName": "cybertronia", "TailscaleIPs": ["100.118.224.52"], "OS": "windows"},
            "Peer": {
                "node1": {"HostName": "kvm563", "TailscaleIPs": ["100.110.180.18"], "OS": "linux", "Online": true},
                "node2": {"HostName": "s26", "TailscaleIPs": ["100.106.246.126"], "OS": "android", "Online": false},
            },
        });
        let summary = fleet_summary(&data);
        assert_eq!(summary["total_nodes"], 3);
        assert_eq!(summary["online_count"], 2);
        assert_eq!(summary["nodes"][0]["self"], true);
        assert_eq!(summary["nodes"][0]["hostname"], "cybertronia");
        assert_eq!(fleet_summary(&json!({}))["total_nodes"], 1);
    }

    #[test]
    fn wrap_result_builds_the_content_envelope() {
        let wrapped = wrap_result(json!(7), "{}");
        assert_eq!(wrapped["response"]["result"]["content"][0]["type"], "text");
        assert_eq!(wrapped["response"]["result"]["content"][0]["text"], "{}");
        assert_eq!(wrapped["response"]["id"], 7);
    }

    #[test]
    fn server_info_lists_tool_names() {
        let info = server_info();
        assert_eq!(info["server"]["name"], "camelot-edge");
        assert_eq!(info["tools"].as_array().unwrap().len(), 4);
    }
}
