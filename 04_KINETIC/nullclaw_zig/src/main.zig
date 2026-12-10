// SPDX-License-Identifier: MIT
// Camelot-OS NullClaw — Native Zig 0.17 Zero-Dependency Token Scrubber & Symbolect Compressor
const std = @import("std");

const FILLER_WORDS = [_][]const u8{
    "please", "could", "would", "should", "actually", "basically", "literally",
    "just", "really", "very", "kindly", "maybe", "perhaps", "hello", "thanks",
    "thank", "hi", "hey", "um", "uh", "well", "can", "you", "me", "the", "a", "an",
};

fn isFiller(word: []const u8) bool {
    var lower_buf: [64]u8 = undefined;
    if (word.len == 0 or word.len > lower_buf.len) return false;
    for (word, 0..) |c, i| {
        lower_buf[i] = std.ascii.toLower(c);
    }
    const lw = lower_buf[0..word.len];
    for (FILLER_WORDS) |f| {
        if (std.mem.eql(u8, lw, f)) return true;
    }
    return false;
}

fn trimPunct(word: []const u8) []const u8 {
    var start: usize = 0;
    var end: usize = word.len;
    while (start < end and !std.ascii.isAlphanumeric(word[start]) and word[start] != '/' and word[start] != '_' and word[start] != '-') {
        start += 1;
    }
    while (end > start and !std.ascii.isAlphanumeric(word[end - 1]) and word[end - 1] != '_' and word[end - 1] != '-') {
        end -= 1;
    }
    return word[start..end];
}

pub fn main(init: std.process.Init) !void {
    const alloc = init.gpa;
    const args = try init.minimal.args.toSlice(alloc);
    defer alloc.free(args);

    var json_mode = false;
    var input_list: std.ArrayList(u8) = .empty;
    defer input_list.deinit(alloc);

    var i: usize = 1;
    while (i < args.len) : (i += 1) {
        if (std.mem.eql(u8, args[i], "--json")) {
            json_mode = true;
        } else if (std.mem.eql(u8, args[i], "--version")) {
            var out_buf: [256]u8 = undefined;
            var w = std.Io.File.stdout().writer(init.io, &out_buf);
            try w.interface.writeAll("nullclaw-zig 1.0.0 (Camelot-OS Native Token Scrubber)\n");
            try w.interface.flush();
            return;
        } else {
            if (input_list.items.len > 0) try input_list.append(alloc, ' ');
            try input_list.appendSlice(alloc, args[i]);
        }
    }

    const raw = if (input_list.items.len > 0) input_list.items else "CAMELOT_OS_VMAX_READY";
    var anchors: std.ArrayList([]const u8) = .empty;
    defer anchors.deinit(alloc);

    var scrubbed_bytes: usize = 0;
    var total_words: usize = 0;
    var it = std.mem.tokenizeAny(u8, raw, " \t\r\n");
    while (it.next()) |tok| {
        total_words += 1;
        const clean = trimPunct(tok);
        if (clean.len == 0 or isFiller(clean)) continue;
        if (anchors.items.len < 12) {
            try anchors.append(alloc, clean);
            scrubbed_bytes += clean.len;
        }
    }

    var sym_buf: std.ArrayList(u8) = .empty;
    defer sym_buf.deinit(alloc);
    try sym_buf.appendSlice(alloc, "|🧠⊗(⚡💬)⟩ ⟨Omega:");
    if (anchors.items.len == 0) {
        try sym_buf.appendSlice(alloc, "Omnicompetent|Savant|Orthogonal|Symmetry");
    } else {
        for (anchors.items, 0..) |a, idx| {
            if (idx > 0) try sym_buf.append(alloc, '|');
            try sym_buf.appendSlice(alloc, a);
        }
    }
    try sym_buf.appendSlice(alloc, "⟩");

    const raw_len = raw.len;
    const saved_pct: usize = if (raw_len > scrubbed_bytes and raw_len > 0)
        ((raw_len - scrubbed_bytes) * 100) / raw_len
    else
        0;

    var out_buf: [4096]u8 = undefined;
    var w = std.Io.File.stdout().writer(init.io, &out_buf);
    if (json_mode) {
        try w.interface.print(
            "{{\"engine\":\"nullclaw-zig\",\"raw_bytes\":{d},\"anchor_bytes\":{d},\"words_in\":{d},\"anchors_out\":{d},\"reduction_pct\":{d},\"symbolect\":\"{s}\"}}\n",
            .{ raw_len, scrubbed_bytes, total_words, anchors.items.len, saved_pct, sym_buf.items },
        );
    } else {
        try w.interface.print("{s}\n", .{sym_buf.items});
    }
    try w.interface.flush();
}
