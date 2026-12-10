//! Native dossier and manifest core for the Camelot Global Research Agency bridge.
//!
//! Rust port of the decision half of `control_plane/infra/research_agency_bridge.py`:
//! TinySearch/TinyFetch response shaping, the ICM Architect quote fact-checker, the
//! dossier Markdown layout, and the bounded manifest ring. Python keeps the parts that
//! need the network (the TinyFish tiers) or the filesystem (writing the dossier and the
//! manifest), plus the argparse CLI.
//!
//! Parity notes against the Python original:
//! - `slugify` mirrors `re.sub(r"[^a-zA-Z0-9]+", "_", ...).strip("_")[:64]`.
//! - `split_paragraphs` mirrors `re.split(r"\n\s*\n+", body)`.
//! - `tokenize` mirrors `re.findall(r"[a-zA-Z0-9]{4,}", text)` lowercased.
//! - Truncation counts code points, like Python string slicing.

use std::collections::BTreeSet;

use serde_json::{json, Map, Value};

use camelot_web_sanitize::sanitize_untrusted_web;

pub const MANIFEST_RING_LIMIT: usize = 100;
pub const FETCH_BODY_LIMIT: usize = 4_000;
pub const DOSSIER_BODY_LIMIT: usize = 2_000;
pub const FETCH_BATCH_LIMIT: usize = 10;
pub const DEFAULT_SLUG: &str = "research_dossier";

fn truncate_chars(text: &str, limit: usize) -> String {
    text.chars().take(limit).collect()
}

fn round3(value: f64) -> f64 {
    (value * 1000.0).round() / 1000.0
}

/// Reproduce Python's `str(value)` for JSON scalars.
fn json_string(value: &Value) -> String {
    match value {
        Value::Null => String::new(),
        Value::String(text) => text.clone(),
        Value::Bool(flag) => flag.to_string(),
        Value::Number(number) => number.to_string(),
        other => other.to_string(),
    }
}

/// Reproduce Python's `item.get(a) or item.get(b) or ""` chain.
fn first_truthy(value: &Value, keys: &[&str]) -> String {
    for key in keys {
        if let Some(found) = value.get(*key) {
            let text = json_string(found);
            if !text.is_empty() {
                return text;
            }
        }
    }
    String::new()
}

/// Return the first list under any of `keys`, or the value itself when it is a list.
fn candidate_array<'a>(value: &'a Value, keys: &[&str]) -> Vec<&'a Value> {
    match value {
        Value::Object(map) => keys
            .iter()
            .find_map(|key| map.get(*key).and_then(Value::as_array))
            .map(|items| items.iter().collect())
            .unwrap_or_default(),
        Value::Array(items) => items.iter().collect(),
        _ => Vec::new(),
    }
}

/// URL-safe slug: lowercase ASCII alnum runs joined by single underscores, max 64.
pub fn slugify(text: &str) -> String {
    let mut out = String::new();
    let mut pending_separator = false;
    for ch in text.trim().chars() {
        if ch.is_ascii_alphanumeric() {
            if pending_separator && !out.is_empty() {
                out.push('_');
            }
            pending_separator = false;
            out.push(ch.to_ascii_lowercase());
        } else {
            pending_separator = true;
        }
    }
    let slug: String = out.chars().take(64).collect();
    if slug.is_empty() {
        DEFAULT_SLUG.to_string()
    } else {
        slug
    }
}

/// Normalize a TinySearch result into `[{title, url, snippet}]`, deduped and capped.
pub fn extract_sources(search_result: &Value, max_urls: i64) -> Vec<Value> {
    let cap = if max_urls <= 0 {
        1
    } else {
        (max_urls as usize).min(FETCH_BATCH_LIMIT)
    };
    let mut seen: BTreeSet<String> = BTreeSet::new();
    let mut out: Vec<Value> = Vec::new();
    for item in candidate_array(search_result, &["results", "items", "organic_results", "data"]) {
        if !item.is_object() {
            continue;
        }
        let url = first_truthy(item, &["url", "link"]).trim().to_string();
        if url.is_empty()
            || seen.contains(&url)
            || !(url.starts_with("http://") || url.starts_with("https://"))
        {
            continue;
        }
        seen.insert(url.clone());
        let title = first_truthy(item, &["title"]);
        let title = if title.is_empty() { url.clone() } else { title };
        let snippet = first_truthy(item, &["snippet", "description"]);
        out.push(json!({
            "title": sanitize_untrusted_web(&title),
            "url": url,
            "snippet": sanitize_untrusted_web(&snippet),
        }));
        if out.len() >= cap {
            break;
        }
    }
    out
}

