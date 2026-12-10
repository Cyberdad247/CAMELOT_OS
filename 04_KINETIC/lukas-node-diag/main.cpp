// lukas-node-diag — Native C++20 Cybertronia Architecture Walker & Fingerprinter
// Compiled via: zig c++ -std=c++20 -O2 main.cpp -o lukas-node-diag.exe
// Zero external dependencies. Walks depth <= 2 excluding build/vendor noise,
// computes directory/file/byte totals + deterministic FNV-1a 64-bit & SHA-256 fingerprint.

#include <algorithm>
#include <array>
#include <chrono>
#include <cstdint>
#include <cstdio>
#include <cstring>
#include <filesystem>
#include <iomanip>
#include <iostream>
#include <sstream>
#include <string>
#include <string_view>
#include <unordered_set>
#include <vector>

namespace fs = std::filesystem;

namespace {

constexpr int kMaxDepth = 2;

const std::unordered_set<std::string_view> kExcludedDirs = {
    ".git",
    "node_modules",
    ".venv",
    "target",
    "__pycache__",
    ".next",
    ".turbo",
    ".worktrees",
    ".camelot",
    "dist",
    "build",
    ".pytest_cache",
};

struct Fnv1a64 {
    uint64_t hash = 0xcbf29ce484222325ULL;

    void update(const uint8_t* data, size_t len) noexcept {
        for (size_t i = 0; i < len; ++i) {
            hash ^= static_cast<uint64_t>(data[i]);
            hash *= 0x100000001b3ULL;
        }
    }

    void update(std::string_view sv) noexcept {
        update(reinterpret_cast<const uint8_t*>(sv.data()), sv.size());
    }

    std::string hex() const {
        char buf[17];
        std::snprintf(buf, sizeof(buf), "%016llx", static_cast<unsigned long long>(hash));
        return std::string(buf);
    }
};

struct Sha256 {
    std::array<uint32_t, 8> state = {
        0x6a09e667u, 0xbb67ae85u, 0x3c6ef372u, 0xa54ff53au,
        0x510e527fu, 0x9b05688cu, 0x1f83d9abu, 0x5be0cd19u,
    };
    uint64_t bit_len = 0;
    std::array<uint8_t, 64> buffer{};
    size_t buffer_len = 0;

    static constexpr std::array<uint32_t, 64> kK = {
        0x428a2f98u, 0x71374491u, 0xb5c0fbcfu, 0xe9b5dba5u, 0x3956c25bu, 0x59f111f1u, 0x923f82a4u, 0xab1c5ed5u,
        0xd807aa98u, 0x12835b01u, 0x243185beu, 0x550c7dc3u, 0x72be5d74u, 0x80deb1feu, 0x9bdc06a7u, 0xc19bf174u,
        0xe49b69c1u, 0xefbe4786u, 0x0fc19dc6u, 0x240ca1ccu, 0x2de92c6fu, 0x4a7484aau, 0x5cb0a9dcu, 0x76f988dau,
        0x983e5152u, 0xa831c66du, 0xb00327c8u, 0xbf597fc7u, 0xc6e00bf3u, 0xd5a79147u, 0x06ca6351u, 0x14292967u,
        0x27b70a85u, 0x2e1b2138u, 0x4d2c6dfcu, 0x53380d13u, 0x650a7354u, 0x766a0abbu, 0x81c2c92eu, 0x92722c85u,
        0xa2bfe8a1u, 0xa81a664bu, 0xc24b8b70u, 0xc76c51a3u, 0xd192e819u, 0xd6990624u, 0xf40e3585u, 0x106aa070u,
        0x19a4c116u, 0x1e376c08u, 0x2748774cu, 0x34b0bcb5u, 0x391c0cb3u, 0x4ed8aa4au, 0x5b9cca4fu, 0x682e6ff3u,
        0x748f82eeu, 0x78a5636fu, 0x84c87814u, 0x8cc70208u, 0x90befffau, 0xa4506cebu, 0xbef9a3f7u, 0xc67178f2u,
    };

