const std = @import("std");

pub fn build(b: *std.Build) void {
    const target = b.standardTargetOptions(.{});
    const optimize = b.standardOptimizeOption(.{});

    const guard_mod = b.addModule("camelot_disk_guard", .{
        .root_source_file = b.path("src/guard.zig"),
        .target = target,
        .optimize = optimize,
    });

    const consequence_mod = b.addModule("camelot_consequence", .{
        .root_source_file = b.path("src/consequence.zig"),
        .target = target,
        .optimize = optimize,
    });

    const exe = b.addExecutable(.{
        .name = "camelot-disk-guard",
        .root_module = b.createModule(.{
            .root_source_file = b.path("src/main.zig"),
            .target = target,
            .optimize = optimize,
            .imports = &.{
                .{ .name = "camelot_disk_guard", .module = guard_mod },
                .{ .name = "camelot_consequence", .module = consequence_mod },
            },
        }),
    });

    b.installArtifact(exe);

    const run_step = b.step("run", "Run camelot-disk-guard");
    const run_cmd = b.addRunArtifact(exe);
    run_step.dependOn(&run_cmd.step);
    run_cmd.step.dependOn(b.getInstallStep());
    run_cmd.addPassthruArgs();

    const mod_tests = b.addTest(.{
        .root_module = guard_mod,
    });
    const run_mod_tests = b.addRunArtifact(mod_tests);

    const consequence_tests = b.addTest(.{
        .root_module = consequence_mod,
    });
    const run_consequence_tests = b.addRunArtifact(consequence_tests);

    const exe_tests = b.addTest(.{
        .root_module = exe.root_module,
    });
    const run_exe_tests = b.addRunArtifact(exe_tests);

    const test_step = b.step("test", "Run all unit tests");
    test_step.dependOn(&run_mod_tests.step);
    test_step.dependOn(&run_consequence_tests.step);
    test_step.dependOn(&run_exe_tests.step);
}
