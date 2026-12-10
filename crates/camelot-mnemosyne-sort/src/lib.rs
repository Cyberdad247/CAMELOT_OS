//! Lady Mnemosyne deterministic multi-notebook relevance scorer.
//!
//! Rust port of `control_plane/infra/mnemosyne_sorting_engine.py`. The scoring
//! is a pure function: given the notebook catalog and some text, produce the
//! same ranked routing plan every time, with zero LLM tokens. The Python side
//! keeps its credential and web-sanitizing glue; everything O(N*T) lives here.
//!
//! Parity notes: the Python original uses `re.IGNORECASE` on lowercased text,
//! so only ASCII alphanumerics can start a token, and score rounding is
//! Python's banker's rounding (`round(x, 2)`).

use std::collections::{BTreeSet, HashMap};

pub const GOVERNOR: &str = "LADY_MNEMOSYNE";
pub const WORLDTREE_ROOT_UUID: &str = "a0a4bfb9-e847-4c38-be39-7aee398f0795";

const STOPWORDS: &[&str] = &[
    "the", "and", "for", "with", "that", "this", "from", "into", "your", "have", "will", "been",
    "about", "http", "https", "www", "com", "org", "html", "json", "markdown", "system", "data",
    "code", "file",
];

fn is_stopword(tok: &str) -> bool {
    STOPWORDS.contains(&tok)
}

/// One UUID-deduplicated NotebookLM target in the WorldTree.
#[derive(Debug, Clone)]
pub struct NotebookTarget {
    pub target_id: String,
    pub notebook_id: String,
    pub target_kind: String,
    pub vfs_path: String,
    pub domain_tags: Vec<String>,
    pub aliases: Vec<String>,
}

impl NotebookTarget {
    /// Build a target from a JSON object, mirroring the fields the Python
    /// dataclass carries across the shim boundary.
    pub fn from_json(row: &serde_json::Value) -> Option<Self> {
        let field = |k: &str| row.get(k).and_then(|v| v.as_str()).unwrap_or("").to_string();
        let mut domain_tags: Vec<String> = row
            .get("domain_tags")
            .and_then(|v| v.as_array())
            .map(|a| {
                a.iter()
                    .filter_map(|t| t.as_str())
                    .map(|t| t.trim().to_lowercase())
                    .filter(|t| !t.is_empty())
                    .collect()
            })
            .unwrap_or_default();
        domain_tags.sort();
        domain_tags.dedup();

        let aliases = row
            .get("aliases")
            .and_then(|v| v.as_array())
            .map(|a| a.iter().filter_map(|t| t.as_str()).map(String::from).collect())
            .unwrap_or_default();

        Some(Self {
            target_id: field("target_id"),
            notebook_id: field("notebook_id"),
            target_kind: field("target_kind"),
            vfs_path: field("vfs_path"),
            domain_tags,
            aliases,
        })
    }
}

/// Python's `round(x, 2)` is half-to-even, not half-away-from-zero.
fn round2(x: f64) -> f64 {
    let scaled = x * 100.0;
    let floor = scaled.floor();
    let frac = scaled - floor;
    let rounded = if (frac - 0.5).abs() < 1e-9 {
        if (floor as i64) % 2 == 0 {
            floor
        } else {
            floor + 1.0
        }
    } else {
        scaled.round()
    };
    rounded / 100.0
}

/// Count meaningful tokens, including the sub-parts of `snake_case` and
/// `kebab-case` identifiers (those parts are strong routing signals).
pub fn tokenize_counts(text: &str) -> HashMap<String, usize> {
    let lower = text.to_lowercase();
    let mut counts: HashMap<String, usize> = HashMap::new();
    let mut tokens: Vec<String> = Vec::new();
    let mut cur = String::new();

    for ch in lower.chars() {
        let continues = ch.is_ascii_alphanumeric() || ch == '_' || ch == '+' || ch == '-';
        if continues {
            cur.push(ch);
        } else if !cur.is_empty() {
            tokens.push(std::mem::take(&mut cur));
        }
    }
    if !cur.is_empty() {
        tokens.push(cur);
    }

    for tok in tokens {
        // The Python regex requires at least two characters.
        if tok.len() < 2 || is_stopword(&tok) {
            continue;
        }
        *counts.entry(tok.clone()).or_insert(0) += 1;
        if tok.contains('_') || tok.contains('-') {
            for part in tok.split(['_', '-']).filter(|p| !p.is_empty()) {
                if part.len() >= 3 && !is_stopword(part) {
                    *counts.entry(part.to_string()).or_insert(0) += 1;
                }
            }
        }
    }
    counts
}

