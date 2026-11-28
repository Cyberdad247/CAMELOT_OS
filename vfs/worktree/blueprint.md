# BIFROST MULTIVOICE ROUTER — CONSOLIDATED UNIFIED ARCHITECTURE BLUEPRINT
@ctx|camelot-os.dev/ukg/v10001/voice_router @typ|Architectural_Blueprint id|Ω_MULTIVOICE_CONSOLIDATED_V1

---

## 🏛️ Executive Architectural Synthesis

This blueprint synthesizes the best architectures, security protocols, and visual presentations across all divergent branches of the Multi-Persona Voice Router repository:
1. **Branch `multivoice-remote/main` (VOICE-001 to VOICE-005 Core Security & Telephony Engine)**:
   - **VOICE-001**: Comprehensive schema fixtures and persona contract validation suite.
   - **VOICE-002**: Strict policy, consent, approval, and lease engine preventing unauthorized voice egress.
   - **VOICE-003**: Deterministic provider simulator and inbound webhook normalizer.
   - **VOICE-004**: Paladin Gideon independent verification and tamper-evident SHA-256 receipt chaining.
   - **VOICE-005**: Native Fonoster SIP/WebRTC real-fork adapter.
2. **Branch `multivoice-remote/feature/bifrost-bridge-implementation` (Bifrost & Terminal Substrate)**:
   - **GenesisTerminal**: High-speed, 16-bit retro terminal component providing zero-overhead ASCII telemetry.
   - **Distiller Prime Contract**: Dynamic context compression reducing LLM prompt bloat by >80%.
   - **ToonUKG Bootstrap Crystal**: Micro-quantized knowledge nodes.
3. **Branch `multivoice-remote/feat/multivoice-router` (Edge Autonomous Workers & Routing Engine)**:
   - **OmniRoute & 9router-go**: Real-Time Kinematics (RTK) tool cloaking and multi-provider failover.
   - **FreeLLM Multi-Provider Gateway**: Token sanitization and seamless provider rollover.
   - **MagSafe Ambient Audio Bridge**: Dual-microphone spatial acoustic sensing.
4. **Active Workspace `packages/multivoice-router` (Gemini Live Duplex & Hermes Dashboard Wrapper)**:
   - **Gemini Live Bidirectional Streaming**: Sub-100ms real-time audio I/O via WebSockets.
   - **NotebookLM CloudBrain Integration**: Direct tie-in to the 294-notebook WorldTree mesh.
   - **Sir Hermes Sovereign Wrapper & Dashboard**: Full interactive dashboard with dual-IP selection (Public `162.35.107.134` / Tailscale `100.110.180.18`), sandboxed iframe to Hermes Agent UI (`:80` / `:9119`), API Gateway inspection, and cgroup memory indicator (768MB under 8192MB VPS server cap).

---

## 📐 System Architecture Diagram

```mermaid
graph TD
    User["👤 Human Operator (Voice / Web)"]

    subgraph RouterUI ["🖥️ Multi-Persona Voice Router UI (Port :5173 / :3000)"]
        LiveChat["Live Transcript & Audio Visualizer"]
        HermesDash["Hermes Dashboard & Sovereign Wrapper (:80 / :9119)"]
        Sources["Knowledge Source Manager"]
        NLMLab["NotebookLM CloudBrain Lab"]
        MCPHub["FastMCP & Tool Cloaking Hub"]
    end

    subgraph VoiceEngine ["🎙️ OmniVoice Routing Engine"]
        ProfileReg["Voice Profile Registry"]
        RouterCore["OmniVoice Router Core"]
        Fonoster["Fonoster SIP/WebRTC Adapter (VOICE-005)"]
        GeminiLive["Gemini Live Bidirectional WebSocket"]
    end

    subgraph SecurityPolicy ["🛡️ Gideon Verification & Policy Engine"]
        Consent["Policy & Lease Engine (VOICE-002)"]
        Gideon["Gideon Receipt Chain (VOICE-004)"]
        Sim["Deterministic Simulator (VOICE-003)"]
    end

    subgraph SovereignServers ["🌐 Tailscale Mesh & VPS Core"]
        VPS["KVM563 Sovereign Server (100.110.180.18)"]
        HermesAgent["Hermes Agent Trajectory Daemon (:9119)"]
        Bifrost["Bifrost Gateway (:3001)"]
        Cybertronia["Cybertronia Edge Node (100.118.224.52)"]
    end

    User <==> LiveChat
    User <==> HermesDash
    LiveChat --> VoiceEngine
    VoiceEngine --> SecurityPolicy
    SecurityPolicy --> SovereignServers
    HermesDash <==>|"mTLS / Tailscale HTTP"| HermesAgent
```

---

## 🔒 Resource Governance & Invariants
- **Global Law 03 Compliant**: Edge Node allocated $<4,096$ MB; Sovereign Server allocated $<8,192$ MB. Hermes process containerized under 768 MB cgroup slice.
- **Zero-Drop Resilience**: Audio buffers use circular Float32Array arrays. Mutations buffer into `cloudbrain_outbox.jsonl` if cloud endpoints are detached.