    static inline uint32_t rotr(uint32_t x, uint32_t n) noexcept {
        return (x >> n) | (x << (32u - n));
    }

    void transform(const uint8_t block[64]) noexcept {
        uint32_t w[64];
        for (int i = 0; i < 16; ++i) {
            w[i] = (static_cast<uint32_t>(block[i * 4]) << 24) |
                   (static_cast<uint32_t>(block[i * 4 + 1]) << 16) |
                   (static_cast<uint32_t>(block[i * 4 + 2]) << 8) |
                   (static_cast<uint32_t>(block[i * 4 + 3]));
        }
        for (int i = 16; i < 64; ++i) {
            uint32_t s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >> 3);
            uint32_t s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >> 10);
            w[i] = w[i - 16] + s0 + w[i - 7] + s1;
        }

        uint32_t a = state[0], b = state[1], c = state[2], d = state[3];
        uint32_t e = state[4], f = state[5], g = state[6], h = state[7];

        for (int i = 0; i < 64; ++i) {
            uint32_t s1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
            uint32_t ch = (e & f) ^ ((~e) & g);
            uint32_t temp1 = h + s1 + ch + kK[i] + w[i];
            uint32_t s0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
            uint32_t maj = (a & b) ^ (a & c) ^ (b & c);
            uint32_t temp2 = s0 + maj;

            h = g;
            g = f;
            f = e;
            e = d + temp1;
            d = c;
            c = b;
            b = a;
            a = temp1 + temp2;
        }

        state[0] += a; state[1] += b; state[2] += c; state[3] += d;
        state[4] += e; state[5] += f; state[6] += g; state[7] += h;
    }

    void update(const uint8_t* data, size_t len) noexcept {
        for (size_t i = 0; i < len; ++i) {
            buffer[buffer_len++] = data[i];
            if (buffer_len == 64) {
                transform(buffer.data());
                bit_len += 512;
                buffer_len = 0;
            }
        }
    }

    void update(std::string_view sv) noexcept {
        update(reinterpret_cast<const uint8_t*>(sv.data()), sv.size());
    }

    std::string final_hex() {
        bit_len += static_cast<uint64_t>(buffer_len) * 8ULL;
        buffer[buffer_len++] = 0x80u;
        if (buffer_len > 56) {
            while (buffer_len < 64) buffer[buffer_len++] = 0;
            transform(buffer.data());
            buffer_len = 0;
        }
        while (buffer_len < 56) buffer[buffer_len++] = 0;
        for (int i = 7; i >= 0; --i) {
            buffer[buffer_len++] = static_cast<uint8_t>((bit_len >> (i * 8)) & 0xffu);
        }
        transform(buffer.data());

        std::ostringstream oss;
        oss << std::hex << std::setfill('0');
        for (uint32_t word : state) {
            oss << std::setw(8) << word;
        }
        return oss.str();
    }
};

std::string json_escape(std::string_view sv) {
    std::string out;
    out.reserve(sv.size() + 8);
    for (unsigned char c : sv) {
        switch (c) {
            case '"': out += "\\\""; break;
            case '\\': out += "\\\\"; break;
            case '\n': out += "\\n"; break;
            case '\r': out += "\\r"; break;
            case '\t': out += "\\t"; break;
            default:
                if (c < 0x20) {
                    char buf[7];
                    std::snprintf(buf, sizeof(buf), "\\u%04x", c);
                    out += buf;
                } else {
                    out.push_back(static_cast<char>(c));
                }
        }
    }
    return out;
}

struct WalkRecord {
    std::string rel_path;
    bool is_dir = false;
    uint64_t bytes = 0;
};

struct WalkStats {
    uint64_t directories = 0;
    uint64_t files = 0;
    uint64_t total_bytes = 0;
    uint64_t excluded_hits = 0;
    std::vector<WalkRecord> records;
};

