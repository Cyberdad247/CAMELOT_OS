// SPDX-License-Identifier: MIT
// crates/headartworks-olfactory/src/main.rs
// CLI Driver for Head Artworks SIMD Olfactory Tensor Engine

use headartworks_olfactory::{match_olfactory_intent, ScentQuery};
use std::env;
use std::io::{self, Read};

fn main() {
    let args: Vec<String> = env::args().collect();
    let query = if args.len() > 1 {
        let intent = args[1].clone();
        let mood = if args.len() > 2 {
            args[2].clone()
        } else {
            String::new()
        };
        let category = if args.len() > 3 {
            Some(args[3].clone())
        } else {
            None
        };
        ScentQuery {
            intent,
            mood,
            category,
        }
    } else {
        // Read JSON payload from stdin
        let mut buffer = String::new();
        if let Ok(_) = io::stdin().read_to_string(&mut buffer) {
            serde_json::from_str(&buffer).unwrap_or(ScentQuery {
                intent: "Unwind".to_string(),
                mood: "Peaceful".to_string(),
                category: None,
            })
        } else {
            ScentQuery {
                intent: "Unwind".to_string(),
                mood: "Peaceful".to_string(),
                category: None,
            }
        }
    };

    let result = match_olfactory_intent(&query);
    println!("{}", serde_json::to_string(&result).unwrap());
}
