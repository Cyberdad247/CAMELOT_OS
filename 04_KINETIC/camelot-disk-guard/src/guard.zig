const std = @import("std");
const Io = std.Io;

pub const kib: u64 = 1024;
pub const mib: u64 = 1024 * kib;
pub const gib: u64 = 1024 * mib;

/// Hysteresis state of the Cloudroom disk safety guard.
pub const State = enum {
    Normal,
    Warning,
    Paused,
    EmergencyKillWriter,

    pub fn name(self: State) []const u8 {
        return switch (self) {
            .Normal => "Normal",
            .Warning => "Warning",
            .Paused => "Paused",
            .EmergencyKillWriter => "EmergencyKillWriter",
        };
    }

    pub fn parse(str: []const u8) ?State {
        if (std.ascii.eqlIgnoreCase(str, "normal")) return .Normal;
        if (std.ascii.eqlIgnoreCase(str, "warning")) return .Warning;
        if (std.ascii.eqlIgnoreCase(str, "paused")) return .Paused;
        if (std.ascii.eqlIgnoreCase(str, "emergencykillwriter") or
            std.ascii.eqlIgnoreCase(str, "emergency_kill_writer"))
            return .EmergencyKillWriter;
        return null;
    }
};

/// Threshold configuration for the hysteresis disk guard.
pub const Config = struct {
    /// Enter Warning when free space is <= 5 GiB.
    warning_enter_bytes: u64 = 5 * gib,
    /// Clear Warning back to Normal only when free space is > 6 GiB.
    warning_clear_bytes: u64 = 6 * gib,
    /// Enter Paused when free space is < 2 GiB.
    pause_enter_bytes: u64 = 2 * gib,
    /// Resume from Paused only when free space is > 2.5 GiB.
    pause_resume_bytes: u64 = 2 * gib + 512 * mib,
    /// Escalate to EmergencyKillWriter if paused for >= 30s...
    emergency_pause_duration_secs: u64 = 30,
    /// ...and a tool process group wrote >= 32 MiB while paused.
    emergency_writer_bytes: u64 = 32 * mib,
};

/// Point-in-time observation fed into the hysteresis state machine.
pub const Sample = struct {
    free_bytes: u64,
    now_secs: u64 = 0,
    writer_bytes_written: u64 = 0,
};

/// Zero-allocation hysteresis state machine guarding disk availability.
pub const DiskGuard = struct {
    config: Config = .{},
    state: State = .Normal,
    paused_since_secs: ?u64 = null,

    pub fn init(config: Config) DiskGuard {
        return .{ .config = config };
    }

    pub fn evaluate(self: *DiskGuard, sample: Sample) State {
        // Zone 1: Critical (< 2 GiB) -> Paused or EmergencyKillWriter
        if (sample.free_bytes < self.config.pause_enter_bytes) {
            return self.enterOrHoldPaused(sample);
        }

        // Zone 2: Pause hysteresis deadband (2.0 GiB <= free <= 2.5 GiB)
        if (sample.free_bytes <= self.config.pause_resume_bytes) {
            if (self.state == .Paused or self.state == .EmergencyKillWriter) {
                return self.enterOrHoldPaused(sample);
            }
            // Previously Normal or Warning: free is <= 5 GiB so hold/enter Warning.
            self.paused_since_secs = null;
            self.state = .Warning;
            return self.state;
        }

        // Above 2.5 GiB: pause timer resets.
        self.paused_since_secs = null;

        // Zone 3: Warning zone (2.5 GiB < free <= 5.0 GiB)
        if (sample.free_bytes <= self.config.warning_enter_bytes) {
            self.state = .Warning;
            return self.state;
        }

        // Zone 4: Warning hysteresis deadband (5.0 GiB < free <= 6.0 GiB)
        if (sample.free_bytes <= self.config.warning_clear_bytes) {
            if (self.state == .Normal) {
                return .Normal;
            }
            self.state = .Warning;
            return self.state;
        }

        // Zone 5: Healthy (> 6.0 GiB)
        self.state = .Normal;
        return self.state;
    }

    fn enterOrHoldPaused(self: *DiskGuard, sample: Sample) State {
        const start = self.paused_since_secs orelse blk: {
            self.paused_since_secs = sample.now_secs;
            break :blk sample.now_secs;
        };
        const elapsed = if (sample.now_secs >= start) sample.now_secs - start else 0;
        if (elapsed >= self.config.emergency_pause_duration_secs and
            sample.writer_bytes_written >= self.config.emergency_writer_bytes)
        {
            self.state = .EmergencyKillWriter;
        } else {
            self.state = .Paused;
        }
        return self.state;
    }
};

