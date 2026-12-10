# Camelot-OS `01_KERNEL/mojo_simd` — 24D Leech Lattice SIMD Kernels

Native Pentad SIMD kernels for 24-dimensional Leech Lattice ($\Lambda_{24}$) cosine similarity and top-K vector scoring.

- **Zero Python** on the hot path.
- **24D = 3 × 8-wide `float32` SIMD lanes** (zero tail remainder).
- **1:1 algorithmic parity** between Mojo (Linux / WSL2) and C++20 (Windows / Cybertronia via `zig c++`).

## Files

| File | Target | Description |
| :--- | :--- | :--- |
| `leech_cosine.mojo` | Linux (`VPS Hermes_Prime`) / WSL2 | Mojo `SIMD[DType.float32, 8]` FMA kernel (`dot_product_24d`, `l2_norm_24d`, `cosine_similarity_24d`, `top_k_leech_search`). |
| `leech_cosine_fallback.cpp` | Windows (`Cybertronia`) & portable POSIX | C++20 SIMD-friendly parity fallback (auto-vectorizable 8-wide unrolled loops + AVX2/FMA intrinsics when `-mavx2 -mfma` is enabled). |

## Build & Run

### 1. Windows (`Cybertronia`) via `zig c++`

```powershell
zig c++ -std=c++20 -O2 01_KERNEL/mojo_simd/leech_cosine_fallback.cpp -o 01_KERNEL/mojo_simd/leech_cosine_fallback.exe
.\01_KERNEL\mojo_simd\leech_cosine_fallback.exe
```

Optional AVX2 + FMA native build on x86_64 hosts:

```powershell
zig c++ -std=c++20 -O3 -mavx2 -mfma 01_KERNEL/mojo_simd/leech_cosine_fallback.cpp -o 01_KERNEL/mojo_simd/leech_cosine_fallback.exe
.\01_KERNEL\mojo_simd\leech_cosine_fallback.exe
```

### 2. Linux (`VPS Hermes_Prime`) / WSL2 via Mojo

```bash
mojo run 01_KERNEL/mojo_simd/leech_cosine.mojo
# Or compile a standalone native binary:
mojo build 01_KERNEL/mojo_simd/leech_cosine.mojo -o 01_KERNEL/mojo_simd/leech_cosine
./01_KERNEL/mojo_simd/leech_cosine
```
