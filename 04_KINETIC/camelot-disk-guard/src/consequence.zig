const std = @import("std");
const Io = std.Io;

/// Kinetic intervention action evaluated by the 1-ply consequence simulator.
pub const ActionKind = enum {
    kill,
    restart,
    trim,

    pub fn name(self: ActionKind) []const u8 {
        return switch (self) {
            .kill => "kill",
            .restart => "restart",
            .trim => "trim",
        };
    }

    pub fn parse(str: []const u8) ?ActionKind {
        if (std.ascii.eqlIgnoreCase(str, "kill")) return .kill;
        if (std.ascii.eqlIgnoreCase(str, "restart")) return .restart;
        if (std.ascii.eqlIgnoreCase(str, "trim")) return .trim;
        return null;
    }
};

/// 1-ply consequence verdict ("Right Board -> Right Move" reply gate).
pub const ConsequenceVerdict = enum {
    allow_direct,
    sequence_drain_first,
    veto_critical_cascade,

    pub fn name(self: ConsequenceVerdict) []const u8 {
        return switch (self) {
            .allow_direct => "allow_direct",
            .sequence_drain_first => "sequence_drain_first",
            .veto_critical_cascade => "veto_critical_cascade",
        };
    }
};

/// Node in the Cybertronia Service Dependency DAG.
pub const ServiceNode = struct {
    name: []const u8,
    port: ?u16,
    dependents: []const []const u8,
};

/// Canonical Cybertronia Service Dependency DAG (comptime, zero-allocation).
pub const cybertronia_dag = [_]ServiceNode{
    .{ .name = "cliproxy", .port = 8080, .dependents = &.{ "sir_pi", "opencodex" } },
    .{ .name = "morgana_bridge", .port = 8001, .dependents = &.{"bifrost_sidecar"} },
    .{ .name = "excalibur_cmd", .port = 3010, .dependents = &.{"tailscale_serve"} },
    .{ .name = "bifrost_sidecar", .port = 8011, .dependents = &.{} },
    .{ .name = "omniroute", .port = 20128, .dependents = &.{} },
    .{ .name = "kitten_tts", .port = 8300, .dependents = &.{} },
    .{ .name = "sir_octavian", .port = 8400, .dependents = &.{} },
    .{ .name = "opencodex", .port = 10100, .dependents = &.{} },
    .{ .name = "sir_pi", .port = null, .dependents = &.{} },
    .{ .name = "tailscale_serve", .port = null, .dependents = &.{} },
};

pub fn findService(service_name: []const u8) ?ServiceNode {
    for (cybertronia_dag) |node| {
        if (std.ascii.eqlIgnoreCase(node.name, service_name)) {
            return node;
        }
    }
    return null;
}

/// Result of a 1-ply consequence simulation before executing a kinetic action.
pub const SimulationResult = struct {
    action: ActionKind,
    target_service: []const u8,
    port: ?u16,
    has_active_lock: bool,
    verdict: ConsequenceVerdict,
    downstream_dependents: []const []const u8,
    recommended_sequence: []const u8,
    reason: []const u8,

    pub fn formatOutput(self: SimulationResult, writer: *Io.Writer) Io.Writer.Error!void {
        try writer.print("verdict={s} action={s} target={s}", .{
            self.verdict.name(),
            self.action.name(),
            self.target_service,
        });
        if (self.port) |p| {
            try writer.print(" port={d}", .{p});
        }
        try writer.print(" locked={s} dependents=", .{
            if (self.has_active_lock) "true" else "false",
        });
        if (self.downstream_dependents.len == 0) {
            try writer.writeAll("none");
        } else {
            for (self.downstream_dependents, 0..) |dep, idx| {
                if (idx > 0) try writer.writeAll(",");
                try writer.writeAll(dep);
            }
        }
        try writer.print(" sequence=\"{s}\" reason=\"{s}\"\n", .{
            self.recommended_sequence,
            self.reason,
        });
    }
};