/// Preallocated emergency reserve file manager (default 32 MiB `.reserve`).
/// Releasing the reserve on ENOSPC reclaims real disk blocks so critical
/// provenance/history writes succeed cleanly.
pub const ReserveManager = struct {
    pub const default_filename: []const u8 = ".reserve";
    pub const default_size_bytes: u64 = 32 * mib;

    filename: []const u8 = default_filename,
    size_bytes: u64 = default_size_bytes,

    /// Create and physically zero-fill the reserve file (non-sparse).
    pub fn create(self: ReserveManager, dir: Io.Dir, io: Io) !void {
        const file = try dir.createFile(io, self.filename, .{ .truncate = true });
        defer file.close(io);

        const zero_chunk: [64 * kib]u8 = @splat(0);
        var remaining: u64 = self.size_bytes;
        while (remaining > 0) {
            const to_write: usize = @intCast(@min(remaining, zero_chunk.len));
            try file.writeStreamingAll(io, zero_chunk[0..to_write]);
            remaining -= to_write;
        }
        try file.sync(io);
    }

    /// Return true iff the reserve file exists, is a regular file, and matches `size_bytes`.
    pub fn verify(self: ReserveManager, dir: Io.Dir, io: Io) !bool {
        const stat = dir.statFile(io, self.filename, .{}) catch |err| switch (err) {
            error.FileNotFound => return false,
            else => return err,
        };
        return stat.kind == .file and stat.size == self.size_bytes;
    }

    /// Delete the reserve file to reclaim emergency space.
    /// Returns true if removed, false if it was already absent.
    pub fn release(self: ReserveManager, dir: Io.Dir, io: Io) !bool {
        dir.deleteFile(io, self.filename) catch |err| switch (err) {
            error.FileNotFound => return false,
            else => return err,
        };
        return true;
    }
};

/// Convert GiB (floating point) to exact bytes, rejecting negative/NaN/infinite values.
pub fn gibToBytes(free_gib: f64) error{InvalidFreeGiB}!u64 {
    if (!std.math.isFinite(free_gib) or free_gib < 0.0) {
        return error.InvalidFreeGiB;
    }
    const scaled = free_gib * @as(f64, @floatFromInt(gib));
    if (scaled >= @as(f64, @floatFromInt(std.math.maxInt(u64)))) {
        return error.InvalidFreeGiB;
    }
    return @intFromFloat(@round(scaled));
}

