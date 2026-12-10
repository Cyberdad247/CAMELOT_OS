// Camelot-OS 01_KERNEL/mojo_simd/leech_cosine_fallback.cpp
// ========================================================
// Native Pentad (C++20 SIMD-friendly parity fallback) for 24D Leech Lattice
// cosine similarity & top-K vector scoring on Windows (Cybertronia) via `zig c++`.
//
// Exact algorithmic parity with `leech_cosine.mojo`:
//   - LEECH_DIM = 24 (3 x 8-wide float32 lanes, zero tail remainder)
//   - Optional AVX2+FMA intrinsics when compiled with `-mavx2 -mfma`,
//     plus auto-vectorizable 8-wide unrolled portable C++20 path.

#include <algorithm>
#include <array>
#include <chrono>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <iomanip>
#include <iostream>
#include <limits>
#include <vector>

#if defined(__AVX2__) && defined(__FMA__)
#include <immintrin.h>
#endif

namespace camelot::leech {

inline constexpr std::size_t LEECH_DIM = 24;
inline constexpr std::size_t SIMD_WIDTH = 8;
inline constexpr std::size_t NUM_CHUNKS = LEECH_DIM / SIMD_WIDTH; // 3 exact chunks

struct alignas(32) LeechVec24 {
    std::array<float, LEECH_DIM> data{};

    [[nodiscard]] const float* ptr() const noexcept { return data.data(); }
    [[nodiscard]] float* ptr() noexcept { return data.data(); }
};

struct ScoredIndex {
    std::size_t index;
    float score;
};

#if defined(__AVX2__) && defined(__FMA__)
inline float hsum256_ps(__m256 v) noexcept {
    __m128 low = _mm256_castps256_ps128(v);
    __m128 high = _mm256_extractf128_ps(v, 1);
    __m128 sum = _mm_add_ps(low, high);
    __m128 shuf = _mm_movehdup_ps(sum);
    sum = _mm_add_ps(sum, shuf);
    shuf = _mm_movehl_ps(shuf, sum);
    sum = _mm_add_ss(sum, shuf);
    return _mm_cvtss_f32(sum);
}
#endif

[[nodiscard]] inline float dot_product_24d(const float* a, const float* b) noexcept {
#if defined(__AVX2__) && defined(__FMA__)
    __m256 acc = _mm256_setzero_ps();
    for (std::size_t chunk = 0; chunk < NUM_CHUNKS; ++chunk) {
        const std::size_t off = chunk * SIMD_WIDTH;
        __m256 va = _mm256_loadu_ps(a + off);
        __m256 vb = _mm256_loadu_ps(b + off);
        acc = _mm256_fmadd_ps(va, vb, acc);
    }
    return hsum256_ps(acc);
#else
    alignas(32) float acc[SIMD_WIDTH] = {0.0f};
    for (std::size_t chunk = 0; chunk < NUM_CHUNKS; ++chunk) {
        const std::size_t off = chunk * SIMD_WIDTH;
        for (std::size_t lane = 0; lane < SIMD_WIDTH; ++lane) {
            acc[lane] += a[off + lane] * b[off + lane];
        }
    }
    float total = 0.0f;
    for (std::size_t lane = 0; lane < SIMD_WIDTH; ++lane) {
        total += acc[lane];
    }
    return total;
#endif
}

[[nodiscard]] inline float l2_norm_24d(const float* v) noexcept {
    return std::sqrt(dot_product_24d(v, v));
}

[[nodiscard]] inline float cosine_similarity_24d(const float* a, const float* b) noexcept {
#if defined(__AVX2__) && defined(__FMA__)
    __m256 dot = _mm256_setzero_ps();
    __m256 na = _mm256_setzero_ps();
    __m256 nb = _mm256_setzero_ps();
    for (std::size_t chunk = 0; chunk < NUM_CHUNKS; ++chunk) {
        const std::size_t off = chunk * SIMD_WIDTH;
        __m256 va = _mm256_loadu_ps(a + off);
        __m256 vb = _mm256_loadu_ps(b + off);
        dot = _mm256_fmadd_ps(va, vb, dot);
        na = _mm256_fmadd_ps(va, va, na);
        nb = _mm256_fmadd_ps(vb, vb, nb);
    }
    const float denom = std::sqrt(hsum256_ps(na)) * std::sqrt(hsum256_ps(nb));
    if (denom <= 1e-12f) {
        return 0.0f;
    }
    return hsum256_ps(dot) / denom;
#else
    alignas(32) float dot[SIMD_WIDTH] = {0.0f};
    alignas(32) float na[SIMD_WIDTH] = {0.0f};
    alignas(32) float nb[SIMD_WIDTH] = {0.0f};
    for (std::size_t chunk = 0; chunk < NUM_CHUNKS; ++chunk) {
        const std::size_t off = chunk * SIMD_WIDTH;
        for (std::size_t lane = 0; lane < SIMD_WIDTH; ++lane) {
            const float va = a[off + lane];
            const float vb = b[off + lane];
            dot[lane] += va * vb;
            na[lane] += va * va;
            nb[lane] += vb * vb;
        }
    }
    float s_dot = 0.0f;
    float s_na = 0.0f;
    float s_nb = 0.0f;
    for (std::size_t lane = 0; lane < SIMD_WIDTH; ++lane) {
        s_dot += dot[lane];
        s_na += na[lane];
        s_nb += nb[lane];
    }
    const float denom = std::sqrt(s_na) * std::sqrt(s_nb);
    if (denom <= 1e-12f) {
        return 0.0f;
    }
    return s_dot / denom;
#endif
}

[[nodiscard]] std::vector<ScoredIndex> top_k_leech_search(
    const float* query,
    const float* corpus,
    std::size_t num_vectors,
    std::size_t k
) {
    const std::size_t clamped_k = std::min(k, num_vectors);
    std::vector<ScoredIndex> top;
    if (clamped_k == 0) {
        return top;
    }
    top.reserve(clamped_k);

    const float query_norm = l2_norm_24d(query);
    if (query_norm <= 1e-12f) {
        return top;
    }

    for (std::size_t idx = 0; idx < num_vectors; ++idx) {
        const float* vec = corpus + (idx * LEECH_DIM);
        const float dot = dot_product_24d(query, vec);
        const float vec_norm = l2_norm_24d(vec);
        const float denom = query_norm * vec_norm;
        const float score = (denom > 1e-12f) ? (dot / denom) : 0.0f;

        if (top.size() < clamped_k) {
            top.push_back(ScoredIndex{idx, score});
            std::size_t pos = top.size() - 1;
            while (pos > 0 && top[pos].score > top[pos - 1].score) {
                std::swap(top[pos], top[pos - 1]);
                --pos;
            }
        } else if (score > top[clamped_k - 1].score) {
            top[clamped_k - 1] = ScoredIndex{idx, score};
            std::size_t pos = clamped_k - 1;
            while (pos > 0 && top[pos].score > top[pos - 1].score) {
                std::swap(top[pos], top[pos - 1]);
                --pos;
            }
        }
    }

    return top;
}

} // namespace camelot::leech

