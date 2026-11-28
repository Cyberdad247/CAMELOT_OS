import { useEffect, useState } from 'react';
import { Smartphone, Radio, Send, ShieldAlert, CheckCircle2, AlertTriangle, RefreshCw, Activity, Terminal } from 'lucide-react';

interface GatewayStatus {
  status: string;
  gatewayUrl: string;
  reachable: boolean;
  details?: unknown;
}

interface SmsRecord {
  id: string;
  type: 'SMS' | 'DATA_SMS' | 'MMS';
  direction: 'OUTBOUND' | 'INBOUND';
  phoneNumbers: string[];
  content: string;
  port?: number;
  status: string;
  timestamp: number;
}

export function SmsGatewayCartridge() {
  const [status, setStatus] = useState<GatewayStatus | null>(null);
  const [history, setHistory] = useState<SmsRecord[]>([]);
  const [phoneNumber, setPhoneNumber] = useState('+12165550199');
  const [smsText, setSmsText] = useState('//CAMELOT: S26 Ultra Carrier Sentinel online.');
  const [dataPayload, setDataPayload] = useState('CELLULAR_OOB_HEARTBEAT:OK');
  const [dataPort, setDataPort] = useState(53739);
  const [activeTab, setActiveTab] = useState<'SMS' | 'DATA_SMS' | 'HITL'>('SMS');
  const [isSending, setIsSending] = useState(false);
  const [lastFeedback, setLastFeedback] = useState<string | null>(null);

  const refreshState = async () => {
    try {
      const resHealth = await fetch('/v1/sms/health').catch(() => null);
      if (resHealth && resHealth.ok) {
        const data = await resHealth.json();
        setStatus(data);
      } else {
        setStatus({
          status: 'OFFLINE_STANDBY',
          gatewayUrl: 'http://100.106.246.126:8080',
          reachable: false,
          details: 'Direct Tailscale route pending'
        });
      }

      const resHist = await fetch('/v1/sms/history').catch(() => null);
      if (resHist && resHist.ok) {
        const data = await resHist.json();
        setHistory(data.messages || []);
      }
    } catch {
      // Offline fallback
    }
  };

  useEffect(() => {
    refreshState();
    const interval = setInterval(refreshState, 5000);
    return () => clearInterval(interval);
  }, []);

  const handleSendSms = async () => {
    setIsSending(true);
    setLastFeedback(null);
    try {
      const res = await fetch('/v1/sms/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phoneNumbers: [phoneNumber],
          message: smsText,
          priority: 1
        })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setLastFeedback(`SMS Dispatched: ID ${data.id}`);
        refreshState();
      } else {
        setLastFeedback(`Send error: ${data.error || 'Failed'}`);
      }
    } catch (e: unknown) {
      setLastFeedback(`Network error: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setIsSending(false);
    }
  };

  const handleSendDataSms = async () => {
    setIsSending(true);
    setLastFeedback(null);
    try {
      const res = await fetch('/v1/sms/send-data', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phoneNumbers: [phoneNumber],
          payload: dataPayload,
          port: dataPort,
          priority: 1
        })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setLastFeedback(`Binary Data-SMS Dispatched to port ${dataPort}: ID ${data.id}`);
        refreshState();
      } else {
        setLastFeedback(`Data-SMS error: ${data.error || 'Failed'}`);
      }
    } catch (e: unknown) {
      setLastFeedback(`Network error: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setIsSending(false);
    }
  };

  const handleSimulateHitl = async () => {
    setIsSending(true);
    setLastFeedback(null);
    const mockNonce = `0x${Math.floor(Math.random() * 0xFFFFFF).toString(16).toUpperCase()}`;
    const hitlMessage = `[CAMELOT IRON GATE] Risk 85/100: KINETIC_FORCE_SYNC. Reply '//GO ${mockNonce}' to authorize.`;
    try {
      const res = await fetch('/v1/sms/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phoneNumbers: [phoneNumber],
          message: hitlMessage,
          priority: 2
        })
      });
      const data = await res.json();
      if (res.ok) {
        setLastFeedback(`Iron Gate Challenge Sent! Nonce: ${mockNonce} (Awaiting Operator SMS //GO ${mockNonce})`);
        refreshState();
      } else {
        setLastFeedback(`HITL Dispatch error: ${data.error || 'Failed'}`);
      }
    } catch (e: unknown) {
      setLastFeedback(`Error: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="h-full w-full overflow-y-auto p-4 sm:p-6 lg:p-8 space-y-6 text-[#F1EFF4] font-['Spectral']">
      {/* Top Banner: Excalibur S26 Ultra SMS Gateway Sentinel */}
      <div className="border border-[#10B981]/40 bg-gradient-to-r from-[#051510] to-[#0a1020] p-4 sm:p-5 rounded-lg flex flex-col md:flex-row justify-between items-start md:items-center gap-4 shadow-[0_0_30px_rgba(16,185,129,0.15)]">
        <div className="flex items-center gap-3.5">
          <div className="p-3 bg-[#10B981]/20 border border-[#10B981]/60 rounded-md">
            <Radio className="w-6 h-6 text-[#10B981] animate-pulse" />
          </div>
          <div>
            <h2 className="text-lg font-['Cinzel'] font-bold text-[#10B981] tracking-wider flex items-center gap-2">
              EXCALIBUR CELLULAR GATEWAY // S26 ULTRA
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#10B981]/20 text-[#10B981] border border-[#10B981]/40">
                PORT 8080 : NETTY
              </span>
            </h2>
            <p className="text-xs text-neutral-400 font-mono">
              Target Substrate: <span className="text-[#D4AF37]">100.106.246.126:8080</span> | Data-SMS Port: <span className="text-[#10B981]">53739</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-right font-mono text-xs">
            <span className="text-neutral-400 block text-[10px]">CARRIER STATUS</span>
            <span className={status?.reachable ? "text-emerald-400 font-bold" : "text-amber-400 font-bold"}>
              {status?.reachable ? "ONLINE & TETHERED" : "STANDBY (SECURE PROXY)"}
            </span>
          </div>
          <button
            onClick={refreshState}
            className="p-2 border border-[#10B981]/40 rounded hover:bg-[#10B981]/20 transition"
            title="Refresh status"
          >
            <RefreshCw className="w-4 h-4 text-[#10B981]" />
          </button>
        </div>
      </div>

      {/* Control Surface & Dispatch Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Dispatch Console (7 cols) */}
        <div className="lg:col-span-7 space-y-4">
          <div className="border border-[#D4AF37]/30 bg-black/50 p-5 rounded-lg space-y-4">
            <div className="flex items-center justify-between border-b border-[#D4AF37]/20 pb-3">
              <div className="flex items-center gap-2">
                <Terminal className="w-4 h-4 text-[#D4AF37]" />
                <h3 className="font-['Cinzel'] font-bold text-sm text-[#D4AF37] tracking-wider">
                  TELECOMMUNICATIONS DISPATCH CONSOLE
                </h3>
              </div>

              {/* Mode Tabs */}
              <div className="flex items-center gap-1">
                {(['SMS', 'DATA_SMS', 'HITL'] as const).map(tab => (
                  <button
                    key={tab}
                    onClick={() => setActiveTab(tab)}
                    className={`px-3 py-1 rounded text-[11px] font-mono tracking-wider transition cursor-pointer ${
                      activeTab === tab
                        ? 'bg-[#D4AF37] text-black font-bold'
                        : 'bg-neutral-900 text-neutral-400 hover:text-white border border-neutral-800'
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>
            </div>

            {/* Recipient Input */}
            <div className="space-y-1.5 font-mono text-xs">
              <label className="text-neutral-400 block text-[11px]">RECIPIENT OPERATOR E.164 NUMBER</label>
              <input
                type="text"
                value={phoneNumber}
                onChange={e => setPhoneNumber(e.target.value)}
                className="w-full bg-neutral-950 border border-neutral-800 p-2.5 rounded text-neutral-200 focus:outline-none focus:border-[#D4AF37]"
                placeholder="+12165550199"
              />
            </div>

            {/* Tab 1: SMS */}
            {activeTab === 'SMS' && (
              <div className="space-y-3 font-mono text-xs">
                <div className="space-y-1.5">
                  <label className="text-neutral-400 block text-[11px]">TEXT MESSAGE BODY</label>
                  <textarea
                    rows={4}
                    value={smsText}
                    onChange={e => setSmsText(e.target.value)}
                    className="w-full bg-neutral-950 border border-neutral-800 p-2.5 rounded text-neutral-200 focus:outline-none focus:border-[#D4AF37]"
                    placeholder="Enter message to dispatch..."
                  />
                </div>
                <button
                  onClick={handleSendSms}
                  disabled={isSending}
                  className="w-full bg-[#D4AF37] hover:bg-[#D4AF37]/80 text-black font-['Cinzel'] font-bold py-2.5 px-4 rounded text-xs flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  <span>{isSending ? 'DISPATCHING TO S26 ULTRA...' : 'DISPATCH OUTBOUND SMS'}</span>
                </button>
              </div>
            )}

            {/* Tab 2: Binary Data-SMS */}
            {activeTab === 'DATA_SMS' && (
              <div className="space-y-3 font-mono text-xs">
                <div className="grid grid-cols-3 gap-3">
                  <div className="col-span-1 space-y-1.5">
                    <label className="text-neutral-400 block text-[11px]">TARGET PORT</label>
                    <input
                      type="number"
                      value={dataPort}
                      onChange={e => setDataPort(Number(e.target.value))}
                      className="w-full bg-neutral-950 border border-neutral-800 p-2 rounded text-neutral-200"
                    />
                  </div>
                  <div className="col-span-2 space-y-1.5">
                    <label className="text-neutral-400 block text-[11px]">PROTOCOL</label>
                    <div className="p-2 bg-neutral-900 border border-neutral-800 rounded text-emerald-400 text-[11px]">
                      Camelot OOB Cellular Framing (0xCA)
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-neutral-400 block text-[11px]">BINARY PAYLOAD (UTF-8 / BASE64)</label>
                  <textarea
                    rows={3}
                    value={dataPayload}
                    onChange={e => setDataPayload(e.target.value)}
                    className="w-full bg-neutral-950 border border-neutral-800 p-2.5 rounded text-neutral-200 focus:outline-none focus:border-[#10B981]"
                    placeholder="Raw byte string or Base64..."
                  />
                </div>

                <button
                  onClick={handleSendDataSms}
                  disabled={isSending}
                  className="w-full bg-[#10B981] hover:bg-[#10B981]/80 text-black font-['Cinzel'] font-bold py-2.5 px-4 rounded text-xs flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  <Radio className="w-4 h-4" />
                  <span>{isSending ? 'TRANSMITTING BINARY PDU...' : `TRANSMIT DATA-SMS (PORT ${dataPort})`}</span>
                </button>
              </div>
            )}

            {/* Tab 3: Titanium Law III Iron Gate HITL */}
            {activeTab === 'HITL' && (
              <div className="space-y-3 font-mono text-xs border border-amber-900/40 bg-amber-950/10 p-3.5 rounded">
                <div className="flex items-center gap-2 text-amber-400 font-bold">
                  <ShieldAlert className="w-4 h-4" />
                  <span>TITANIUM LAW III: IRON GATE HITL SMS CHALLENGE</span>
                </div>
                <p className="text-[11px] text-neutral-400">
                  Generates an ephemeral, single-use 6-character cryptographic nonce (e.g., 0x9B4F) for operations with risk &gt;= 50. Requires operator affirmative SMS reply with <code className="text-[#D4AF37]">//GO &lt;nonce&gt;</code> to unseal execution.
                </p>
                <button
                  onClick={handleSimulateHitl}
                  disabled={isSending}
                  className="w-full bg-amber-500 hover:bg-amber-400 text-black font-['Cinzel'] font-bold py-2.5 px-4 rounded text-xs flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  <ShieldAlert className="w-4 h-4" />
                  <span>{isSending ? 'DISPATCHING CHALLENGE...' : 'ISSUE HITL SMS NONCE CHALLENGE'}</span>
                </button>
              </div>
            )}

            {lastFeedback && (
              <div className="p-2.5 rounded bg-neutral-900 border border-neutral-800 font-mono text-xs text-[#D4AF37]">
                {lastFeedback}
              </div>
            )}
          </div>
        </div>

        {/* Right: Specifications & Architecture (5 cols) */}
        <div className="lg:col-span-5 space-y-4 font-mono text-xs">
          <div className="border border-[#4B0082]/60 bg-black/40 p-4 rounded-lg space-y-3">
            <h4 className="font-['Cinzel'] font-bold text-[#E5B842] tracking-wider flex items-center gap-1.5">
              <Smartphone className="w-4 h-4 text-[#E5B842]" />
              CARRIER PROTOCOL &amp; SUBSTRATE
            </h4>
            <div className="space-y-2 text-[11px] text-neutral-300">
              <div className="flex justify-between py-1 border-b border-neutral-900">
                <span className="text-neutral-500">Android Node:</span>
                <span className="text-cyan-400">Excalibur S26 Ultra (5G)</span>
              </div>
              <div className="flex justify-between py-1 border-b border-neutral-900">
                <span className="text-neutral-500">Embedded Server:</span>
                <span className="text-emerald-400">Ktor Netty (:8080)</span>
              </div>
              <div className="flex justify-between py-1 border-b border-neutral-900">
                <span className="text-neutral-500">HMAC Webhooks:</span>
                <span className="text-[#D4AF37]">PayloadSigningPlugin (SHA-256)</span>
              </div>
              <div className="flex justify-between py-1 border-b border-neutral-900">
                <span className="text-neutral-500">OOB Data-SMS:</span>
                <span className="text-purple-400">Port 53739 (140-byte Binary)</span>
              </div>
              <div className="flex justify-between py-1 border-b border-neutral-900">
                <span className="text-neutral-500">Security Gate:</span>
                <span className="text-amber-400">Titanium Law III Nonce Bridge</span>
              </div>
            </div>
          </div>

          <div className="border border-neutral-800 bg-neutral-950/80 p-4 rounded-lg space-y-2">
            <h4 className="font-['Cinzel'] font-bold text-neutral-300 tracking-wider">
              ZERO-CLOUD RESILIENCE
            </h4>
            <p className="text-[11px] text-neutral-400 leading-relaxed">
              When WAN, DNS, or fiber routing fails, Camelot-OS falls back to direct cell tower signaling. Binary Data-SMS heartbeats preserve sovereign control without touching public cloud messaging brokers.
            </p>
          </div>
        </div>
      </div>

      {/* Bottom: Message Activity & Receipts Audit Ledger */}
      <div className="border border-neutral-800 bg-black/60 p-4 rounded-lg space-y-3 font-mono text-xs">
        <div className="flex items-center justify-between">
          <h3 className="font-['Cinzel'] font-bold text-sm text-[#D4AF37] tracking-wider flex items-center gap-2">
            <Activity className="w-4 h-4 text-[#D4AF37]" />
            CELLULAR TRAFFIC &amp; RECEIPT LEDGER
          </h3>
          <span className="text-[10px] text-neutral-500">{history.length} records in active ring buffer</span>
        </div>

        {history.length === 0 ? (
          <div className="text-neutral-500 text-center py-6 text-xs italic">
            No cellular packets logged yet in this session.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[11px]">
              <thead className="text-neutral-500 border-b border-neutral-800">
                <tr>
                  <th className="py-2">DIR</th>
                  <th className="py-2">TYPE</th>
                  <th className="py-2">RECIPIENT / SENDER</th>
                  <th className="py-2">CONTENT</th>
                  <th className="py-2">STATUS</th>
                  <th className="py-2">TIME</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-900 text-neutral-300">
                {history.slice(0, 10).map(rec => (
                  <tr key={rec.id} className="hover:bg-neutral-900/40">
                    <td className="py-2">
                      <span className={`px-1.5 py-0.5 rounded text-[9px] ${rec.direction === 'OUTBOUND' ? 'bg-cyan-950 text-cyan-400' : 'bg-emerald-950 text-emerald-400'}`}>
                        {rec.direction}
                      </span>
                    </td>
                    <td className="py-2 font-bold">{rec.type}</td>
                    <td className="py-2 text-neutral-400">{rec.phoneNumbers.join(', ')}</td>
                    <td className="py-2 text-neutral-200 max-w-xs truncate">{rec.content}</td>
                    <td className="py-2">
                      <span className={`px-1.5 py-0.5 rounded text-[9px] ${rec.status === 'SENT' || rec.status === 'RECEIVED' ? 'text-emerald-400' : 'text-amber-400'}`}>
                        {rec.status}
                      </span>
                    </td>
                    <td className="py-2 text-neutral-500">{new Date(rec.timestamp).toLocaleTimeString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