/// Emit a POSIX shell script configuring Linux VPS OOM armor and cgroup CPU thread caps.
/// - Leaves the agent/core process at `oom_score_adj=0`.
/// - Provides `camelot_run_tool` which sets `oom_score_adj=500` on tool subshells.
/// - Derives `OMP_NUM_THREADS`, `PYTHON_CPU_COUNT`, and `GOMAXPROCS` from the cgroup CPU quota.
pub fn emitAgentEnv(writer: *Io.Writer) Io.Writer.Error!void {
    try writer.writeAll(
        \\#!/bin/sh
        \\# Camelot-OS Linux VPS OOM Armor & Cgroup CPU Quota Environment
        \\# Generated by camelot-disk-guard (Zig Native Pentad)
        \\
        \\# Protect the core agent process by keeping oom_score_adj at 0.
        \\CAMELOT_CORE_OOM_SCORE_ADJ=0
        \\CAMELOT_TOOL_OOM_SCORE_ADJ=500
        \\export CAMELOT_CORE_OOM_SCORE_ADJ CAMELOT_TOOL_OOM_SCORE_ADJ
        \\if [ -w /proc/self/oom_score_adj ]; then
        \\    printf '%s\n' "$CAMELOT_CORE_OOM_SCORE_ADJ" > /proc/self/oom_score_adj 2>/dev/null || true
        \\fi
        \\
        \\# Detect effective CPU count from cgroup v2 (/sys/fs/cgroup/cpu.max) or v1 quota.
        \\_camelot_detect_cpu_quota() {
        \\    if [ -r /sys/fs/cgroup/cpu.max ]; then
        \\        read -r _quota _period < /sys/fs/cgroup/cpu.max 2>/dev/null || true
        \\        if [ -n "$_quota" ] && [ "$_quota" != "max" ] && [ -n "$_period" ] && [ "$_period" -gt 0 ] 2>/dev/null; then
        \\            _cpus=$(( (_quota + _period - 1) / _period ))
        \\            if [ "$_cpus" -lt 1 ]; then _cpus=1; fi
        \\            printf '%s\n' "$_cpus"
        \\            return 0
        \\        fi
        \\    fi
        \\    if [ -r /sys/fs/cgroup/cpu/cpu.cfs_quota_us ] && [ -r /sys/fs/cgroup/cpu/cpu.cfs_period_us ]; then
        \\        _quota=$(cat /sys/fs/cgroup/cpu/cpu.cfs_quota_us 2>/dev/null || printf '%s' -1)
        \\        _period=$(cat /sys/fs/cgroup/cpu/cpu.cfs_period_us 2>/dev/null || printf '%s' 100000)
        \\        if [ "$_quota" -gt 0 ] 2>/dev/null && [ "$_period" -gt 0 ] 2>/dev/null; then
        \\            _cpus=$(( (_quota + _period - 1) / _period ))
        \\            if [ "$_cpus" -lt 1 ]; then _cpus=1; fi
        \\            printf '%s\n' "$_cpus"
        \\            return 0
        \\        fi
        \\    fi
        \\    if command -v nproc >/dev/null 2>&1; then
        \\        nproc
        \\    else
        \\        printf '1\n'
        \\    fi
        \\}
        \\
        \\CAMELOT_CPU_QUOTA=$(_camelot_detect_cpu_quota)
        \\OMP_NUM_THREADS="$CAMELOT_CPU_QUOTA"
        \\PYTHON_CPU_COUNT="$CAMELOT_CPU_QUOTA"
        \\GOMAXPROCS="$CAMELOT_CPU_QUOTA"
        \\export CAMELOT_CPU_QUOTA OMP_NUM_THREADS PYTHON_CPU_COUNT GOMAXPROCS
        \\
        \\# Run a tool command inside a subshell marked oom_score_adj=500 so Linux OOM-killer
        \\# sacrifices runaway tool processes before the Camelot-OS agent/core daemon (0).
        \\camelot_run_tool() {
        \\    (
        \\        if [ -w /proc/self/oom_score_adj ]; then
        \\            printf '500\n' > /proc/self/oom_score_adj 2>/dev/null || true
        \\        fi
        \\        exec "$@"
        \\    )
        \\}
        \\
    );
}

// ============================================================================
// Unit Tests
// ============================================================================

test "hysteresis: warning enters at <= 5 GiB and clears only above 6 GiB" {
    var guard = DiskGuard.init(.{});

    // Healthy at 7 GiB
    try std.testing.expectEqual(State.Normal, guard.evaluate(.{ .free_bytes = 7 * gib }));

    // Between 5 and 6 GiB while Normal stays Normal
    try std.testing.expectEqual(State.Normal, guard.evaluate(.{ .free_bytes = 5 * gib + 512 * mib }));

    // Exactly 5 GiB enters Warning
    try std.testing.expectEqual(State.Warning, guard.evaluate(.{ .free_bytes = 5 * gib }));

    // 5.5 GiB stays Warning (anti-oscillation hysteresis)
    try std.testing.expectEqual(State.Warning, guard.evaluate(.{ .free_bytes = 5 * gib + 512 * mib }));

    // Exactly 6 GiB still stays Warning (must be strictly > 6 GiB to clear)
    try std.testing.expectEqual(State.Warning, guard.evaluate(.{ .free_bytes = 6 * gib }));

    // Above 6 GiB clears back to Normal
    try std.testing.expectEqual(State.Normal, guard.evaluate(.{ .free_bytes = 6 * gib + 1 }));
}

