use camelot_openmontage::{get_next_stage, get_stage_order, load_pipeline};
use std::path::PathBuf;

fn usage() -> ! {
    eprintln!("camelot-openmontage (Rust OpenMontage governance core)");
    eprintln!("Usage:");
    eprintln!("  validate-pipeline <defs_dir> <name>");
    eprintln!("  stage-order <defs_dir> <name>");
    eprintln!("  next-stage <base_dir> <project_id> <pipeline_type> <defs_dir>");
    std::process::exit(2);
}

fn main() {
    let args: Vec<String> = std::env::args().skip(1).collect();
    if args.is_empty() {
        usage();
    }
    let result: Result<(), String> = match args[0].as_str() {
        "validate-pipeline" if args.len() == 3 => (|| {
            let manifest = load_pipeline(&PathBuf::from(&args[1]), &args[2])?;
            println!(
                "ok: {} v{} ({} stages)",
                manifest.name,
                manifest.version,
                manifest.stages.len()
            );
            Ok(())
        })(),
        "stage-order" if args.len() == 3 => (|| {
            let manifest = load_pipeline(&PathBuf::from(&args[1]), &args[2])?;
            println!("{}", get_stage_order(&manifest).join(","));
            Ok(())
        })(),
        "next-stage" if args.len() == 5 => (|| {
            let base = PathBuf::from(&args[1]);
            let defs = PathBuf::from(&args[4]);
            let next = get_next_stage(&base, &args[2], Some(&args[3]), &defs)
                .map_err(|e| e.to_string())?;
            println!("{}", next.unwrap_or_else(|| "none".into()));
            Ok(())
        })(),
        _ => usage(),
    };
    if let Err(err) = result {
        eprintln!("error: {err}");
        std::process::exit(1);
    }
}
