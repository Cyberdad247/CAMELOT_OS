const std = @import("std");
const Io = std.Io;
const guard = @import("camelot_disk_guard");
const consequence = @import("camelot_consequence");

pub fn main(init: std.process.Init) !void {
    const arena: std.mem.Allocator = init.arena.allocator();
    const args = try init.minimal.args.toSlice(arena);
    const io = init.io;

    var stdout_buffer: [4096]u8 = undefined;
    var stdout_file_writer: Io.File.Writer = .init(.stdout(), io, &stdout_buffer);
    const stdout = &stdout_file_writer.interface;

    var stderr_buffer: [1024]u8 = undefined;
    var stderr_file_writer: Io.File.Writer = .init(.stderr(), io, &stderr_buffer);
    const stderr = &stderr_file_writer.interface;

    runCli(args, stdout, stderr) catch |err| {
        try stderr.print("error: {s}\n", .{@errorName(err)});
        try stderr.flush();
        std.process.exit(1);
    };

    try stdout.flush();
}

pub fn printHelp(writer: *Io.Writer) Io.Writer.Error!void {
    try writer.writeAll(
        \\camelot-disk-guard — Ultra-low-RSS Zig disk hysteresis & Linux OOM armor
        \\
        \\Usage:
        \\  camelot-disk-guard --check-bytes <free_gib> [--prev-state <state>] [--paused-secs <u64>] [--writer-mib <u64>]
        \\  camelot-disk-guard --simulate-action <kill|restart|trim> --target <service> [--locked]
        \\  camelot-disk-guard --emit-agent-env
        \\  camelot-disk-guard --help
        \\
        \\Options:
        \\  --check-bytes <free_gib>           Evaluate disk hysteresis state for given free GiB (e.g. 4.5)
        \\  --prev-state <state>               Previous state: normal | warning | paused (default: normal)
        \\  --paused-secs <secs>               Elapsed seconds in paused state (default: 0)
        \\  --writer-mib <mib>                 MiB written by tool process group while paused (default: 0)
        \\  --simulate-action <action>         1-ply consequence simulation: kill | restart | trim
        \\  --target <service>                 Target Cybertronia service for --simulate-action
        \\  --locked                           Indicate target holds an active lock during simulation
        \\  --emit-agent-env                   Emit POSIX shell script for Linux OOM armor & cgroup CPU quota
        \\  --help, -h                         Show this help message
        \\
    );
}

pub fn runCli(args: []const []const u8, stdout: *Io.Writer, stderr: *Io.Writer) !void {
    if (args.len <= 1) {
        try printHelp(stdout);
        return;
    }

    var check_gib_arg: ?[]const u8 = null;
    var prev_state: guard.State = .Normal;
    var paused_secs: u64 = 0;
    var writer_mib: u64 = 0;
    var emit_env = false;
    var simulate_action: ?consequence.ActionKind = null;
    var target_service: ?[]const u8 = null;
    var has_active_lock = false;

    var i: usize = 1;
    while (i < args.len) : (i += 1) {
        const arg = args[i];
        if (std.mem.eql(u8, arg, "--help") or std.mem.eql(u8, arg, "-h")) {
            try printHelp(stdout);
            return;
        } else if (std.mem.eql(u8, arg, "--emit-agent-env")) {
            emit_env = true;
        } else if (std.mem.eql(u8, arg, "--check-bytes")) {
            i += 1;
            if (i >= args.len) {
                try stderr.writeAll("missing value for --check-bytes <free_gib>\n");
                return error.MissingArgument;
            }
            check_gib_arg = args[i];
        } else if (std.mem.eql(u8, arg, "--prev-state")) {
            i += 1;
            if (i >= args.len) {
                try stderr.writeAll("missing value for --prev-state\n");
                return error.MissingArgument;
            }
            prev_state = guard.State.parse(args[i]) orelse {
                try stderr.print("invalid state: {s}\n", .{args[i]});
                return error.InvalidArgument;
            };
        } else if (std.mem.eql(u8, arg, "--paused-secs")) {
            i += 1;
            if (i >= args.len) {
                try stderr.writeAll("missing value for --paused-secs\n");
                return error.MissingArgument;
            }
            paused_secs = try std.fmt.parseInt(u64, args[i], 10);
        } else if (std.mem.eql(u8, arg, "--writer-mib")) {
            i += 1;
            if (i >= args.len) {
                try stderr.writeAll("missing value for --writer-mib\n");
                return error.MissingArgument;
            }
            writer_mib = try std.fmt.parseInt(u64, args[i], 10);
        } else if (std.mem.eql(u8, arg, "--simulate-action")) {
            i += 1;
            if (i >= args.len) {
                try stderr.writeAll("missing value for --simulate-action <kill|restart|trim>\n");
                return error.MissingArgument;
            }
            simulate_action = consequence.ActionKind.parse(args[i]) orelse {
                try stderr.print("invalid action: {s}\n", .{args[i]});
                return error.InvalidArgument;
            };
        } else if (std.mem.eql(u8, arg, "--target")) {
            i += 1;
            if (i >= args.len) {
                try stderr.writeAll("missing value for --target <service>\n");
                return error.MissingArgument;
            }
            target_service = args[i];
        } else if (std.mem.eql(u8, arg, "--locked")) {
            has_active_lock = true;
        } else {
            try stderr.print("unknown option: {s}\n", .{arg});
            return error.UnknownOption;
        }
    }

    if (emit_env) {
        try guard.emitAgentEnv(stdout);
        return;
    }

    if (simulate_action) |action| {
        const target = target_service orelse {
            try stderr.writeAll("missing required --target <service> for --simulate-action\n");
            return error.MissingArgument;
        };
        const result = consequence.simulateReply(action, target, has_active_lock);
        try result.formatOutput(stdout);
        return;
    }

    if (check_gib_arg) |gib_str| {
        const free_gib = std.fmt.parseFloat(f64, gib_str) catch return error.InvalidFreeGiB;
        const free_bytes = try guard.gibToBytes(free_gib);

        var dg = guard.DiskGuard.init(.{});
        dg.state = prev_state;
        if (prev_state == .Paused or prev_state == .EmergencyKillWriter) {
            dg.paused_since_secs = 0;
        }

        const next_state = dg.evaluate(.{
            .free_bytes = free_bytes,
            .now_secs = paused_secs,
            .writer_bytes_written = writer_mib * guard.mib,
        });

        try stdout.print("state={s} free_gib={d:.2} free_bytes={d}\n", .{
            next_state.name(),
            free_gib,
            free_bytes,
        });
        return;
    }

    try printHelp(stdout);
}