test "hysteresis: pause enters < 2 GiB, holds in [2.0, 2.5] GiB, resumes > 2.5 GiB" {
    var guard = DiskGuard.init(.{});

    // Normal dropping to 2.2 GiB enters Warning (NOT Paused, since >= 2.0 GiB)
    try std.testing.expectEqual(State.Warning, guard.evaluate(.{ .free_bytes = 2 * gib + 200 * mib, .now_secs = 10 }));
    try std.testing.expectEqual(@as(?u64, null), guard.paused_since_secs);

    // Exactly 2.0 GiB is still Warning (< 2 GiB triggers Paused)
    try std.testing.expectEqual(State.Warning, guard.evaluate(.{ .free_bytes = 2 * gib, .now_secs = 15 }));

    // Dropping below 2.0 GiB enters Paused
    try std.testing.expectEqual(State.Paused, guard.evaluate(.{ .free_bytes = 2 * gib - 1, .now_secs = 20 }));
    try std.testing.expectEqual(@as(?u64, 20), guard.paused_since_secs);

    // Rising to 2.0 GiB stays Paused
    try std.testing.expectEqual(State.Paused, guard.evaluate(.{ .free_bytes = 2 * gib, .now_secs = 25 }));

    // Rising to 2.25 GiB stays Paused
    try std.testing.expectEqual(State.Paused, guard.evaluate(.{ .free_bytes = 2 * gib + 256 * mib, .now_secs = 30 }));

    // Exactly 2.5 GiB still stays Paused (resumes only above 2.5 GiB)
    try std.testing.expectEqual(State.Paused, guard.evaluate(.{ .free_bytes = 2 * gib + 512 * mib, .now_secs = 35 }));

    // Above 2.5 GiB resumes to Warning and clears pause timer
    try std.testing.expectEqual(State.Warning, guard.evaluate(.{ .free_bytes = 2 * gib + 512 * mib + 1, .now_secs = 40 }));
    try std.testing.expectEqual(@as(?u64, null), guard.paused_since_secs);
}

test "hysteresis: EmergencyKillWriter triggers at >= 30s paused and >= 32 MiB written" {
    var guard = DiskGuard.init(.{});

    // Enter Paused at t=100
    try std.testing.expectEqual(State.Paused, guard.evaluate(.{
        .free_bytes = 1 * gib + 512 * mib,
        .now_secs = 100,
        .writer_bytes_written = 0,
    }));

    // At t=129 (29s < 30s) even with 64 MiB written -> still Paused
    try std.testing.expectEqual(State.Paused, guard.evaluate(.{
        .free_bytes = 1 * gib + 512 * mib,
        .now_secs = 129,
        .writer_bytes_written = 64 * mib,
    }));

    // At t=130 (30s >= 30s) but only 32 MiB - 1 written -> still Paused
    try std.testing.expectEqual(State.Paused, guard.evaluate(.{
        .free_bytes = 1 * gib + 512 * mib,
        .now_secs = 130,
        .writer_bytes_written = 32 * mib - 1,
    }));

    // At t=130 (30s >= 30s) and exactly 32 MiB written -> EmergencyKillWriter
    try std.testing.expectEqual(State.EmergencyKillWriter, guard.evaluate(.{
        .free_bytes = 1 * gib + 512 * mib,
        .now_secs = 130,
        .writer_bytes_written = 32 * mib,
    }));

    // Even in the [2.0, 2.5] GiB deadband while still paused, emergency escalation holds
    try std.testing.expectEqual(State.EmergencyKillWriter, guard.evaluate(.{
        .free_bytes = 2 * gib + 100 * mib,
        .now_secs = 135,
        .writer_bytes_written = 40 * mib,
    }));

    // Once free space recovers above 6 GiB, guard returns to Normal
    try std.testing.expectEqual(State.Normal, guard.evaluate(.{
        .free_bytes = 7 * gib,
        .now_secs = 140,
        .writer_bytes_written = 0,
    }));
}