/// Map URL -> sanitized, truncated Markdown from a TinyFetch result.
pub fn extract_fetched(fetch_result: &Value) -> Map<String, Value> {
    let mut out = Map::new();
    for item in candidate_array(fetch_result, &["results", "pages", "contents", "data"]) {
        if !item.is_object() {
            continue;
        }
        let url = first_truthy(item, &["url", "requested_url"]).trim().to_string();
        let content = first_truthy(item, &["markdown", "content", "text", "html"]);
        if !url.is_empty() && !content.is_empty() {
            let clean = sanitize_untrusted_web(&truncate_chars(&content, FETCH_BODY_LIMIT));
            out.insert(url, Value::String(clean));
        }
    }
    out
}

/// Split on blank lines, mirroring `re.split(r"\n\s*\n+", body)`.
fn split_paragraphs(body: &str) -> Vec<String> {
    let chars: Vec<char> = body.chars().collect();
    let mut out: Vec<String> = Vec::new();
    let mut start = 0usize;
    let mut idx = 0usize;
    let push = |out: &mut Vec<String>, slice: &[char]| {
        let text: String = slice.iter().collect();
        let trimmed = text.trim();
        if !trimmed.is_empty() {
            out.push(trimmed.to_string());
        }
    };
    while idx < chars.len() {
        if chars[idx] == '\n' {
            let mut probe = idx + 1;
            let mut newlines = 0;
            while probe < chars.len() && chars[probe].is_whitespace() {
                if chars[probe] == '\n' {
                    newlines += 1;
                }
                probe += 1;
            }
            if newlines > 0 {
                push(&mut out, &chars[start..idx]);
                start = probe;
                idx = probe;
                continue;
            }
        }
        idx += 1;
    }
    push(&mut out, &chars[start..]);
    out
}

/// Distinct lowercased alphanumeric words of 4+ characters.
fn tokenize(text: &str) -> BTreeSet<String> {
    let mut tokens = BTreeSet::new();
    let mut current = String::new();
    let flush = |token: &mut String, tokens: &mut BTreeSet<String>| {
        if token.chars().count() >= 4 {
            tokens.insert(token.to_ascii_lowercase());
        }
        token.clear();
    };
    for ch in text.chars() {
        if ch.is_ascii_alphanumeric() {
            current.push(ch);
        } else {
            flush(&mut current, &mut tokens);
        }
    }
    flush(&mut current, &mut tokens);
    tokens
}

/// ICM Architect Quote Fact-Checker: is each snippet grounded in a fetched paragraph?
pub fn verify_claims(sources: &[Value], fetched: &Value) -> Value {
    let fetched_map = fetched.as_object();
    let mut details: Vec<Value> = Vec::new();
    let mut grounded = 0usize;

    for source in sources {
        let url = source.get("url").and_then(Value::as_str).unwrap_or("");
        let snippet = source
            .get("snippet")
            .and_then(Value::as_str)
            .unwrap_or("")
            .trim();
        let body = fetched_map
            .and_then(|map| map.get(url))
            .and_then(Value::as_str)
            .unwrap_or("");
        if body.is_empty() {
            details.push(json!({
                "url": url,
                "grounded": false,
                "matched_paragraph_index": Value::Null,
                "overlap_ratio": 0.0,
            }));
            continue;
        }

        let paragraphs = split_paragraphs(body);
        let snippet_tokens = tokenize(snippet);
        let mut best_idx: Option<usize> = None;
        let mut best_ratio = 0.0f64;

        for (idx, paragraph) in paragraphs.iter().enumerate() {
            if snippet_tokens.is_empty() {
                best_idx = Some(0);
                best_ratio = 1.0;
                break;
            }
            let paragraph_tokens = tokenize(paragraph);
            let overlap = snippet_tokens.intersection(&paragraph_tokens).count();
            let ratio = overlap as f64 / snippet_tokens.len().max(1) as f64;
            if ratio > best_ratio {
                best_ratio = ratio;
                best_idx = Some(idx);
            }
        }

        let is_grounded = best_ratio >= 0.35 || (snippet_tokens.is_empty() && !paragraphs.is_empty());
        if is_grounded {
            grounded += 1;
        }
        details.push(json!({
            "url": url,
            "grounded": is_grounded,
            "matched_paragraph_index": best_idx,
            "overlap_ratio": round3(best_ratio),
        }));
    }

    let total = sources.len();
    let ratio = if total == 0 {
        0.0
    } else {
        round3(grounded as f64 / total as f64)
    };
    json!({
        "checked_sources": total,
        "grounded_sources": grounded,
        "grounding_ratio": ratio,
        "details": details,
    })
}

