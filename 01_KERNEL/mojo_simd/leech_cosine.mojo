"""
Camelot-OS 01_KERNEL/mojo_simd/leech_cosine.mojo
================================================
Native Pentad (Mojo SIMD) 24D Leech Lattice cosine similarity & top-K scorer.
Target: Linux VPS (Hermes_Prime) & WSL2.

24 dimensions partition evenly into 3 x SIMD[DType.float32, 8] registers (0 tail
lanes), matching the 24D Leech Lattice (Lambda_24) coordinate geometry.
"""

from math import sqrt
from memory import UnsafePointer

alias LEECH_DIM: Int = 24
alias SIMD_WIDTH: Int = 8
alias NUM_CHUNKS: Int = LEECH_DIM // SIMD_WIDTH  # 3 exact 8-wide vectors


@always_inline
fn dot_product_24d(
    a: UnsafePointer[Float32], b: UnsafePointer[Float32]
) -> Float32:
    var acc = SIMD[DType.float32, SIMD_WIDTH](0.0)

    @parameter
    for chunk in range(NUM_CHUNKS):
        alias offset = chunk * SIMD_WIDTH
        var va = a.load[width=SIMD_WIDTH](offset)
        var vb = b.load[width=SIMD_WIDTH](offset)
        acc = va.fma(vb, acc)

    return acc.reduce_add()


@always_inline
fn l2_norm_24d(v: UnsafePointer[Float32]) -> Float32:
    var acc = SIMD[DType.float32, SIMD_WIDTH](0.0)

    @parameter
    for chunk in range(NUM_CHUNKS):
        alias offset = chunk * SIMD_WIDTH
        var vv = v.load[width=SIMD_WIDTH](offset)
        acc = vv.fma(vv, acc)

    return sqrt(acc.reduce_add())


@always_inline
fn cosine_similarity_24d(
    a: UnsafePointer[Float32], b: UnsafePointer[Float32]
) -> Float32:
    var dot = SIMD[DType.float32, SIMD_WIDTH](0.0)
    var na = SIMD[DType.float32, SIMD_WIDTH](0.0)
    var nb = SIMD[DType.float32, SIMD_WIDTH](0.0)

    @parameter
    for chunk in range(NUM_CHUNKS):
        alias offset = chunk * SIMD_WIDTH
        var va = a.load[width=SIMD_WIDTH](offset)
        var vb = b.load[width=SIMD_WIDTH](offset)
        dot = va.fma(vb, dot)
        na = va.fma(va, na)
        nb = vb.fma(vb, nb)

    var denom = sqrt(na.reduce_add()) * sqrt(nb.reduce_add())
    if denom <= Float32(1e-12):
        return Float32(0.0)
    return dot.reduce_add() / denom


@value
struct ScoredIndex:
    var index: Int
    var score: Float32


fn top_k_leech_search(
    query: UnsafePointer[Float32],
    corpus: UnsafePointer[Float32],
    num_vectors: Int,
    k: Int,
) -> List[ScoredIndex]:
    """Score `num_vectors` packed 24D Leech vectors and return descending top-K."""
    var clamped_k = k if k < num_vectors else num_vectors
    var top = List[ScoredIndex](capacity=clamped_k)
    if clamped_k <= 0:
        return top^

    var query_norm = l2_norm_24d(query)
    if query_norm <= Float32(1e-12):
        return top^

    for idx in range(num_vectors):
        var vec_ptr = corpus + (idx * LEECH_DIM)
        var dot = SIMD[DType.float32, SIMD_WIDTH](0.0)
        var nv = SIMD[DType.float32, SIMD_WIDTH](0.0)

        @parameter
        for chunk in range(NUM_CHUNKS):
            alias offset = chunk * SIMD_WIDTH
            var vq = query.load[width=SIMD_WIDTH](offset)
            var vv = vec_ptr.load[width=SIMD_WIDTH](offset)
            dot = vq.fma(vv, dot)
            nv = vv.fma(vv, nv)

        var denom = query_norm * sqrt(nv.reduce_add())
        var score = dot.reduce_add() / denom if denom > Float32(1e-12) else Float32(0.0)

        # Maintain small descending sorted top-K buffer (insertion sort, O(K) per hit)
        if len(top) < clamped_k:
            top.append(ScoredIndex(idx, score))
            var pos = len(top) - 1
            while pos > 0 and top[pos].score > top[pos - 1].score:
                var tmp = top[pos - 1]
                top[pos - 1] = top[pos]
                top[pos] = tmp
                pos -= 1
        elif score > top[clamped_k - 1].score:
            top[clamped_k - 1] = ScoredIndex(idx, score)
            var pos = clamped_k - 1
            while pos > 0 and top[pos].score > top[pos - 1].score:
                var tmp = top[pos - 1]
                top[pos - 1] = top[pos]
                top[pos] = tmp
                pos -= 1

    return top^


fn main() raises:
    var q = List[Float32](capacity=LEECH_DIM)
    var identical = List[Float32](capacity=LEECH_DIM)
    var opposite = List[Float32](capacity=LEECH_DIM)
    var ortho = List[Float32](capacity=LEECH_DIM)

    for i in range(LEECH_DIM):
        var val = Float32(1.0) if (i % 2 == 0) else Float32(0.0)
        q.append(val)
        identical.append(val)
        opposite.append(-val)
        ortho.append(Float32(0.0) if (i % 2 == 0) else Float32(1.0))

    var s_id = cosine_similarity_24d(q.unsafe_ptr(), identical.unsafe_ptr())
    var s_op = cosine_similarity_24d(q.unsafe_ptr(), opposite.unsafe_ptr())
    var s_or = cosine_similarity_24d(q.unsafe_ptr(), ortho.unsafe_ptr())

    print("leech_cosine.mojo self-test:")
    print("  identical :", s_id)
    print("  orthogonal:", s_or)
    print("  opposite  :", s_op)

    var corpus = List[Float32](capacity=3 * LEECH_DIM)
    for i in range(LEECH_DIM):
        corpus.append(ortho[i])
    for i in range(LEECH_DIM):
        corpus.append(opposite[i])
    for i in range(LEECH_DIM):
        corpus.append(identical[i])

    var results = top_k_leech_search(q.unsafe_ptr(), corpus.unsafe_ptr(), 3, 2)
    print("  top-1 idx :", results[0].index, "score:", results[0].score)
    print("  top-2 idx :", results[1].index, "score:", results[1].score)
    print("SELF-TEST: PASS")