void walk_dir(const fs::path& dir, const std::string& rel_prefix, int depth, WalkStats& stats) {
    if (depth > kMaxDepth) {
        return;
    }

    std::error_code ec;
    fs::directory_iterator it(dir, fs::directory_options::skip_permission_denied, ec);
    if (ec) {
        return;
    }

    for (const fs::directory_entry& entry : it) {
        std::error_code entry_ec;
        auto u8name = entry.path().filename().u8string();
        std::string name(reinterpret_cast<const char*>(u8name.data()), u8name.size());

        if (kExcludedDirs.contains(name)) {
            ++stats.excluded_hits;
            continue;
        }

        const bool is_symlink = entry.is_symlink(entry_ec);
        if (entry_ec || is_symlink) {
            continue;
        }

        std::string rel = rel_prefix.empty() ? name : (rel_prefix + "/" + name);

        if (entry.is_directory(entry_ec) && !entry_ec) {
            ++stats.directories;
            stats.records.push_back(WalkRecord{rel, true, 0});
            if (depth < kMaxDepth) {
                walk_dir(entry.path(), rel, depth + 1, stats);
            }
        } else if (entry.is_regular_file(entry_ec) && !entry_ec) {
            std::error_code sz_ec;
            uint64_t sz = entry.file_size(sz_ec);
            if (sz_ec) {
                sz = 0;
            }
            ++stats.files;
            stats.total_bytes += sz;
            stats.records.push_back(WalkRecord{rel, false, sz});
        }
    }
}

} // namespace

int main(int argc, char* argv[]) {
    const auto t0 = std::chrono::steady_clock::now();

    fs::path root = (argc > 1) ? fs::path(argv[1]) : fs::current_path();
    std::error_code abs_ec;
    fs::path canonical_root = fs::weakly_canonical(root, abs_ec);
    if (!abs_ec) {
        root = canonical_root;
    }

    if (!fs::exists(root) || !fs::is_directory(root)) {
        std::cerr << "{\"error\":\"target path does not exist or is not a directory\"}\n";
        return 1;
    }

    WalkStats stats;
    stats.records.reserve(2048);
    walk_dir(root, "", 1, stats);

    // Sort canonically by relative path so fingerprints are 100% deterministic.
    std::sort(stats.records.begin(), stats.records.end(),
              [](const WalkRecord& a, const WalkRecord& b) {
                  return a.rel_path < b.rel_path;
              });

    Fnv1a64 fnv;
    Sha256 sha;
    for (const auto& rec : stats.records) {
        std::string line;
        line.reserve(rec.rel_path.size() + 24);
        line.push_back(rec.is_dir ? 'D' : 'F');
        line.push_back('|');
        line.append(rec.rel_path);
        line.push_back('|');
        line.append(std::to_string(rec.bytes));
        line.push_back('\n');
        fnv.update(line);
        sha.update(line);
    }

    const std::string fnv_hex = fnv.hex();
    const std::string sha_hex = sha.final_hex();

    const auto t1 = std::chrono::steady_clock::now();
    const double elapsed_ms =
        std::chrono::duration<double, std::milli>(t1 - t0).count();

    auto u8root = root.u8string();
    std::string root_str(reinterpret_cast<const char*>(u8root.data()), u8root.size());

    std::ostringstream out;
    out << "{\n"
        << "  \"tool\": \"lukas-node-diag\",\n"
        << "  \"root\": \"" << json_escape(root_str) << "\",\n"
        << "  \"max_depth\": " << kMaxDepth << ",\n"
        << "  \"directories\": " << stats.directories << ",\n"
        << "  \"files\": " << stats.files << ",\n"
        << "  \"total_bytes\": " << stats.total_bytes << ",\n"
        << "  \"excluded_hits\": " << stats.excluded_hits << ",\n"
        << "  \"fingerprint\": {\n"
        << "    \"fnv1a_64\": \"" << fnv_hex << "\",\n"
        << "    \"sha256\": \"" << sha_hex << "\"\n"
        << "  },\n"
        << "  \"elapsed_ms\": " << std::fixed << std::setprecision(3) << elapsed_ms << "\n"
        << "}\n";

    std::cout << out.str();
    return 0;
}