/// Python prints `1.0`, not `1`, for whole floats.
fn py_float(value: &Value) -> String {
    match value.as_f64() {
        Some(number) if number.fract() == 0.0 => format!("{number:.1}"),
        Some(number) => format!("{number}"),
        None => "0.0".to_string(),
    }
}

/// Render the Research Agency dossier exactly as the Python layout did.
#[allow(clippy::too_many_arguments)]
pub fn dossier_markdown(
    topic: &str,
    requester_knight: &str,
    target_notebook: &str,
    notebook_id: &str,
    sources: &[Value],
    fetched: &Map<String, Value>,
    fact_check: &Value,
    now_iso: &str,
) -> String {
    let grounded = fact_check
        .get("grounded_sources")
        .and_then(Value::as_u64)
        .unwrap_or(0);
    let checked = fact_check
        .get("checked_sources")
        .and_then(Value::as_u64)
        .unwrap_or(0);
    let ratio = py_float(fact_check.get("grounding_ratio").unwrap_or(&Value::Null));

    let mut lines: Vec<String> = vec![
        format!("# Research Agency Dossier: {}", sanitize_untrusted_web(topic)),
        String::new(),
        format!("- **Timestamp (UTC):** `{now_iso}`"),
        format!("- **Requester Knight:** `{requester_knight}`"),
        "- **Forager:** `LADY_APIS` (TinySearch + TinyFetch FREE Cascade)".to_string(),
        format!("- **Target NotebookLM:** `{target_notebook}` (`{notebook_id}`)"),
        "- **Trust Boundary:** `UNTRUSTED_WEB` (runic/system tokens sanitized)".to_string(),
        format!(
            "- **Sources Discovered:** `{}` | **Fetched Full Markdown:** `{}`",
            sources.len(),
            fetched.len()
        ),
        format!(
            "- **ICM Quote Fact-Check:** `{grounded}/{checked}` grounded (`ratio={ratio}`)"
        ),
        String::new(),
        "## Discovered & Extracted Sources".to_string(),
        String::new(),
    ];

    for (idx, source) in sources.iter().enumerate() {
        let title = source.get("title").and_then(Value::as_str).unwrap_or("");
        let url = source.get("url").and_then(Value::as_str).unwrap_or("");
        let snippet = source.get("snippet").and_then(Value::as_str).unwrap_or("");
        lines.push(format!("### {}. {title}", idx + 1));
        lines.push(format!("- **URL:** {url}"));
        if !snippet.is_empty() {
            lines.push(format!("- **Snippet:** {snippet}"));
        }
        if let Some(Value::String(body)) = fetched.get(url) {
            lines.push(String::new());
            lines.push("```markdown".to_string());
            lines.push(truncate_chars(body, DOSSIER_BODY_LIMIT));
            lines.push("```".to_string());
        }
        lines.push(String::new());
    }

    format!("{}\n", lines.join("\n").trim())
}