/// Simulate 1 ply ahead to close the "Right Board, Wrong Move" reply gap.
/// Evaluates downstream cascade blast radius and active lock hazards before
/// permitting a kill, restart, or trim against a Cybertronia service.
pub fn simulateReply(
    action: ActionKind,
    target_service: []const u8,
    has_active_lock: bool,
) SimulationResult {
    const node = findService(target_service);
    const canonical_name = if (node) |n| n.name else target_service;
    const port = if (node) |n| n.port else null;
    const dependents: []const []const u8 = if (node) |n| n.dependents else &.{};
    const has_dependents = dependents.len > 0;

    switch (action) {
        .trim => {
            return .{
                .action = action,
                .target_service = canonical_name,
                .port = port,
                .has_active_lock = has_active_lock,
                .verdict = .allow_direct,
                .downstream_dependents = dependents,
                .recommended_sequence = "direct",
                .reason = "working-set trim is non-destructive and preserves downstream sockets",
            };
        },
        .kill => {
            if (has_active_lock or has_dependents) {
                const reason = if (has_active_lock and has_dependents)
                    "kill blocked: active lock held and critical downstream dependents would cascade-fail"
                else if (has_active_lock)
                    "kill blocked: active lock held; abrupt termination risks state corruption"
                else
                    "kill blocked: target has critical downstream dependents that would cascade-fail";

                return .{
                    .action = action,
                    .target_service = canonical_name,
                    .port = port,
                    .has_active_lock = has_active_lock,
                    .verdict = .veto_critical_cascade,
                    .downstream_dependents = dependents,
                    .recommended_sequence = "drain_dependents -> checkpoint -> restart",
                    .reason = reason,
                };
            }
            return .{
                .action = action,
                .target_service = canonical_name,
                .port = port,
                .has_active_lock = has_active_lock,
                .verdict = .allow_direct,
                .downstream_dependents = dependents,
                .recommended_sequence = "direct",
                .reason = "leaf service without active lock; safe for direct kill",
            };
        },
        .restart => {
            if (has_dependents or has_active_lock) {
                const seq = if (has_active_lock)
                    "drain_dependents -> checkpoint -> restart"
                else
                    "drain_dependents -> restart";
                const reason = if (has_dependents and has_active_lock)
                    "restart requires draining downstream dependents and checkpointing active lock first"
                else if (has_dependents)
                    "restart requires draining downstream dependents before recycling target"
                else
                    "restart requires checkpointing and releasing active lock first";

                return .{
                    .action = action,
                    .target_service = canonical_name,
                    .port = port,
                    .has_active_lock = has_active_lock,
                    .verdict = .sequence_drain_first,
                    .downstream_dependents = dependents,
                    .recommended_sequence = seq,
                    .reason = reason,
                };
            }
            return .{
                .action = action,
                .target_service = canonical_name,
                .port = port,
                .has_active_lock = has_active_lock,
                .verdict = .allow_direct,
                .downstream_dependents = dependents,
                .recommended_sequence = "direct",
                .reason = "leaf service without active lock; safe for direct restart",
            };
        },
    }
}

// ============================================================================
// Unit Tests
// ============================================================================

test "consequence: kill on morgana_bridge vetoes critical cascade with bifrost_sidecar" {
    const res = simulateReply(.kill, "morgana_bridge", false);
    try std.testing.expectEqual(ConsequenceVerdict.veto_critical_cascade, res.verdict);
    try std.testing.expectEqual(@as(?u16, 8001), res.port);
    try std.testing.expectEqual(@as(usize, 1), res.downstream_dependents.len);
    try std.testing.expectEqualStrings("bifrost_sidecar", res.downstream_dependents[0]);
    try std.testing.expectEqualStrings("drain_dependents -> checkpoint -> restart", res.recommended_sequence);
}

test "consequence: kill on cliproxy vetoes critical cascade with sir_pi and opencodex" {
    const res = simulateReply(.kill, "cliproxy", false);
    try std.testing.expectEqual(ConsequenceVerdict.veto_critical_cascade, res.verdict);
    try std.testing.expectEqual(@as(?u16, 8080), res.port);
    try std.testing.expectEqual(@as(usize, 2), res.downstream_dependents.len);
    try std.testing.expectEqualStrings("sir_pi", res.downstream_dependents[0]);
    try std.testing.expectEqualStrings("opencodex", res.downstream_dependents[1]);
    try std.testing.expectEqualStrings("drain_dependents -> checkpoint -> restart", res.recommended_sequence);
}

test "consequence: kill on excalibur_cmd vetoes cascade with tailscale_serve" {
    const res = simulateReply(.kill, "excalibur_cmd", false);
    try std.testing.expectEqual(ConsequenceVerdict.veto_critical_cascade, res.verdict);
    try std.testing.expectEqual(@as(?u16, 3010), res.port);
    try std.testing.expectEqual(@as(usize, 1), res.downstream_dependents.len);
    try std.testing.expectEqualStrings("tailscale_serve", res.downstream_dependents[0]);
}