test "reserve manager: create, verify, and release preallocated .reserve file" {
    const io = std.testing.io;
    var tmp = std.testing.tmpDir(.{});
    defer tmp.cleanup();

    // Use a fast 128 KiB size in unit tests (exercises multi-chunk write loop).
    const mgr = ReserveManager{
        .filename = ".reserve",
        .size_bytes = 128 * kib,
    };

    // Initially absent
    try std.testing.expect(!(try mgr.verify(tmp.dir, io)));
    try std.testing.expect(!(try mgr.release(tmp.dir, io)));

    // Create and verify exact physical size
    try mgr.create(tmp.dir, io);
    try std.testing.expect(try mgr.verify(tmp.dir, io));

    const stat = try tmp.dir.statFile(io, ".reserve", .{});
    try std.testing.expectEqual(@as(u64, 128 * kib), stat.size);

    // Mismatched expected size fails verification
    const wrong_size_mgr = ReserveManager{
        .filename = ".reserve",
        .size_bytes = 256 * kib,
    };
    try std.testing.expect(!(try wrong_size_mgr.verify(tmp.dir, io)));

    // Release deletes the reserve file cleanly
    try std.testing.expect(try mgr.release(tmp.dir, io));
    try std.testing.expect(!(try mgr.verify(tmp.dir, io)));
    // Second release is idempotent and returns false
    try std.testing.expect(!(try mgr.release(tmp.dir, io)));
}

test "oom armor: emitAgentEnv emits POSIX script with oom_score_adj and cgroup CPU exports" {
    var buf: [4096]u8 = undefined;
    var writer = Io.Writer.fixed(&buf);

    try emitAgentEnv(&writer);
    const script = writer.buffered();

    try std.testing.expect(std.mem.startsWith(u8, script, "#!/bin/sh\n"));
    try std.testing.expect(std.mem.indexOf(u8, script, "CAMELOT_CORE_OOM_SCORE_ADJ=0") != null);
    try std.testing.expect(std.mem.indexOf(u8, script, "CAMELOT_TOOL_OOM_SCORE_ADJ=500") != null);
    try std.testing.expect(std.mem.indexOf(u8, script, "printf '500\\n' > /proc/self/oom_score_adj") != null);
    try std.testing.expect(std.mem.indexOf(u8, script, "/sys/fs/cgroup/cpu.max") != null);
    try std.testing.expect(std.mem.indexOf(u8, script, "OMP_NUM_THREADS=\"$CAMELOT_CPU_QUOTA\"") != null);
    try std.testing.expect(std.mem.indexOf(u8, script, "PYTHON_CPU_COUNT=\"$CAMELOT_CPU_QUOTA\"") != null);
    try std.testing.expect(std.mem.indexOf(u8, script, "GOMAXPROCS=\"$CAMELOT_CPU_QUOTA\"") != null);
    try std.testing.expect(std.mem.indexOf(u8, script, "camelot_run_tool()") != null);
}

test "gibToBytes parses valid GiB and rejects invalid inputs" {
    try std.testing.expectEqual(@as(u64, 5 * gib), try gibToBytes(5.0));
    try std.testing.expectEqual(@as(u64, 2 * gib + 512 * mib), try gibToBytes(2.5));
    try std.testing.expectError(error.InvalidFreeGiB, gibToBytes(-1.0));
    try std.testing.expectError(error.InvalidFreeGiB, gibToBytes(std.math.nan(f64)));
    try std.testing.expectError(error.InvalidFreeGiB, gibToBytes(std.math.inf(f64)));
}