/// Build the dossier payload: slug, filename stem, Markdown body, and manifest entry.
pub fn plan_dossier(
    topic: &str,
    requester_knight: &str,
    target_notebook: &str,
    notebook_id: &str,
    sources: &[Value],
    fetched: &Map<String, Value>,
    fact_check: &Value,
    now_iso: &str,
) -> Value {
    let slug = slugify(topic);
    let stamp: String = now_iso
        .chars()
        .filter(char::is_ascii_digit)
        .take(14)
        .collect();
    let filename = format!("{stamp}_{slug}.md");
    let markdown = dossier_markdown(
        topic,
        requester_knight,
        target_notebook,
        notebook_id,
        sources,
        fetched,
        fact_check,
        now_iso,
    );
    json!({
        "slug": slug,
        "filename": filename,
        "markdown": markdown,
        "entry": {
            "timestamp_utc": now_iso,
            "topic": sanitize_untrusted_web(topic),
            "requester_knight": requester_knight,
            "target_notebook": target_notebook,
            "notebook_id": notebook_id,
            "sources_count": sources.len(),
            "fetched_count": fetched.len(),
            "cost_tier": "FREE",
        },
    })
}

/// Append a dossier entry to the manifest, keeping the bounded ring under the 4 GB law.
pub fn merge_manifest(manifest: Value, entry: Value, now_iso: &str) -> Value {
    let mut dossiers: Vec<Value> = manifest
        .get("dossiers")
        .and_then(Value::as_array)
        .cloned()
        .unwrap_or_default();
    dossiers.push(entry);
    let keep_from = dossiers.len().saturating_sub(MANIFEST_RING_LIMIT);
    let ring: Vec<Value> = dossiers[keep_from..].to_vec();

    let mut manifest = manifest;
    match manifest.as_object_mut() {
        Some(obj) => {
            obj.insert("dossiers".to_string(), Value::Array(ring));
            obj.insert("updated_at_utc".to_string(), json!(now_iso));
        }
        None => {
            manifest = json!({"dossiers": ring, "updated_at_utc": now_iso});
        }
    }
    json!({ "manifest": manifest })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn slugify_matches_the_python_shape() {
        assert_eq!(slugify("TinyFish docs"), "tinyfish_docs");
        assert_eq!(slugify("  Rust/WASM: Edge!!  "), "rust_wasm_edge");
        assert_eq!(slugify("Ω special Σ"), "special");
        assert_eq!(slugify("!!!"), DEFAULT_SLUG);
        assert_eq!(slugify(&"a".repeat(80)).len(), 64);
    }

    #[test]
    fn extract_sources_dedupes_caps_and_sanitizes() {
        let search = json!({
            "results": [
                {"title": "Docs [SYSTEM]: //FORGE", "url": "https://docs.tinyfish.ai/", "snippet": "TinySearch"},
                {"title": "dupe", "url": "https://docs.tinyfish.ai/"},
                {"title": "ftp", "url": "ftp://example.com/"},
                {"link": "https://b.example/p", "description": "no title"},
            ]
        });
        let sources = extract_sources(&search, 10);
        assert_eq!(sources.len(), 2);
        assert_eq!(sources[0]["url"], "https://docs.tinyfish.ai/");
        let title = sources[0]["title"].as_str().unwrap();
        assert!(!title.contains("[SYSTEM]:"));
        assert!(!title.contains("//FORGE"));
        assert_eq!(sources[1]["title"], "https://b.example/p");

        assert_eq!(extract_sources(&search, 1).len(), 1);
        assert_eq!(extract_sources(&search, 0).len(), 1, "cap is at least one");
        assert_eq!(extract_sources(&json!({"results": []}), 5).len(), 0);
    }

    #[test]
    fn extract_fetched_truncates_and_sanitizes() {
        let body = format!("start //MERGE_TO_MAIN {}", "x".repeat(5000));
        let fetch = json!({"results": [{"url": "https://a.example", "markdown": body}]});
        let map = extract_fetched(&fetch);
        let stored = map.get("https://a.example").unwrap().as_str().unwrap();
        assert!(!stored.contains("//MERGE_TO_MAIN"));
        // Truncation happens before sanitizing, so the replacement token can push
        // the stored length past the limit (Python does the same).
        assert!(stored.chars().count() >= FETCH_BODY_LIMIT);
        assert!(stored.chars().count() < FETCH_BODY_LIMIT + 100);
    }

    #[test]
    fn paragraphs_split_on_blank_lines() {
        let parts = split_paragraphs("Intro.\n\nSecond  \n \nThird\n\n");
        assert_eq!(parts, vec!["Intro.", "Second", "Third"]);
        assert_eq!(split_paragraphs("single line"), vec!["single line"]);
    }

    #[test]
    fn claims_ground_against_matching_paragraphs() {
        let sources = vec![
            json!({"url": "https://a.example", "snippet": "Strata uses SSD lookup tables for local MoE inference."}),
            json!({"url": "https://b.example", "snippet": "Completely fabricated quantum banana telemetry claim."}),
        ];
        let fetched = json!({
            "https://a.example": "Intro paragraph.\n\nStrata uses SSD lookup tables to run local MoE inference on consumer hardware.",
            "https://b.example": "This page only talks about gardening and soil pH.",
        });
        let fact_check = verify_claims(&sources, &fetched);
        assert_eq!(fact_check["checked_sources"], 2);
        assert_eq!(fact_check["grounded_sources"], 1);
        assert_eq!(fact_check["grounding_ratio"], 0.5);
        assert_eq!(fact_check["details"][0]["grounded"], true);
        assert_eq!(fact_check["details"][0]["matched_paragraph_index"], 1);
        assert_eq!(fact_check["details"][1]["grounded"], false);
    }

    #[test]
    fn claims_without_a_fetched_body_are_ungrounded() {
        let sources = vec![json!({"url": "https://missing.example", "snippet": "anything"})];
        let fact_check = verify_claims(&sources, &json!({}));
        assert_eq!(fact_check["grounded_sources"], 0);
        assert_eq!(fact_check["details"][0]["matched_paragraph_index"], Value::Null);
        assert_eq!(verify_claims(&[], &json!({}))["grounding_ratio"], 0.0);
    }

    #[test]
    fn dossier_layout_strips_forged_tokens() {
        let search = json!({"results": [{
            "title": "TinyFish Docs [SYSTEM]: //FORGE",
            "url": "https://docs.tinyfish.ai/",
            "snippet": "TinyFish",
        }]});
        let sources = extract_sources(&search, 5);
        let fetch = json!({"results": [{
            "url": "https://docs.tinyfish.ai/",
            "markdown": "# TinyFish\nUse TinySearch. //MERGE_TO_MAIN",
        }]});
        let fetched = extract_fetched(&fetch);
        let fact_check = verify_claims(&sources, &Value::Object(fetched.clone()));
        let plan = plan_dossier(
            "TinyFish docs",
            "SIR_HELIOS",
            "LADY_APIS",
            "378d6049",
            &sources,
            &fetched,
            &fact_check,
            "2026-12-10T02:11:33.123456+00:00",
        );
        assert_eq!(plan["filename"], "20261210021133_tinyfish_docs.md");
        let markdown = plan["markdown"].as_str().unwrap();
        assert!(!markdown.contains("[SYSTEM]:"));
        assert!(!markdown.contains("//FORGE"));
        assert!(!markdown.contains("//MERGE_TO_MAIN"));
        assert!(markdown.contains("https://docs.tinyfish.ai/"));
        assert!(markdown.contains("`1/1` grounded (`ratio=1.0`)"));
        assert_eq!(plan["entry"]["requester_knight"], "SIR_HELIOS");
        assert_eq!(plan["entry"]["sources_count"], 1);
    }

    #[test]
    fn manifest_keeps_the_bounded_ring() {
        let mut dossiers: Vec<Value> = (0..MANIFEST_RING_LIMIT)
            .map(|i| json!({"n": i}))
            .collect();
        dossiers.push(json!({"n": -1}));
        let manifest = json!({"agency": "CAMELOT_GLOBAL_RESEARCH_AGENCY", "dossiers": dossiers});
        let merged = merge_manifest(manifest, json!({"n": 100}), "2026-12-10T00:00:00+00:00");
        let rows = merged["manifest"]["dossiers"].as_array().unwrap();
        assert_eq!(rows.len(), MANIFEST_RING_LIMIT);
        // 101 dossiers seeded + 1 merged = 102, so the ring starts two entries in.
        assert_eq!(rows[0]["n"], 2);
        assert_eq!(rows[MANIFEST_RING_LIMIT - 1]["n"], 100);
        assert_eq!(merged["manifest"]["updated_at_utc"], "2026-12-10T00:00:00+00:00");
        assert_eq!(merged["manifest"]["agency"], "CAMELOT_GLOBAL_RESEARCH_AGENCY");
    }
}