/// SIR_GHOST guard: raw credential / private-key material must never be routed
/// to a cloud notebook.
pub fn contains_secret(text: &str) -> bool {
    let lower = text.to_lowercase();
    let bytes = lower.as_bytes();

    fn run_len(bytes: &[u8], start: usize, allow_dash: bool) -> usize {
        bytes[start..]
            .iter()
            .take_while(|b| b.is_ascii_alphanumeric() || (allow_dash && (**b == b'_' || **b == b'-')))
            .count()
    }

    let mut i = 0;
    while i < bytes.len() {
        let rest = &bytes[i..];
        if rest.starts_with(b"sk-") && run_len(bytes, i + 3, true) >= 16 {
            return true;
        }
        if rest.starts_with(b"ghp_") && run_len(bytes, i + 4, false) >= 20 {
            return true;
        }
        if rest.starts_with(b"akia") && run_len(bytes, i + 4, false) >= 16 {
            return true;
        }
        if rest.starts_with(b"-----begin ") {
            let tail = &lower[i + 11..];
            if tail.starts_with("private key-----")
                || tail.starts_with("rsa private key-----")
                || tail.starts_with("ec private key-----")
                || tail.starts_with("openssh private key-----")
            {
                return true;
            }
        }
        i += 1;
    }
    false
}

/// Minimal SHA-256 so the crate stays dependency-light and offline-buildable.
pub fn sha256_hex(data: &[u8]) -> String {
    const K: [u32; 64] = [
        0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4,
        0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe,
        0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f,
        0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7,
        0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc,
        0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b,
        0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116,
        0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
        0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7,
        0xc67178f2,
    ];
    let mut h: [u32; 8] = [
        0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab,
        0x5be0cd19,
    ];

    let mut msg = data.to_vec();
    let bit_len = (data.len() as u64) * 8;
    msg.push(0x80);
    while msg.len() % 64 != 56 {
        msg.push(0);
    }
    msg.extend_from_slice(&bit_len.to_be_bytes());

    for chunk in msg.chunks(64) {
        let mut w = [0u32; 64];
        for (i, word) in chunk.chunks(4).enumerate() {
            w[i] = u32::from_be_bytes([word[0], word[1], word[2], word[3]]);
        }
        for i in 16..64 {
            let s0 = w[i - 15].rotate_right(7) ^ w[i - 15].rotate_right(18) ^ (w[i - 15] >> 3);
            let s1 = w[i - 2].rotate_right(17) ^ w[i - 2].rotate_right(19) ^ (w[i - 2] >> 10);
            w[i] = w[i - 16]
                .wrapping_add(s0)
                .wrapping_add(w[i - 7])
                .wrapping_add(s1);
        }

        let (mut a, mut b, mut c, mut d, mut e, mut f, mut g, mut hh) =
            (h[0], h[1], h[2], h[3], h[4], h[5], h[6], h[7]);
        for i in 0..64 {
            let s1 = e.rotate_right(6) ^ e.rotate_right(11) ^ e.rotate_right(25);
            let ch = (e & f) ^ ((!e) & g);
            let t1 = hh
                .wrapping_add(s1)
                .wrapping_add(ch)
                .wrapping_add(K[i])
                .wrapping_add(w[i]);
            let s0 = a.rotate_right(2) ^ a.rotate_right(13) ^ a.rotate_right(22);
            let maj = (a & b) ^ (a & c) ^ (b & c);
            let t2 = s0.wrapping_add(maj);
            hh = g;
            g = f;
            f = e;
            e = d.wrapping_add(t1);
            d = c;
            c = b;
            b = a;
            a = t1.wrapping_add(t2);
        }
        h[0] = h[0].wrapping_add(a);
        h[1] = h[1].wrapping_add(b);
        h[2] = h[2].wrapping_add(c);
        h[3] = h[3].wrapping_add(d);
        h[4] = h[4].wrapping_add(e);
        h[5] = h[5].wrapping_add(f);
        h[6] = h[6].wrapping_add(g);
        h[7] = h[7].wrapping_add(hh);
    }

    h.iter().map(|x| format!("{x:08x}")).collect()
}