test "cli: --help prints usage" {
    var out_buf: [2048]u8 = undefined;
    var err_buf: [512]u8 = undefined;
    var out = Io.Writer.fixed(&out_buf);
    var err = Io.Writer.fixed(&err_buf);

    try runCli(&.{ "camelot-disk-guard", "--help" }, &out, &err);
    try std.testing.expect(std.mem.indexOf(u8, out.buffered(), "--check-bytes <free_gib>") != null);
    try std.testing.expect(std.mem.indexOf(u8, out.buffered(), "--emit-agent-env") != null);
}

test "cli: --check-bytes evaluates hysteresis states" {
    var out_buf: [512]u8 = undefined;
    var err_buf: [512]u8 = undefined;

    {
        var out = Io.Writer.fixed(&out_buf);
        var err = Io.Writer.fixed(&err_buf);
        try runCli(&.{ "camelot-disk-guard", "--check-bytes", "4.5" }, &out, &err);
        try std.testing.expect(std.mem.startsWith(u8, out.buffered(), "state=Warning free_gib=4.50 "));
    }

    {
        var out = Io.Writer.fixed(&out_buf);
        var err = Io.Writer.fixed(&err_buf);
        try runCli(&.{
            "camelot-disk-guard",
            "--check-bytes",
            "2.2",
            "--prev-state",
            "paused",
            "--paused-secs",
            "35",
            "--writer-mib",
            "32",
        }, &out, &err);
        try std.testing.expect(std.mem.startsWith(u8, out.buffered(), "state=EmergencyKillWriter free_gib=2.20 "));
    }
}

test "cli: --emit-agent-env outputs shell armor script" {
    var out_buf: [4096]u8 = undefined;
    var err_buf: [512]u8 = undefined;
    var out = Io.Writer.fixed(&out_buf);
    var err = Io.Writer.fixed(&err_buf);

    try runCli(&.{ "camelot-disk-guard", "--emit-agent-env" }, &out, &err);
    try std.testing.expect(std.mem.startsWith(u8, out.buffered(), "#!/bin/sh\n"));
    try std.testing.expect(std.mem.indexOf(u8, out.buffered(), "GOMAXPROCS=") != null);
}

test "cli: --simulate-action evaluates 1-ply consequence gate" {
    var out_buf: [1024]u8 = undefined;
    var err_buf: [512]u8 = undefined;

    {
        var out = Io.Writer.fixed(&out_buf);
        var err = Io.Writer.fixed(&err_buf);
        try runCli(&.{ "camelot-disk-guard", "--simulate-action", "kill", "--target", "morgana_bridge" }, &out, &err);
        try std.testing.expect(std.mem.indexOf(u8, out.buffered(), "verdict=veto_critical_cascade") != null);
        try std.testing.expect(std.mem.indexOf(u8, out.buffered(), "dependents=bifrost_sidecar") != null);
    }

    {
        var out = Io.Writer.fixed(&out_buf);
        var err = Io.Writer.fixed(&err_buf);
        try runCli(&.{ "camelot-disk-guard", "--simulate-action", "restart", "--target", "cliproxy" }, &out, &err);
        try std.testing.expect(std.mem.indexOf(u8, out.buffered(), "verdict=sequence_drain_first") != null);
        try std.testing.expect(std.mem.indexOf(u8, out.buffered(), "dependents=sir_pi,opencodex") != null);
    }

    {
        var out = Io.Writer.fixed(&out_buf);
        var err = Io.Writer.fixed(&err_buf);
        try runCli(&.{ "camelot-disk-guard", "--simulate-action", "kill", "--target", "kitten_tts", "--locked" }, &out, &err);
        try std.testing.expect(std.mem.indexOf(u8, out.buffered(), "verdict=veto_critical_cascade") != null);
        try std.testing.expect(std.mem.indexOf(u8, out.buffered(), "locked=true") != null);
    }

    {
        var out = Io.Writer.fixed(&out_buf);
        var err = Io.Writer.fixed(&err_buf);
        try runCli(&.{ "camelot-disk-guard", "--simulate-action", "trim", "--target", "morgana_bridge" }, &out, &err);
        try std.testing.expect(std.mem.indexOf(u8, out.buffered(), "verdict=allow_direct") != null);
    }
}
