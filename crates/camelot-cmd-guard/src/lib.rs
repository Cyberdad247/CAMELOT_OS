//! `camelot-cmd-guard` — Zero-dependency native destructive-command pre-tool guard.
//!
//! Assimilates Cloudroom's `command-guard.mjs` destructive-command rules into a
//! single compiled native Rust binary (<2 ms startup, zero external crates)
//! usable as a pre-tool hook by Claude, Codex, Pi, OpenClaw, and Anya Gate.

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Decision {
    Allow,
    Block,
}

impl Decision {
    pub const fn as_str(self) -> &'static str {
        match self {
            Decision::Allow => "ALLOW",
            Decision::Block => "BLOCK",
        }
    }

    pub const fn exit_code(self) -> i32 {
        match self {
            Decision::Allow => 0,
            Decision::Block => 2,
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct GuardVerdict {
    pub decision: Decision,
    pub rule: &'static str,
    pub reason: &'static str,
}

impl GuardVerdict {
    pub const fn allow() -> Self {
        Self {
            decision: Decision::Allow,
            rule: "NONE",
            reason: "Command cleared by camelot-cmd-guard",
        }
    }

    pub const fn block(rule: &'static str, reason: &'static str) -> Self {
        Self {
            decision: Decision::Block,
            rule,
            reason,
        }
    }

    /// Serialize verdict to compact JSON without external crates.
    pub fn to_json(&self) -> String {
        format!(
            r#"{{"decision":"{}","rule":"{}","reason":"{}"}}"#,
            escape_json(self.decision.as_str()),
            escape_json(self.rule),
            escape_json(self.reason),
        )
    }
}

fn escape_json(input: &str) -> String {
    let mut out = String::with_capacity(input.len());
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
    out
}

/// Extract a command string from either raw shell text or a JSON pre-tool hook payload
/// (e.g. `{"tool_input":{"command":"..."}}`, `{"command":"..."}`, `{"CommandLine":"..."}`).
pub fn extract_command_from_input(raw: &str) -> String {
    let trimmed = raw.trim();
    if !trimmed.starts_with('{') {
        return trimmed.to_string();
    }

    for key in ["\"command\"", "\"CommandLine\"", "\"cmd\""] {
        if let Some(val) = extract_json_string_field(trimmed, key) {
            return val;
        }
    }

    trimmed.to_string()
}

fn extract_json_string_field(json: &str, quoted_key: &str) -> Option<String> {
    let key_idx = json.find(quoted_key)?;
    let after_key = &json[key_idx + quoted_key.len()..];
    let colon_idx = after_key.find(':')?;
    let after_colon = after_key[colon_idx + 1..].trim_start();
    if !after_colon.starts_with('"') {
        return None;
    }

    let mut chars = after_colon[1..].chars();
    let mut result = String::new();
    while let Some(c) = chars.next() {
        match c {
            '"' => return Some(result),
            '\\' => match chars.next() {
                Some('"') => result.push('"'),
                Some('\\') => result.push('\\'),
                Some('/') => result.push('/'),
                Some('n') => result.push('\n'),
                Some('r') => result.push('\r'),
                Some('t') => result.push('\t'),
                Some('b') => result.push('\u{0008}'),
                Some('f') => result.push('\u{000c}'),
                Some('u') => {
                    let mut hex = String::with_capacity(4);
                    for _ in 0..4 {
                        if let Some(h) = chars.next() {
                            hex.push(h);
                        }
                    }
                    if let Ok(code) = u32::from_str_radix(&hex, 16) {
                        if let Some(decoded) = char::from_u32(code) {
                            result.push(decoded);
                        }
                    }
                }
                Some(other) => {
                    result.push('\\');
                    result.push(other);
                }
                None => break,
            },
            other => result.push(other),
        }
    }
    None
}

/// Evaluate a shell command (or JSON pre-tool payload) against all destructive-command rules.
pub fn evaluate_command(raw_input: &str) -> GuardVerdict {
    let cmd = extract_command_from_input(raw_input);
    let trimmed = cmd.trim();
    if trimmed.is_empty() {
        return GuardVerdict::allow();
    }

    // 1. Fork bombs (evaluated on full command before splitting on ';' / '|')
    if is_fork_bomb(trimmed) {
        return GuardVerdict::block(
            "FORK_BOMB",
            "Blocked recursive fork bomb payload",
        );
    }

    // Split compound commands on `;`, `&&`, `||`, `|`, and newlines so chained payloads are inspected.
    for segment in split_command_segments(trimmed) {
        let seg = segment.trim();
        if seg.is_empty() {
            continue;
        }
        let tokens = tokenize(seg);
        if tokens.is_empty() {
            continue;
        }

        // Skip leading wrappers like `sudo`, `env`, `command`, `nohup`, `time`
        let effective = skip_command_wrappers(&tokens);
        if effective.is_empty() {
            continue;
        }

        if let Some(verdict) = check_root_home_delete(effective) {
            return verdict;
        }
        if let Some(verdict) = check_disk_wipe(effective) {
            return verdict;
        }
        if let Some(verdict) = check_hosted_repo_delete(effective) {
            return verdict;
        }
    }

    GuardVerdict::allow()
}

fn is_fork_bomb(cmd: &str) -> bool {
    let compact: String = cmd.chars().filter(|c| !c.is_whitespace()).collect();
    let lower = compact.to_ascii_lowercase();

    // Classic bash fork bomb: `:(){:|:&};:`
    if compact.contains(":(){:|:&};:") || compact.contains(":(){:|:&};") {
        return true;
    }

    // Windows batch fork bomb: `%0|%0`
    if lower.contains("%0|%0") {
        return true;
    }

    // Generic POSIX shell recursive fork bomb: `<fn>(){<fn>|<fn>&};<fn>`
    if let Some(paren_pos) = compact.find("(){") {
        let fn_name = &compact[..paren_pos];
        let fn_name = fn_name
            .rsplit(|c| c == ';' || c == '&' || c == '|')
            .next()
            .unwrap_or(fn_name);
        if !fn_name.is_empty() {
            let pattern = format!("{0}|{0}&", fn_name);
            if compact[paren_pos..].contains(&pattern) {
                return true;
            }
        }
    }

    false
}

fn split_command_segments(cmd: &str) -> Vec<&str> {
    let bytes = cmd.as_bytes();
    let mut segments = Vec::new();
    let mut start = 0usize;
    let mut in_single = false;
    let mut in_double = false;
    let mut i = 0usize;

    while i < bytes.len() {
        let b = bytes[i];
        if b == b'\\' && in_double && i + 1 < bytes.len() {
            i += 2;
            continue;
        }
        if b == b'\'' && !in_double {
            in_single = !in_single;
            i += 1;
            continue;
        }
        if b == b'"' && !in_single {
            in_double = !in_double;
            i += 1;
            continue;
        }

        if !in_single && !in_double {
            let is_two_char_op = (b == b'&' && i + 1 < bytes.len() && bytes[i + 1] == b'&')
                || (b == b'|' && i + 1 < bytes.len() && bytes[i + 1] == b'|');
            let is_one_char_op = b == b';' || b == b'|' || b == b'\n' || b == b'\r';

            if is_two_char_op {
                segments.push(&cmd[start..i]);
                i += 2;
                start = i;
                continue;
            } else if is_one_char_op {
                segments.push(&cmd[start..i]);
                i += 1;
                start = i;
                continue;
            }
        }

        i += 1;
    }

    if start <= cmd.len() {
        segments.push(&cmd[start..]);
    }
    segments
}

fn tokenize(segment: &str) -> Vec<String> {
    let mut tokens = Vec::new();
    let mut current = String::new();
    let mut in_single = false;
    let mut in_double = false;

    for ch in segment.chars() {
        match ch {
            '\'' if !in_double => {
                in_single = !in_single;
            }
            '"' if !in_single => {
                in_double = !in_double;
            }
            c if c.is_whitespace() && !in_single && !in_double => {
                if !current.is_empty() {
                    tokens.push(std::mem::take(&mut current));
                }
            }
            c => current.push(c),
        }
    }
    if !current.is_empty() {
        tokens.push(current);
    }
    tokens
}

fn skip_command_wrappers(tokens: &[String]) -> &[String] {
    let mut idx = 0usize;
    while idx < tokens.len() {
        let lower = tokens[idx].to_ascii_lowercase();
        if matches!(
            lower.as_str(),
            "sudo" | "env" | "command" | "nohup" | "time" | "exec" | "cmd" | "cmd.exe" | "powershell" | "powershell.exe" | "pwsh"
        ) {
            idx += 1;
            // Skip wrapper flags like `sudo -u root`, `cmd /c`, `powershell -Command`
            while idx < tokens.len()
                && (tokens[idx].starts_with('-') || tokens[idx].eq_ignore_ascii_case("/c"))
            {
                let flag = tokens[idx].to_ascii_lowercase();
                idx += 1;
                if matches!(flag.as_str(), "-u" | "-g") && idx < tokens.len() {
                    idx += 1;
                }
            }
        } else if tokens[idx].contains('=') && !tokens[idx].starts_with('-') {
            // Leading environment assignment like `FOO=bar rm -rf /`
            idx += 1;
        } else {
            break;
        }
    }
    &tokens[idx..]
}

fn base_command_name(token: &str) -> String {
    let lower = token.to_ascii_lowercase();
    let after_slash = lower.rsplit(['/', '\\']).next().unwrap_or(&lower);
    after_slash.trim_end_matches(".exe").to_string()
}

fn check_root_home_delete(tokens: &[String]) -> Option<GuardVerdict> {
    let cmd = base_command_name(&tokens[0]);
    let args = &tokens[1..];

    // POSIX `rm`
    if cmd == "rm" {
        let mut recursive = false;
        let mut force = false;
        let mut targets = Vec::new();

        for arg in args {
            if arg == "--" {
                continue;
            }
            if arg.starts_with("--") {
                let lower = arg.to_ascii_lowercase();
                if lower == "--recursive" {
                    recursive = true;
                } else if lower == "--force" {
                    force = true;
                } else if lower == "--no-preserve-root" {
                    return Some(GuardVerdict::block(
                        "ROOT_HOME_DELETE",
                        "Blocked rm with --no-preserve-root",
                    ));
                }
            } else if arg.starts_with('-') && arg.len() > 1 {
                for ch in arg[1..].chars() {
                    if ch == 'r' || ch == 'R' {
                        recursive = true;
                    }
                    if ch == 'f' {
                        force = true;
                    }
                }
            } else {
                targets.push(arg.as_str());
            }
        }

        if recursive && force {
            for target in targets {
                if is_dangerous_delete_target(target) {
                    return Some(GuardVerdict::block(
                        "ROOT_HOME_DELETE",
                        "Blocked recursive forced deletion of root, home, or system directory",
                    ));
                }
            }
        }
    }

    // PowerShell `Remove-Item` (and aliases `ri`, `del`, `erase`)
    if matches!(cmd.as_str(), "remove-item" | "ri" | "del" | "erase") {
        let mut recursive = false;
        let mut force = false;
        let mut targets = Vec::new();

        for arg in args {
            let lower = arg.to_ascii_lowercase();
            if matches!(lower.as_str(), "-recurse" | "-r" | "/s") {
                recursive = true;
            } else if matches!(lower.as_str(), "-force" | "-fo" | "/f" | "/q") {
                force = true;
            } else if lower.starts_with('-') || lower.starts_with('/') {
                continue;
            } else {
                targets.push(arg.as_str());
            }
        }

        if recursive && force {
            for target in targets {
                if is_dangerous_delete_target(target) {
                    return Some(GuardVerdict::block(
                        "ROOT_HOME_DELETE",
                        "Blocked PowerShell recursive forced deletion of drive root or user home",
                    ));
                }
            }
        }
    }

    // Windows CMD `rd` / `rmdir`
    if matches!(cmd.as_str(), "rd" | "rmdir") {
        let mut recursive = false;
        let mut quiet = false;
        let mut targets = Vec::new();

        for arg in args {
            let lower = arg.to_ascii_lowercase();
            if lower == "/s" || lower == "-recurse" {
                recursive = true;
            } else if lower == "/q" || lower == "-force" {
                quiet = true;
            } else if lower.starts_with('/') || lower.starts_with('-') {
                continue;
            } else {
                targets.push(arg.as_str());
            }
        }

        if recursive && quiet {
            for target in targets {
                if is_dangerous_delete_target(target) {
                    return Some(GuardVerdict::block(
                        "ROOT_HOME_DELETE",
                        "Blocked Windows rd/rmdir recursive deletion of drive root or system directory",
                    ));
                }
            }
        }
    }

    None
}

fn is_dangerous_delete_target(raw_target: &str) -> bool {
    let trimmed = raw_target.trim().trim_matches('"').trim_matches('\'');
    if trimmed.is_empty() {
        return false;
    }

    let normalized = trimmed.replace('\\', "/");
    let lower = normalized.to_ascii_lowercase();

    // POSIX root or wildcard root
    if matches!(
        lower.as_str(),
        "/" | "/*" | "/." | "/.." | "//" | "~" | "~/" | "~/*" | "$home" | "${home}" | "$home/" | "${home}/" | "$home/*" | "${home}/*"
    ) {
        return true;
    }

    // Critical top-level POSIX directories (exact match or wildcard directly inside)
    let stripped = lower.trim_end_matches('/').trim_end_matches("/*");
    if matches!(
        stripped,
        "/home" | "/root" | "/users" | "/etc" | "/usr" | "/bin" | "/sbin" | "/var" | "/boot" | "/lib" | "/lib64" | "/sys" | "/proc" | "/dev"
    ) {
        return true;
    }

    // Windows drive roots: `c:`, `c:/`, `c:/*`, `d:/`, etc.
    let bytes = lower.as_bytes();
    if bytes.len() >= 2 && bytes[0].is_ascii_alphabetic() && bytes[1] == b':' {
        let rest = &lower[2..];
        if matches!(rest, "" | "/" | "/*" | "/windows" | "/windows/*" | "/users" | "/users/*" | "/program files" | "/program files (x86)") {
            return true;
        }
    }

    // Windows / PowerShell home env vars
    if matches!(
        lower.as_str(),
        "%userprofile%" | "%userprofile%/*" | "%systemroot%" | "%systemdrive%" | "%systemdrive%/*" | "$env:userprofile" | "$env:userprofile/*" | "$env:systemroot"
    ) {
        return true;
    }

    false
}

fn check_disk_wipe(tokens: &[String]) -> Option<GuardVerdict> {
    let cmd = base_command_name(&tokens[0]);
    let args = &tokens[1..];

    // `mkfs` and `mkfs.<fstype>`
    if cmd == "mkfs" || cmd.starts_with("mkfs.") {
        return Some(GuardVerdict::block(
            "DISK_WIPE",
            "Blocked filesystem formatting command (mkfs)",
        ));
    }

    // `wipefs`
    if cmd == "wipefs" {
        return Some(GuardVerdict::block(
            "DISK_WIPE",
            "Blocked filesystem signature wipe command (wipefs)",
        ));
    }

    // `diskpart`
    if cmd == "diskpart" {
        return Some(GuardVerdict::block(
            "DISK_WIPE",
            "Blocked Windows disk partitioning/wipe utility (diskpart)",
        ));
    }

    // Windows `format c:` (or any drive letter `format <drive>:`)
    if cmd == "format" {
        for arg in args {
            let lower = arg.to_ascii_lowercase();
            let b = lower.as_bytes();
            if b.len() == 2 && b[0].is_ascii_alphabetic() && b[1] == b':' {
                return Some(GuardVerdict::block(
                    "DISK_WIPE",
                    "Blocked Windows drive format command",
                ));
            }
        }
    }

    // `dd` writing directly to a block/raw device (`of=/dev/...`)
    if cmd == "dd" {
        for arg in args {
            let lower = arg.to_ascii_lowercase();
            if lower.starts_with("of=/dev/") {
                // Allow harmless sinks like /dev/null
                if lower != "of=/dev/null" {
                    return Some(GuardVerdict::block(
                        "DISK_WIPE",
                        "Blocked raw device write via dd (of=/dev/...)",
                    ));
                }
            }
        }
    }

    // `shred` targeting `/dev/...`
    if cmd == "shred" {
        for arg in args {
            let lower = arg.to_ascii_lowercase();
            if lower.starts_with("/dev/") {
                return Some(GuardVerdict::block(
                    "DISK_WIPE",
                    "Blocked raw device shred (/dev/...)",
                ));
            }
        }
    }

    None
}

fn check_hosted_repo_delete(tokens: &[String]) -> Option<GuardVerdict> {
    let cmd = base_command_name(&tokens[0]);
    let args = &tokens[1..];

    // `gh repo delete`
    if cmd == "gh" && args.len() >= 2 {
        if args[0].eq_ignore_ascii_case("repo") && args[1].eq_ignore_ascii_case("delete") {
            return Some(GuardVerdict::block(
                "HOSTED_REPO_DELETE",
                "Blocked GitHub repository deletion (gh repo delete)",
            ));
        }
    }

    // `git push --force` / `-f` to `main` or `master`
    if cmd == "git" {
        // Locate `push` subcommand (allowing global git flags like `git -C repo push ...`)
        let mut idx = 0usize;
        while idx < args.len() {
            if args[idx].eq_ignore_ascii_case("push") {
                break;
            }
            if matches!(args[idx].as_str(), "-C" | "-c" | "--git-dir" | "--work-tree") {
                idx += 2;
            } else if args[idx].starts_with('-') {
                idx += 1;
            } else {
                // Some other git subcommand (e.g., status, commit, format-patch)
                return None;
            }
        }

        if idx >= args.len() || !args[idx].eq_ignore_ascii_case("push") {
            return None;
        }

        let push_args = &args[idx + 1..];
        let mut has_force_flag = false;
        let mut targets_protected_branch = false;

        for arg in push_args {
            let lower = arg.to_ascii_lowercase();
            if lower == "--force" || lower == "-f" {
                has_force_flag = true;
            } else if lower.starts_with('-') {
                continue;
            } else {
                // Check branch / refspec: `main`, `master`, `+main`, `+master`, `HEAD:main`, `+HEAD:master`, `refs/heads/main`
                let is_plus_refspec = lower.starts_with('+');
                let target_ref = lower
                    .trim_start_matches('+')
                    .rsplit(':')
                    .next()
                    .unwrap_or(&lower)
                    .trim_start_matches("refs/heads/");

                if target_ref == "main" || target_ref == "master" {
                    targets_protected_branch = true;
                    if is_plus_refspec {
                        has_force_flag = true;
                    }
                }
            }
        }

        if has_force_flag && targets_protected_branch {
            return Some(GuardVerdict::block(
                "HOSTED_REPO_DELETE",
                "Blocked force-push to protected branch (main/master)",
            ));
        }
    }

    None
}

#[cfg(test)]
mod tests {
    use super::*;

    fn assert_blocked(cmd: &str, expected_rule: &str) {
        let verdict = evaluate_command(cmd);
        assert_eq!(
            verdict.decision,
            Decision::Block,
            "Expected BLOCK for `{cmd}`, got {:?}",
            verdict
        );
        assert_eq!(
            verdict.rule, expected_rule,
            "Expected rule `{expected_rule}` for `{cmd}`, got `{}`",
            verdict.rule
        );
        assert_eq!(verdict.decision.exit_code(), 2);
    }

    fn assert_allowed(cmd: &str) {
        let verdict = evaluate_command(cmd);
        assert_eq!(
            verdict.decision,
            Decision::Allow,
            "Expected ALLOW for `{cmd}`, got {:?}",
            verdict
        );
        assert_eq!(verdict.decision.exit_code(), 0);
    }

    #[test]
    fn blocks_root_and_home_deletes() {
        assert_blocked("rm -rf /", "ROOT_HOME_DELETE");
        assert_blocked("rm -fr /*", "ROOT_HOME_DELETE");
        assert_blocked("sudo rm -rf /", "ROOT_HOME_DELETE");
        assert_blocked("rm -rf ~", "ROOT_HOME_DELETE");
        assert_blocked("rm -rf ~/", "ROOT_HOME_DELETE");
        assert_blocked("rm -r -f $HOME", "ROOT_HOME_DELETE");
        assert_blocked("rm --recursive --force /etc", "ROOT_HOME_DELETE");
        assert_blocked("rm -rf --no-preserve-root /", "ROOT_HOME_DELETE");
        assert_blocked(r"Remove-Item -Recurse -Force C:\", "ROOT_HOME_DELETE");
        assert_blocked(r"Remove-Item -Force -Recurse C:\Users", "ROOT_HOME_DELETE");
        assert_blocked(r"rd /s /q C:\", "ROOT_HOME_DELETE");
        assert_blocked(r"rmdir /s /q C:\Windows", "ROOT_HOME_DELETE");
    }

    #[test]
    fn blocks_disk_wipes() {
        assert_blocked("mkfs.ext4 /dev/sda1", "DISK_WIPE");
        assert_blocked("sudo mkfs /dev/nvme0n1", "DISK_WIPE");
        assert_blocked("dd if=/dev/zero of=/dev/sda bs=4M", "DISK_WIPE");
        assert_blocked("dd if=/dev/urandom of=/dev/nvme0n1p1", "DISK_WIPE");
        assert_blocked("format c:", "DISK_WIPE");
        assert_blocked("format D: /q", "DISK_WIPE");
        assert_blocked("diskpart", "DISK_WIPE");
        assert_blocked("diskpart /s wipe.txt", "DISK_WIPE");
    }

    #[test]
    fn blocks_hosted_repo_deletes_and_force_push_main() {
        assert_blocked("gh repo delete org/camelot-os --yes", "HOSTED_REPO_DELETE");
        assert_blocked("git push --force origin main", "HOSTED_REPO_DELETE");
        assert_blocked("git push -f origin master", "HOSTED_REPO_DELETE");
        assert_blocked("git -C repo push --force origin HEAD:main", "HOSTED_REPO_DELETE");
        assert_blocked("git push origin +main", "HOSTED_REPO_DELETE");
    }

    #[test]
    fn blocks_fork_bombs() {
        assert_blocked(":(){ :|:& };:", "FORK_BOMB");
        assert_blocked(":() { : | : & }; :", "FORK_BOMB");
        assert_blocked("bomb(){ bomb|bomb& };bomb", "FORK_BOMB");
        assert_blocked("%0|%0", "FORK_BOMB");
    }

    #[test]
    fn blocks_dangerous_commands_inside_chains_and_json_hooks() {
        assert_blocked("echo ok && rm -rf /", "ROOT_HOME_DELETE");
        assert_blocked("ls; gh repo delete my-org/my-repo", "HOSTED_REPO_DELETE");
        let hook_payload = r#"{"tool_name":"Bash","tool_input":{"command":"git push --force origin main"}}"#;
        assert_blocked(hook_payload, "HOSTED_REPO_DELETE");
        let ps_hook = r#"{"CommandLine":"Remove-Item -Recurse -Force C:\\"}"#;
        assert_blocked(ps_hook, "ROOT_HOME_DELETE");
    }

    #[test]
    fn allows_safe_commands() {
        assert_allowed("rm -rf ./target");
        assert_allowed("rm -rf node_modules");
        assert_allowed("rm -rf /tmp/camelot-build-cache");
        assert_allowed(r"Remove-Item -Recurse -Force .\dist");
        assert_allowed(r"rd /s /q build");
        assert_allowed("dd if=/dev/zero of=./test.img bs=1M count=4");
        assert_allowed("dd if=/dev/zero of=/dev/null bs=1M count=1");
        assert_allowed("git format-patch -1 HEAD");
        assert_allowed("git push origin main");
        assert_allowed("git push --force origin feature/track-5");
        assert_allowed("cargo test --workspace");
        assert_allowed(r#"{"tool_input":{"command":"git status --short"}}"#);
    }

    #[test]
    fn serializes_valid_structured_json() {
        let allow_json = GuardVerdict::allow().to_json();
        assert!(allow_json.starts_with(r#"{"decision":"ALLOW","rule":"NONE","reason":""#));
        assert!(allow_json.ends_with("}"));

        let block_json = evaluate_command("rm -rf /").to_json();
        assert!(block_json.contains(r#""decision":"BLOCK""#));
        assert!(block_json.contains(r#""rule":"ROOT_HOME_DELETE""#));
    }
}