/// Score one source against every target and return the ranked routing plan.
/// The returned value is the exact JSON shape the Python caller expects.
pub fn sort_source_material(
    targets: &[NotebookTarget],
    title: &str,
    content: &str,
    explicit_tags: &[String],
    min_score: f64,
    max_targets: usize,
    source_ingest_threshold: f64,
) -> serde_json::Value {
    if contains_secret(&format!("{title}\n{content}")) {
        return serde_json::json!({
            "ok": false,
            "blocked_by": "SIR_GHOST",
            "reason": "Raw secret/private-key material detected — notebook routing refused.",
        });
    }

    let title = title.trim();
    let content = content.trim();
    let content_hash = sha256_hex(format!("{title}\n{content}").as_bytes());

    let title_counts = tokenize_counts(title);
    let body_counts = tokenize_counts(content);
    let extra_tags: std::collections::HashSet<String> = explicit_tags
        .iter()
        .map(|t| t.trim().to_lowercase())
        .filter(|t| !t.is_empty())
        .collect();
    let lower_title = title.to_lowercase();
    let lower_body = content.to_lowercase();

    struct Match {
        score: f64,
        target_id: String,
        notebook_id: String,
        target_kind: String,
        vfs_path: String,
        matched_tags: Vec<String>,
        aliases: Vec<String>,
    }

    let mut matches: Vec<Match> = Vec::new();

    for target in targets {
        let mut score = 0.0f64;
        let mut matched_tags: BTreeSet<String> = BTreeSet::new();

        let id_lower = target.target_id.to_lowercase();
        let id_forms = [
            id_lower.clone(),
            id_lower.replace('_', " "),
            id_lower.replace('-', " "),
        ];
        if id_forms.iter().any(|form| {
            form.chars().count() >= 4 && (lower_title.contains(form) || lower_body.contains(form))
        }) {
            score += 5.0;
            matched_tags.insert(format!("id:{}", target.target_id));
        }

        for tag in &target.domain_tags {
            let tag_spaced = tag.replace('_', " ").replace('-', " ");
            let in_extra = extra_tags.contains(tag);
            let in_title = title_counts.contains_key(tag)
                || (tag_spaced.chars().count() >= 4 && lower_title.contains(&tag_spaced));
            let in_body = body_counts.contains_key(tag)
                || (tag_spaced.chars().count() >= 4 && lower_body.contains(&tag_spaced));

            if in_extra {
                score += 4.0;
                matched_tags.insert(tag.clone());
            } else if in_title {
                score += 4.5;
                matched_tags.insert(tag.clone());
            } else if in_body {
                let freq = *body_counts.get(tag).unwrap_or(&1);
                score += 3.0 + (2.0f64).min((freq as f64 - 1.0) * 0.25);
                matched_tags.insert(tag.clone());
            } else if tag.contains('_') || tag.contains('-') {
                let parts: Vec<&str> = tag
                    .split(['_', '-'])
                    .filter(|p| p.chars().count() >= 4 && !is_stopword(p))
                    .collect();
                let hit_parts: Vec<&str> = parts
                    .into_iter()
                    .filter(|p| title_counts.contains_key(*p) || body_counts.contains_key(*p))
                    .collect();
                if !hit_parts.is_empty() {
                    score += 1.2 * hit_parts.len() as f64;
                    matched_tags.insert(format!("{tag}~{}", hit_parts.join("+")));
                }
            }
        }

        if score >= min_score {
            matches.push(Match {
                score,
                target_id: target.target_id.clone(),
                notebook_id: target.notebook_id.clone(),
                target_kind: target.target_kind.clone(),
                vfs_path: target.vfs_path.clone(),
                matched_tags: matched_tags.into_iter().take(10).collect(),
                aliases: target.aliases.clone(),
            });
        }
    }

    matches.sort_by(|a, b| {
        b.score
            .total_cmp(&a.score)
            .then_with(|| a.target_id.cmp(&b.target_id))
    });
    let candidates = matches.len();
    let selected: Vec<serde_json::Value> = matches
        .into_iter()
        .take(max_targets.max(1))
        .map(|m| {
            let ingest_mode = if m.score >= source_ingest_threshold {
                "source"
            } else {
                "note"
            };
            serde_json::json!({
                "target_id": m.target_id,
                "notebook_id": m.notebook_id,
                "target_kind": m.target_kind,
                "vfs_path": m.vfs_path,
                "score": round2(m.score),
                "ingest_mode": ingest_mode,
                "matched_tags": m.matched_tags,
                "aliases": m.aliases,
            })
        })
        .collect();

    serde_json::json!({
        "ok": true,
        "governor": GOVERNOR,
        "title": title,
        "content_hash": content_hash,
        "catalog_size": targets.len(),
        "candidates_above_threshold": candidates,
        "selected_count": selected.len(),
        "routes": selected,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn target(id: &str, kind: &str, tags: &[&str]) -> NotebookTarget {
        NotebookTarget {
            target_id: id.to_string(),
            notebook_id: format!("nb-{id}"),
            target_kind: kind.to_string(),
            vfs_path: format!("vfs://{id}/"),
            domain_tags: tags.iter().map(|t| t.to_string()).collect(),
            aliases: Vec::new(),
        }
    }

    #[test]
    fn tokenizer_indexes_identifier_parts() {
        let counts = tokenize_counts("Deploy the bifrost_gateway worker");
        assert_eq!(counts.get("bifrost_gateway"), Some(&1));
        assert_eq!(counts.get("bifrost"), Some(&1));
        assert_eq!(counts.get("gateway"), Some(&1));
        assert!(!counts.contains_key("the"));
    }

    #[test]
    fn secret_material_is_blocked() {
        assert!(contains_secret("key: sk-abcdefghijklmnopqrstuvwx"));
        assert!(contains_secret("-----BEGIN OPENSSH PRIVATE KEY-----"));
        assert!(!contains_secret("a normal sentence about sorting"));
    }

    #[test]
    fn sha256_matches_known_digest() {
        assert_eq!(
            sha256_hex(b"abc"),
            "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
        );
    }

    #[test]
    fn ranks_by_title_hit_then_identity() {
        let targets = vec![
            target("sir_boris", "knight", &["rust", "forge"]),
            target("lady_apis", "knight", &["rust", "api"]),
            target("sir_ghost", "knight", &["secrets"]),
        ];
        let out = sort_source_material(&targets, "Rust forge notes", "rust forge work", &[], 2.5, 6, 6.0);
        assert_eq!(out["ok"], true);
        let routes = out["routes"].as_array().unwrap();
        assert_eq!(routes[0]["target_id"], "sir_boris");
        assert_eq!(routes[0]["ingest_mode"], "source");
        assert_eq!(out["content_hash"].as_str().unwrap().len(), 64);
    }

    #[test]
    fn respects_min_score_and_max_targets() {
        let targets = vec![
            target("a_knight", "knight", &["quantum"]),
            target("b_knight", "knight", &["quantum"]),
        ];
        let out = sort_source_material(&targets, "quantum", "", &[], 2.5, 1, 6.0);
        assert_eq!(out["candidates_above_threshold"], 2);
        assert_eq!(out["selected_count"], 1);
        assert_eq!(out["routes"][0]["target_id"], "a_knight");
    }

    #[test]
    fn explicit_tags_beat_body_hits() {
        let targets = vec![target("sir_sonus", "knight", &["audio"])];
        let out = sort_source_material(
            &targets,
            "unrelated",
            "unrelated",
            &["AUDIO".to_string()],
            2.5,
            6,
            6.0,
        );
        assert_eq!(out["routes"][0]["score"], 4.0);
        assert_eq!(out["routes"][0]["ingest_mode"], "note");
    }
}
