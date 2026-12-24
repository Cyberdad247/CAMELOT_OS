// Camelot-OS OpenMontage Vulkan compute port (WGSL, runs on the Vulkan backend).
// Ported from OpenMontageInc/OpenMontage tools/cost_tracker.py (AGPL-3.0).
// Original shader code; no upstream code copied.

struct Entry {
    estimated_usd: f32,
    reserved_usd: f32,
    actual_usd: f32,
    status: u32,        // 0 estimated, 1 reserved, 2 completed, 3 failed, 4 refunded
    approved: u32,      // 1 if the tool was approved for paid use
    pad0: u32,
    pad1: u32,
    pad2: u32,
}

struct Config {
    budget_total_usd: f32,
    reserve_pct: f32,
    single_action_approval_usd: f32,
    require_approval_for_new_paid_tool: u32,
    mode: u32,          // 0 observe, 1 warn, 2 cap
    count: u32,
    pad0: u32,
    pad1: u32,
}

struct Totals {
    spent_micros: atomic<u32>,
    reserved_micros: atomic<u32>,
    pad0: u32,
    pad1: u32,
}

@group(0) @binding(0) var<storage, read> entries: array<Entry>;
@group(0) @binding(1) var<uniform> cfg: Config;
@group(0) @binding(2) var<storage, read_write> totals: Totals;
@group(0) @binding(3) var<storage, read_write> snapshot: array<f32, 4>;
@group(0) @binding(4) var<storage, read_write> decisions: array<u32>;

@compute @workgroup_size(64)
fn reduce_main(@builtin(global_invocation_id) gid: vec3<u32>) {
    let i = gid.x;
    if (i >= cfg.count) {
        return;
    }
    let e = entries[i];
    if (e.status == 2u || e.status == 3u) {
        atomicAdd(&totals.spent_micros, u32(round(e.actual_usd * 1000000.0)));
    } else if (e.status == 1u) {
        atomicAdd(&totals.reserved_micros, u32(round(e.reserved_usd * 1000000.0)));
    }
}

@compute @workgroup_size(1)
fn snapshot_main() {
    let spent = f32(atomicLoad(&totals.spent_micros)) / 1000000.0;
    let reserved = f32(atomicLoad(&totals.reserved_micros)) / 1000000.0;
    let remaining = cfg.budget_total_usd - spent - reserved;
    let holdback = cfg.budget_total_usd * cfg.reserve_pct;
    let usable = max(remaining - holdback, 0.0);
    snapshot[0] = f32(round(spent * 10000.0)) / 10000.0;
    snapshot[1] = f32(round(reserved * 10000.0)) / 10000.0;
    snapshot[2] = f32(round(remaining * 10000.0)) / 10000.0;
    snapshot[3] = f32(round(usable * 10000.0)) / 10000.0;
}

@compute @workgroup_size(64)
fn gate_main(@builtin(global_invocation_id) gid: vec3<u32>) {
    let i = gid.x;
    if (i >= cfg.count) {
        return;
    }
    let e = entries[i];
    var code = 0u;
    if (e.status != 0u) {
        code = 5u; // invalid state: only Estimated entries can reserve
    } else if (cfg.mode != 0u && e.estimated_usd > cfg.single_action_approval_usd) {
        code = 1u; // single-action approval required
    } else if (cfg.require_approval_for_new_paid_tool != 0u && e.estimated_usd > 0.0 && e.approved == 0u && cfg.mode != 0u) {
        code = 2u; // first paid use of tool requires approval
    } else if (e.estimated_usd > snapshot[3]) {
        if (cfg.mode == 2u) {
            code = 3u; // cap mode: budget exceeded
        } else if (cfg.mode == 1u) {
            code = 4u; // warn mode: reserve with warning
        }
    }
    decisions[i] = code;
}

// Serialized reservation: one invocation walks entries in order and commits
// each successful reserve to the running reserved total, so entries cannot
// oversubscribe the budget together. Writes the post-reservation snapshot.
@compute @workgroup_size(1)
fn batch_main() {
    let spent = f32(atomicLoad(&totals.spent_micros)) / 1000000.0;
    var reserved = f32(atomicLoad(&totals.reserved_micros)) / 1000000.0;
    let holdback = cfg.budget_total_usd * cfg.reserve_pct;
    for (var i = 0u; i < cfg.count; i = i + 1u) {
        let e = entries[i];
        var code = 0u;
        if (e.status != 0u) {
            code = 5u; // invalid state: only Estimated entries can reserve
        } else if (cfg.mode != 0u && e.estimated_usd > cfg.single_action_approval_usd) {
            code = 1u; // single-action approval required
        } else if (cfg.require_approval_for_new_paid_tool != 0u && e.estimated_usd > 0.0 && e.approved == 0u && cfg.mode != 0u) {
            code = 2u; // first paid use of tool requires approval
        } else {
            let remaining = cfg.budget_total_usd - spent - reserved;
            let usable = max(remaining - holdback, 0.0);
            if (e.estimated_usd > usable) {
                if (cfg.mode == 2u) {
                    code = 3u; // cap mode: budget exceeded
                } else if (cfg.mode == 1u) {
                    code = 4u; // warn mode: reserve with warning
                }
            }
        }
        if (code == 0u || code == 4u) {
            reserved += e.estimated_usd;
        }
        decisions[i] = code;
    }
    let remaining = cfg.budget_total_usd - spent - reserved;
    let usable = max(remaining - holdback, 0.0);
    snapshot[0] = f32(round(spent * 10000.0)) / 10000.0;
    snapshot[1] = f32(round(reserved * 10000.0)) / 10000.0;
    snapshot[2] = f32(round(remaining * 10000.0)) / 10000.0;
    snapshot[3] = f32(round(usable * 10000.0)) / 10000.0;
}