namespace {

bool approx_eq(float a, float b, float eps = 1e-5f) {
    return std::fabs(a - b) <= eps;
}

} // namespace

int main() {
    using namespace camelot::leech;

    LeechVec24 q{};
    LeechVec24 identical{};
    LeechVec24 opposite{};
    LeechVec24 ortho{};
    LeechVec24 zero{};

    for (std::size_t i = 0; i < LEECH_DIM; ++i) {
        const float val = (i % 2 == 0) ? 1.0f : 0.0f;
        q.data[i] = val;
        identical.data[i] = val;
        opposite.data[i] = -val;
        ortho.data[i] = (i % 2 == 0) ? 0.0f : 1.0f;
        zero.data[i] = 0.0f;
    }

    const float s_id = cosine_similarity_24d(q.ptr(), identical.ptr());
    const float s_or = cosine_similarity_24d(q.ptr(), ortho.ptr());
    const float s_op = cosine_similarity_24d(q.ptr(), opposite.ptr());
    const float s_zr = cosine_similarity_24d(q.ptr(), zero.ptr());

    bool ok = true;
    ok &= approx_eq(s_id, 1.0f);
    ok &= approx_eq(s_or, 0.0f);
    ok &= approx_eq(s_op, -1.0f);
    ok &= approx_eq(s_zr, 0.0f);

    // Build a deterministic 4,096-vector 24D corpus and plant known top-3 hits.
    constexpr std::size_t CORPUS_N = 4096;
    std::vector<float> corpus(CORPUS_N * LEECH_DIM, 0.0f);
    for (std::size_t n = 0; n < CORPUS_N; ++n) {
        for (std::size_t d = 0; d < LEECH_DIM; ++d) {
            // Deterministic pseudo-lattice coordinates
            const int sign = ((n * 17 + d * 31) % 3) - 1;
            corpus[n * LEECH_DIM + d] = static_cast<float>(sign) * 0.25f;
        }
    }

    // Plant exact top-3 targets:
    //   idx 1337 -> identical (cosine = 1.0)
    //   idx 2048 -> high partial overlap
    //   idx 7    -> opposite (cosine = -1.0)
    for (std::size_t d = 0; d < LEECH_DIM; ++d) {
        corpus[1337 * LEECH_DIM + d] = identical.data[d];
        corpus[2048 * LEECH_DIM + d] = (d < 20) ? identical.data[d] : 0.1f;
        corpus[7 * LEECH_DIM + d] = opposite.data[d];
    }

    const auto t0 = std::chrono::steady_clock::now();
    const auto top3 = top_k_leech_search(q.ptr(), corpus.data(), CORPUS_N, 3);
    const auto t1 = std::chrono::steady_clock::now();
    const auto elapsed_us =
        std::chrono::duration_cast<std::chrono::microseconds>(t1 - t0).count();

    ok &= (top3.size() == 3);
    ok &= (top3[0].index == 1337 && approx_eq(top3[0].score, 1.0f));
    ok &= (top3[1].index == 2048 && top3[1].score > 0.90f && top3[1].score < 1.0f);
    ok &= (top3[0].score >= top3[1].score && top3[1].score >= top3[2].score);

    std::cout << std::fixed << std::setprecision(6);
    std::cout << "leech_cosine_fallback.cpp self-test (24D Leech Lattice):\n";
    std::cout << "  identical  : " << s_id << "\n";
    std::cout << "  orthogonal : " << s_or << "\n";
    std::cout << "  opposite   : " << s_op << "\n";
    std::cout << "  zero-safe  : " << s_zr << "\n";
    std::cout << "  top-1      : idx=" << top3[0].index << " score=" << top3[0].score << "\n";
    std::cout << "  top-2      : idx=" << top3[1].index << " score=" << top3[1].score << "\n";
    std::cout << "  top-3      : idx=" << top3[2].index << " score=" << top3[2].score << "\n";
    std::cout << "  corpus_4096: " << elapsed_us << " us\n";

    if (!ok) {
        std::cerr << "SELF-TEST: FAIL\n";
        return 1;
    }

    std::cout << "SELF-TEST: PASS\n";
    return 0;
}