test "consequence: restart on hub service returns sequence_drain_first with ordered dependents" {
    const res_cp = simulateReply(.restart, "cliproxy", false);
    try std.testing.expectEqual(ConsequenceVerdict.sequence_drain_first, res_cp.verdict);
    try std.testing.expectEqual(@as(usize, 2), res_cp.downstream_dependents.len);
    try std.testing.expectEqualStrings("sir_pi", res_cp.downstream_dependents[0]);
    try std.testing.expectEqualStrings("opencodex", res_cp.downstream_dependents[1]);
    try std.testing.expectEqualStrings("drain_dependents -> restart", res_cp.recommended_sequence);

    const res_mb = simulateReply(.restart, "morgana_bridge", true);
    try std.testing.expectEqual(ConsequenceVerdict.sequence_drain_first, res_mb.verdict);
    try std.testing.expectEqualStrings("drain_dependents -> checkpoint -> restart", res_mb.recommended_sequence);
}

test "consequence: active lock protection on leaf services" {
    // Kill on locked leaf service -> veto_critical_cascade
    const kill_locked = simulateReply(.kill, "kitten_tts", true);
    try std.testing.expectEqual(ConsequenceVerdict.veto_critical_cascade, kill_locked.verdict);
    try std.testing.expectEqual(@as(?u16, 8300), kill_locked.port);
    try std.testing.expectEqual(@as(usize, 0), kill_locked.downstream_dependents.len);
    try std.testing.expectEqualStrings("drain_dependents -> checkpoint -> restart", kill_locked.recommended_sequence);

    // Restart on locked leaf service -> sequence_drain_first
    const restart_locked = simulateReply(.restart, "omniroute", true);
    try std.testing.expectEqual(ConsequenceVerdict.sequence_drain_first, restart_locked.verdict);
    try std.testing.expectEqual(@as(?u16, 20128), restart_locked.port);
    try std.testing.expectEqualStrings("drain_dependents -> checkpoint -> restart", restart_locked.recommended_sequence);
}

test "consequence: safe leaf service actions and trim return allow_direct" {
    const leaf_services = [_]struct { name: []const u8, port: u16 }{
        .{ .name = "bifrost_sidecar", .port = 8011 },
        .{ .name = "omniroute", .port = 20128 },
        .{ .name = "kitten_tts", .port = 8300 },
        .{ .name = "sir_octavian", .port = 8400 },
        .{ .name = "opencodex", .port = 10100 },
    };

    for (leaf_services) |svc| {
        const k = simulateReply(.kill, svc.name, false);
        try std.testing.expectEqual(ConsequenceVerdict.allow_direct, k.verdict);
        try std.testing.expectEqual(@as(?u16, svc.port), k.port);

        const r = simulateReply(.restart, svc.name, false);
        try std.testing.expectEqual(ConsequenceVerdict.allow_direct, r.verdict);

        const t = simulateReply(.trim, svc.name, true);
        try std.testing.expectEqual(ConsequenceVerdict.allow_direct, t.verdict);
    }

    // Trim on critical hub even with active lock is non-destructive -> allow_direct
    const hub_trim = simulateReply(.trim, "morgana_bridge", true);
    try std.testing.expectEqual(ConsequenceVerdict.allow_direct, hub_trim.verdict);
}

test "consequence: ActionKind parse and SimulationResult formatting" {
    try std.testing.expectEqual(@as(?ActionKind, .kill), ActionKind.parse("KILL"));
    try std.testing.expectEqual(@as(?ActionKind, .restart), ActionKind.parse("restart"));
    try std.testing.expectEqual(@as(?ActionKind, .trim), ActionKind.parse("Trim"));
    try std.testing.expectEqual(@as(?ActionKind, null), ActionKind.parse("nuke"));

    var buf: [512]u8 = undefined;
    var writer = Io.Writer.fixed(&buf);
    const res = simulateReply(.kill, "cliproxy", false);
    try res.formatOutput(&writer);
    const out = writer.buffered();
    try std.testing.expect(std.mem.indexOf(u8, out, "verdict=veto_critical_cascade") != null);
    try std.testing.expect(std.mem.indexOf(u8, out, "target=cliproxy port=8080") != null);
    try std.testing.expect(std.mem.indexOf(u8, out, "dependents=sir_pi,opencodex") != null);
    try std.testing.expect(std.mem.indexOf(u8, out, "sequence=\"drain_dependents -> checkpoint -> restart\"") != null);
}
