# NetWasm Speed Enhancement Engine for Camelot-OS

@ctx|camelot-os.dev/forge/netwasm @typ|Toolchain_Integration id|Ω_FORGE_NETWASM_V1

---

## 🏛️ Overview

**NetWasm** is an independent compiler, CoreLib, native runtime, and SDK that compiles C# and ECMA-335 CIL directly into standalone WebAssembly (WASI Preview 2 Components).

Within **Camelot-OS**, NetWasm serves as an ultra-high-speed execution substrate for:
1. **Sir Octavian (`:8400`)**: Ephemeral micro-agent sandboxing with microsecond cold starts.
2. **Sir Codex**: Zero-GC logic proving and Z3 theorem validation using the `Bump` allocator.
3. **Sir Forge**: Automated C# 15 to WASI P2 compilation pipelines.
4. **Hardware Scarcity Compliance**: Memory footprints starting at **43.8 KB** (Bump) and **47.8 KB** (Compact GC), effortlessly complying with the **4096 MB Node RAM Ceiling**.
5. **Rule 7 Compliance**: 100% native WebAssembly byte execution without desktop CLR, Mono, Python, or Node overhead.

---

## ⚙️ Allocation Strategies

| Collector Strategy | `.csproj` Property Value | Typical Component Size | Overhead Profile | Ideal Use Case |
| :--- | :--- | :--- | :--- | :--- |
| **`Bump`** | `<NetWasmGarbageCollector>Bump</NetWasmGarbageCollector>` | **43.8 KB** | **0% GC pause** | Single-shot CLI jobs, mathematical proofs, AST transforms |
| **`Compact`** | `<NetWasmGarbageCollector>Compact</NetWasmGarbageCollector>` | **47.8 KB** | Precise mark-sweep | Ephemeral agent workers, low-churn telemetry endpoints |
| **`NetWasmGC`** | `<NetWasmGarbageCollector>NetWasm</NetWasmGarbageCollector>` | 51.3 KB | High allocation throughput | Data pipeline batch processors |
| **`Boehm`** | `<NetWasmGarbageCollector>Boehm</NetWasmGarbageCollector>` | 74.1 KB | Conservative scanner | Legacy compatibility layer |

---

## 🚀 Building & Running

```bash
# 1. Install templates from local NetWasm SDK
dotnet new install NetWasm.Templates

# 2. Build Release WASI Preview 2 Component
cd 02_FORGE/netwasm/templates/HelloNetWasm
dotnet build -c Release
dotnet publish -c Release -o publish/

# 3. Execute inside Camelot-OS Wasmtime Sandbox
wasmtime run publish/HelloNetWasm.wasm
```
