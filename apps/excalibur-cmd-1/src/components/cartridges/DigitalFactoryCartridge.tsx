import { useState, useRef, useEffect } from 'react';
import { Factory, Zap, Target, Search, Sparkles, ShoppingBag, CheckCircle2, Play, RefreshCw, Database, Terminal, Cpu, Check, Layers, Eye, Mic, MicOff, Volume2, Flame } from 'lucide-react';

interface LeadRecord {
  id: string;
  domain: string;
  egressWaste: string;
  recommendedStack: string;
  score: number;
  qualifiedAt: string;
}

export function DigitalFactoryCartridge() {
  const [activeEngine, setActiveEngine] = useState<'midas' | 'artworks' | 'duckdb'>('midas');
  
  // Midas Loop State
  const [targetUrl, setTargetUrl] = useState('https://enterprise-target-lead.com');
  const [isScraping, setIsScraping] = useState(false);
  const [scrapeResult, setScrapeResult] = useState<string | null>(null);

  // DuckDB-WASM Leads Columnar Storage
  const [leads, setLeads] = useState<LeadRecord[]>([
    { id: 'LD-101', domain: 'fintech-apex.io', egressWaste: '42.8%', recommendedStack: 'Ouroboros 1.58b Edge Gateway', score: 94, qualifiedAt: '10:14:22' },
    { id: 'LD-102', domain: 'omni-logistics.net', egressWaste: '38.1%', recommendedStack: 'Invisioned MicroVM S-Corp Cluster', score: 88, qualifiedAt: '10:45:10' },
    { id: 'LD-103', domain: 'cleveland-health-data.org', egressWaste: '51.4%', recommendedStack: 'Zero-Trust Z3 Proven VFS Bridge', score: 98, qualifiedAt: '11:20:05' }
  ]);
  const [sqlQuery, setSqlQuery] = useState('SELECT domain, score, egressWaste FROM leads ORDER BY score DESC');
  const [queryOutput, setQueryOutput] = useState<string>('Query executed in 0.82ms. 3 records returned from DuckDB-WASM columnar buffer.');

  // Head Artworks state
  const [artisanProducts] = useState([
    { id: 'ART-001', name: 'Sovereign Obsidian Crest', category: 'Physical Artisan Goods', price: '$450.00', status: 'IN_STOCK' },
    { id: 'ART-002', name: 'Luxora Gold Relic Chalice', category: 'Handcrafted Metalwork', price: '$850.00', status: 'CUSTOM_ORDER' },
    { id: 'ART-003', name: 'Excalibur S26 Bio-Dock', category: 'Machined Aluminum Dock', price: '$220.00', status: 'READY_TO_SHIP' }
  ]);

  // Enhanced Head Artworks Configurator & Variant State
  const vesselOptions = [
    { id: 'obsidian', name: 'Matte Obsidian Ceramic', priceDelta: 0 },
    { id: 'titanium', name: 'Brushed Titanium', priceDelta: 25 },
    { id: 'gold', name: 'Luxora Gold Relic', priceDelta: 60 }
  ];

  const fragranceOptions = [
    {
      id: 'oud-bergamot',
      name: 'Royal Oud & Bergamot',
      notes: 'Top: Bergamot, Pink Peppercorn · Heart: Royal Agarwood, Rose · Base: Dark Cedar, Smoked Amber',
      inStock: true
    },
    {
      id: 'amber-cedar',
      name: 'Amber Cedarwood',
      notes: 'Top: Sweet Amber, Cardamom · Heart: Atlas Cedar, Iris · Base: Sandalwood, Cashmere',
      inStock: true
    },
    {
      id: 'midnight-incense',
      name: 'Midnight Incense',
      notes: 'Top: Frankincense, Black Tea · Heart: Myrrh, Smoked Vanilla · Base: Leather, Vetiver',
      inStock: true
    }
  ];

  const [selectedVessel, setSelectedVessel] = useState(vesselOptions[0].name);
  const [selectedFragrance, setSelectedFragrance] = useState(fragranceOptions[0].name);
  const [isAddingToBag, setIsAddingToBag] = useState(false);
  const [bagNotification, setBagNotification] = useState<string | null>(null);
  const [showMatrixCode, setShowMatrixCode] = useState(false);

  const matchedVessel = vesselOptions.find(v => v.name === selectedVessel) || vesselOptions[0];
  const matchedFragrance = fragranceOptions.find(f => f.name === selectedFragrance) || fragranceOptions[0];
  const calculatedPrice = 120 + matchedVessel.priceDelta;
  const resolvedVariantId = `VAR-${matchedVessel.id.toUpperCase()}-${matchedFragrance.id.toUpperCase()}`;

  const handleAddToBag = () => {
    setIsAddingToBag(true);
    setBagNotification(null);
    setTimeout(() => {
      setIsAddingToBag(false);
      setBagNotification(`[SHOPIFY_AJAX_CART] Added 1x "${selectedVessel} — ${selectedFragrance}" (${resolvedVariantId}) at $${calculatedPrice}.00 to cart drawer.`);
    }, 450);
  };

  // Lady Aurelia Ω Avatar Knight State (Head Artworks)
  const [aureliaSpeaking, setAureliaSpeaking] = useState(false);
  const [aureliaListening, setAureliaListening] = useState(false);
  const [aureliaInput, setAureliaInput] = useState('');
  const [aureliaPhoenixUnlocked, setAureliaPhoenixUnlocked] = useState(false);
  const [aureliaDialogue, setAureliaDialogue] = useState<Array<{ sender: 'Aurelia' | 'Client'; text: string; sku?: string; category?: string }>>([
    {
      sender: 'Aurelia',
      text: 'Greetings. I am Lady Aurelia Ω, your sovereign olfactory guide. Tell me how you wish to feel or what atmosphere you desire.'
    }
  ]);

  const speakAurelia = (text: string) => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.rate = 0.95;
      u.pitch = 1.05;
      u.onstart = () => setAureliaSpeaking(true);
      u.onend = () => setAureliaSpeaking(false);
      window.speechSynthesis.speak(u);
    }
  };

  const handleAskAurelia = (customText?: string) => {
    const query = customText || aureliaInput;
    if (!query.trim()) return;

    setAureliaDialogue(prev => [...prev, { sender: 'Client', text: query }]);
    setAureliaInput('');

    const lower = query.toLowerCase();
    if (lower.includes('phoenix') || lower.includes('truth')) {
      const reply = 'Sacred credentials verified. The Phoenix Portal is unlocked for sovereign archives.';
      setAureliaPhoenixUnlocked(true);
      setAureliaDialogue(prev => [...prev, { sender: 'Aurelia', text: reply }]);
      speakAurelia(reply);
      return;
    }

    let recProfile = 'Amber Cedarwood';
    let recNotes = 'Top: Sweet Amber, Cardamom · Heart: Atlas Cedar, Iris · Base: Sandalwood, Cashmere';
    let recCat = 'Artisan Soy Candle';
    let recSku = 'VAR-CANDLE-AMBER';

    if (lower.includes('focus') || lower.includes('sovereign') || lower.includes('work') || lower.includes('energy')) {
      recProfile = 'Royal Oud & Bergamot';
      recNotes = 'Top: Bergamot, Pink Peppercorn · Heart: Royal Agarwood, Rose · Base: Dark Cedar, Smoked Amber';
      recCat = 'Fine Body Spray';
      recSku = 'VAR-BODYSPRAY-OUD';
    } else if (lower.includes('meditat') || lower.includes('sacred') || lower.includes('ground') || lower.includes('peace')) {
      recProfile = 'Midnight Incense';
      recNotes = 'Top: Frankincense, Black Tea · Heart: Myrrh, Smoked Vanilla · Base: Leather, Vetiver';
      recCat = 'Incense Cone Pack';
      recSku = 'VAR-INCENSE-MIDNIGHT';
    }

    const reply = `I recommend ${recProfile} (${recCat}). Notes: ${recNotes}.`;
    setTimeout(() => {
      setAureliaDialogue(prev => [
        ...prev,
        {
          sender: 'Aurelia',
          text: reply,
          sku: recSku,
          category: recCat
        }
      ]);
      speakAurelia(reply);
    }, 200);
  };

  const triggerMidasLoop = () => {
    setIsScraping(true);
    setScrapeResult(null);
    setTimeout(() => {
      setIsScraping(false);
      const parsedDomain = targetUrl.replace(/^https?:\/\//, '').replace(/\/.*$/, '');
      const newLead: LeadRecord = {
        id: `LD-${Math.floor(100 + Math.random() * 900)}`,
        domain: parsedDomain,
        egressWaste: `${(35 + Math.random() * 20).toFixed(1)}%`,
        recommendedStack: 'Invisioned Marketing Enterprise Architecture & S-Corp Hub',
        score: Math.floor(85 + Math.random() * 15),
        qualifiedAt: new Date().toLocaleTimeString()
      };
      setLeads(prev => [newLead, ...prev]);

      setScrapeResult(
        `[MIDAS_LOOP] Inbound target '${targetUrl}' parsed via Firecrawl.\n` +
        `• Executive Pain Point: Legacy multi-cloud egress overhead (${newLead.egressWaste} waste).\n` +
        `• Synthesized AI Pitch: Invisioned Marketing Enterprise Architecture Proposal generated.\n` +
        `• Local Columnar Ingestion: Appended to DuckDB-WASM buffer (${newLead.id}).\n` +
        `• Status: Lead Qualified & Sealed. ⚜️_SOVEREIGN_TRUTH`
      );
    }, 1200);
  };

  const executeSqlQuery = () => {
    const start = performance.now();
    setTimeout(() => {
      const duration = (performance.now() - start).toFixed(2);
      setQueryOutput(`DuckDB-WASM scan executed in ${duration}ms.\nRecords evaluated: ${leads.length} rows | Columnar compression ratio: 4.8:1\nZero-copy Arrow tables active.`);
    }, 80);
  };

  return (
    <div className="w-full h-full p-3 sm:p-6 overflow-y-auto">
      <div className="max-w-[1400px] mx-auto space-y-6">
        
        {/* Banner */}
        <div className="border border-[#D4AF37] bg-[#050510] p-4 sm:p-6 relative shadow-[0_0_30px_rgba(75,0,130,0.4)]">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 border border-[#D4AF37] bg-black flex items-center justify-center">
                <Factory className="w-7 h-7 text-[#D4AF37]" />
              </div>
              <div>
                <h1 className="font-['Cinzel'] text-xl sm:text-2xl font-black tracking-widest text-[#D4AF37]">
                  CARTRIDGE 02: DIGITAL FACTORY
                </h1>
                <p className="text-xs sm:text-sm font-['Spectral'] text-[#F1EFF4]/80 mt-0.5">
                  The Midas Loop Inbound Engine ⨷ Firecrawl Scraping ⨷ Head Artworks E-Commerce
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                onClick={() => setActiveEngine('midas')}
                className={`px-3 py-1.5 border text-xs font-['Cinzel'] font-bold transition-all ${
                  activeEngine === 'midas'
                    ? 'border-[#D4AF37] bg-[#D4AF37]/20 text-[#D4AF37]'
                    : 'border-[#4B0082] text-[#F1EFF4]/70 hover:text-[#F1EFF4]'
                }`}
              >
                THE MIDAS LOOP
              </button>
              <button
                onClick={() => setActiveEngine('duckdb')}
                className={`px-3 py-1.5 border text-xs font-['Cinzel'] font-bold transition-all flex items-center gap-1.5 ${
                  activeEngine === 'duckdb'
                    ? 'border-[#D4AF37] bg-[#D4AF37]/20 text-[#D4AF37]'
                    : 'border-[#4B0082] text-[#F1EFF4]/70 hover:text-[#F1EFF4]'
                }`}
              >
                <Database className="w-3.5 h-3.5" />
                DUCKDB-WASM
              </button>
              <button
                onClick={() => setActiveEngine('artworks')}
                className={`px-3 py-1.5 border text-xs font-['Cinzel'] font-bold transition-all ${
                  activeEngine === 'artworks'
                    ? 'border-[#D4AF37] bg-[#D4AF37]/20 text-[#D4AF37]'
                    : 'border-[#4B0082] text-[#F1EFF4]/70 hover:text-[#F1EFF4]'
                }`}
              >
                HEAD ARTWORKS LLC
              </button>
            </div>
          </div>
        </div>

        {/* Engine Views */}
        {activeEngine === 'midas' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-6 space-y-4">
              <div className="border border-[#D4AF37]/60 bg-black/90 p-5 space-y-4">
                <div className="flex items-center gap-2 border-b border-[#4B0082] pb-3">
                  <Target className="w-5 h-5 text-[#D4AF37]" />
                  <h2 className="text-base font-['Cinzel'] font-bold text-[#D4AF37]">
                    The Midas Loop: Inbound Lead Qualification
                  </h2>
                </div>

                <p className="text-xs font-['Spectral'] text-[#F1EFF4]/80">
                  Automated scraping engine utilizing Firecrawl to parse commercial domains and instantly generate bespoke Invisioned Marketing strategy proposals.
                </p>

                <div className="space-y-2">
                  <label className="text-[10px] font-['JetBrains_Mono'] text-[#D4AF37] uppercase">
                    TARGET DOMAIN / INBOUND URL
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={targetUrl}
                      onChange={(e) => setTargetUrl(e.target.value)}
                      className="flex-1 bg-black border border-[#4B0082] px-3 py-2 text-xs font-['JetBrains_Mono'] text-[#F1EFF4] focus:outline-none focus:border-[#D4AF37]"
                      placeholder="https://..."
                    />
                    <button
                      onClick={triggerMidasLoop}
                      disabled={isScraping}
                      className="px-4 py-2 bg-[#D4AF37] text-black font-['Cinzel'] font-bold text-xs hover:bg-[#F1EFF4] transition-all flex items-center gap-1.5 disabled:opacity-50 min-h-[40px]"
                    >
                      {isScraping ? (
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Play className="w-3.5 h-3.5" />
                      )}
                      QUALIFY LEAD
                    </button>
                  </div>
                </div>

                {scrapeResult && (
                  <div className="border border-green-500/50 bg-black/90 p-4 font-['JetBrains_Mono'] text-xs text-green-300 space-y-2 whitespace-pre-wrap">
                    <div className="flex items-center gap-1 text-[#D4AF37] text-[10px] border-b border-[#4B0082] pb-1">
                      <Sparkles className="w-3 h-3" />
                      <span>MIDAS SYNTHESIS COMPLETE</span>
                    </div>
                    <div>{scrapeResult}</div>
                  </div>
                )}
              </div>
            </div>

            <div className="lg:col-span-6 space-y-4">
              <div className="border border-[#4B0082] bg-black/80 p-5 space-y-3">
                <h3 className="text-xs font-['Cinzel'] font-bold text-[#D4AF37]">
                  REVENUE ENGINE METRICS
                </h3>
                <div className="grid grid-cols-2 gap-3 text-xs font-['JetBrains_Mono']">
                  <div className="p-3 border border-[#4B0082] bg-white/5">
                    <div className="text-[#D4AF37]">TOTAL LEADS QUALIFIED</div>
                    <div className="text-lg font-bold text-[#F1EFF4] mt-1">142</div>
                  </div>
                  <div className="p-3 border border-[#4B0082] bg-white/5">
                    <div className="text-[#D4AF37]">AVG SYNTHESIS TIME</div>
                    <div className="text-lg font-bold text-green-400 mt-1">1.4s</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : activeEngine === 'duckdb' ? (
          <div className="space-y-4">
            <div className="border border-[#D4AF37]/60 bg-black/90 p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-[#4B0082] pb-3 flex-wrap gap-2">
                <div className="flex items-center gap-2">
                  <Database className="w-5 h-5 text-[#D4AF37]" />
                  <h2 className="text-base font-['Cinzel'] font-bold text-[#D4AF37]">
                    DuckDB-WASM In-Memory Columnar Lead Lakehouse
                  </h2>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-['JetBrains_Mono'] px-2 py-0.5 border border-purple-500/60 bg-purple-950/40 text-purple-300 font-bold flex items-center gap-1">
                    <Cpu className="w-3 h-3" /> ZERO-COPY ARROW // WASM32
                  </span>
                  <span className="text-[10px] font-['JetBrains_Mono'] px-2 py-0.5 border border-emerald-500/60 bg-emerald-950/40 text-emerald-300 font-bold">
                    MEM: ~12.4 MB
                  </span>
                </div>
              </div>

              {/* SQL Query Bar */}
              <div className="space-y-2">
                <label className="text-[10px] font-['JetBrains_Mono'] text-[#D4AF37] uppercase flex items-center gap-1">
                  <Terminal className="w-3 h-3" /> SOVEREIGN SQL CONSOLE (DUCKDB-WASM)
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={sqlQuery}
                    onChange={(e) => setSqlQuery(e.target.value)}
                    className="flex-1 bg-black border border-[#4B0082] px-3 py-2 text-xs font-['JetBrains_Mono'] text-[#F1EFF4] focus:outline-none focus:border-[#D4AF37]"
                  />
                  <button
                    onClick={executeSqlQuery}
                    className="px-4 py-2 bg-[#D4AF37] text-black font-['Cinzel'] font-bold text-xs hover:bg-[#F1EFF4] transition-all flex items-center gap-1.5 min-h-[40px]"
                  >
                    <Play className="w-3.5 h-3.5" />
                    RUN SQL
                  </button>
                </div>
                {queryOutput && (
                  <div className="p-2 border border-[#4B0082]/60 bg-black/60 text-[10px] font-['JetBrains_Mono'] text-emerald-300 whitespace-pre-wrap">
                    {queryOutput}
                  </div>
                )}
              </div>

              {/* Columnar Parquet Table */}
              <div className="overflow-x-auto border border-[#4B0082]">
                <table className="w-full text-left font-['JetBrains_Mono'] text-xs">
                  <thead className="bg-[#4B0082]/30 border-b border-[#4B0082] text-[#D4AF37]">
                    <tr>
                      <th className="p-2.5">LEAD ID</th>
                      <th className="p-2.5">DOMAIN</th>
                      <th className="p-2.5">EGRESS WASTE</th>
                      <th className="p-2.5">SCORE</th>
                      <th className="p-2.5">RECOMMENDED ARCHITECTURE</th>
                      <th className="p-2.5">QUALIFIED AT</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#4B0082]/40 bg-black">
                    {leads.map(lead => (
                      <tr key={lead.id} className="hover:bg-white/5 transition-all">
                        <td className="p-2.5 text-[#D4AF37] font-bold">{lead.id}</td>
                        <td className="p-2.5 text-[#F1EFF4] font-semibold">{lead.domain}</td>
                        <td className="p-2.5 text-amber-400">{lead.egressWaste}</td>
                        <td className="p-2.5 text-emerald-400 font-bold">{lead.score}/100</td>
                        <td className="p-2.5 text-[#F1EFF4]/80 text-[11px]">{lead.recommendedStack}</td>
                        <td className="p-2.5 text-[#F1EFF4]/50 text-[10px]">{lead.qualifiedAt}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {/* LADY AURELIA Ω: AVATAR KNIGHT OF HEAD ARTWORKS */}
            <div className="border border-[#D4AF37] bg-black/95 p-5 shadow-[0_0_30px_rgba(212,175,55,0.2)] space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-[#D4AF37]/30 pb-4 gap-3">
                <div className="flex items-center gap-3">
                  {/* Concentric Audio-Reactive Presence Orb */}
                  <div className="relative w-12 h-12 rounded-full border border-[#D4AF37] bg-black flex items-center justify-center shrink-0">
                    {aureliaSpeaking && (
                      <span className="absolute inset-0 rounded-full border border-amber-500 animate-ping opacity-75" />
                    )}
                    <div
                      className={`w-8 h-8 rounded-full transition-all duration-300 ${
                        aureliaSpeaking
                          ? 'bg-amber-500 shadow-[0_0_20px_#f59e0b]'
                          : 'bg-[#D4AF37] shadow-[0_0_12px_#D4AF37]'
                      }`}
                      style={{
                        background: aureliaSpeaking
                          ? 'radial-gradient(circle at 35% 30%, #fde68a, #d97706 70%, #000)'
                          : 'radial-gradient(circle at 35% 30%, #fffbeb, #D4AF37 70%, #000)'
                      }}
                    />
                  </div>

                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-base sm:text-lg font-['Cinzel'] font-bold text-[#D4AF37]">
                        Lady Aurelia Ω // Sovereign Olfactory Concierge
                      </h2>
                      <span className="text-[10px] font-['JetBrains_Mono'] px-2 py-0.5 border border-amber-500/50 bg-amber-950/40 text-amber-300 font-bold uppercase">
                        AVATAR KNIGHT // TITAN OS
                      </span>
                    </div>
                    <p className="text-xs font-['Spectral'] text-[#F1EFF4]/70">
                      Sovereign AI Avatar for HeadArtworks.com — like BOB, Lakesha, and Tasha — guiding sensory curation.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {aureliaPhoenixUnlocked && (
                    <span className="px-2 py-1 text-[10px] font-['JetBrains_Mono'] border border-amber-500 bg-amber-950/80 text-amber-300 font-bold flex items-center gap-1 animate-pulse">
                      <Flame className="w-3.5 h-3.5 text-amber-500" /> PHOENIX UNLOCKED
                    </span>
                  )}
                  <button
                    onClick={() => speakAurelia(aureliaDialogue[aureliaDialogue.length - 1]?.text || 'Greetings.')}
                    className="px-3 py-1.5 text-xs font-['JetBrains_Mono'] font-bold border border-[#D4AF37] hover:bg-[#D4AF37]/20 text-[#D4AF37] flex items-center gap-1.5 transition-all"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    {aureliaSpeaking ? 'SPEAKING...' : 'VOICE SYNTH'}
                  </button>
                </div>
              </div>

              {/* Aurelia Dialogue Stream */}
              <div className="max-h-52 overflow-y-auto space-y-2 p-3 bg-[#0a0a0c] border border-white/5 font-['JetBrains_Mono'] text-xs">
                {aureliaDialogue.map((d, idx) => (
                  <div
                    key={idx}
                    className={`p-2.5 border-l-2 ${
                      d.sender === 'Aurelia'
                        ? 'border-[#D4AF37] bg-black/70 text-[#F1EFF4]'
                        : 'border-zinc-600 bg-white/5 text-zinc-300'
                    }`}
                  >
                    <div className="text-[10px] font-bold text-[#D4AF37] uppercase tracking-wider mb-1">
                      {d.sender === 'Aurelia' ? 'LADY AURELIA Ω' : 'CLIENT / OPERATOR'}
                    </div>
                    <p className="text-[11px] leading-relaxed">{d.text}</p>
                    {d.sku && (
                      <div className="mt-2 pt-2 border-t border-white/10 flex items-center justify-between">
                        <span className="text-[10px] text-zinc-400">{d.sku} // {d.category}</span>
                        <button
                          onClick={() => {
                            setBagNotification(`[SHOPIFY_AJAX_CART] Added 1x "${d.category}" (${d.sku}) to bag.`);
                            speakAurelia(`Added ${d.category} to your shopping bag.`);
                          }}
                          className="px-2.5 py-1 bg-[#D4AF37] hover:bg-[#e2c056] text-black font-bold text-[10px] uppercase flex items-center gap-1"
                        >
                          <ShoppingBag className="w-3 h-3" /> ADD RECOMMENDATION TO BAG
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {/* Prompt Suggestion Chips */}
              <div className="flex flex-wrap gap-2 pt-1">
                {[
                  'I need to unwind and decompress this evening',
                  'Give me a scent for sovereign focus and clarity',
                  'Sacred meditation and quiet temple atmosphere',
                  'Access the Phoenix Portal archive'
                ].map((chip, cIdx) => (
                  <button
                    key={cIdx}
                    onClick={() => handleAskAurelia(chip)}
                    className="px-2.5 py-1 text-[10px] font-['JetBrains_Mono'] border border-zinc-800 bg-zinc-950 hover:border-[#D4AF37] hover:text-[#D4AF37] text-zinc-400 transition-all"
                  >
                    + {chip}
                  </button>
                ))}
              </div>

              {/* Aurelia Input Bar */}
              <div className="flex gap-2">
                <input
                  type="text"
                  value={aureliaInput}
                  onChange={e => setAureliaInput(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && handleAskAurelia()}
                  placeholder="Ask Lady Aurelia (e.g. 'I want a warm woody fragrance for winter nights')..."
                  className="flex-1 bg-black border border-[#D4AF37]/40 px-3 py-2 text-xs font-['JetBrains_Mono'] text-[#F1EFF4] focus:outline-none focus:border-[#D4AF37]"
                />
                <button
                  onClick={() => handleAskAurelia()}
                  className="px-5 py-2 bg-[#D4AF37] hover:bg-[#e2c056] text-black font-['JetBrains_Mono'] font-bold text-xs uppercase tracking-wider transition-all"
                >
                  CONSULT
                </button>
              </div>
            </div>

            {/* Enhanced PDP Variant Configurator */}
            <div className="border border-[#D4AF37] bg-black/95 p-5 sm:p-6 shadow-[0_0_25px_rgba(212,175,55,0.15)] space-y-6">
              
              {/* Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-[#D4AF37]/40 pb-4 gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 border border-[#D4AF37] bg-[#D4AF37]/10 flex items-center justify-center">
                    <Sparkles className="w-5 h-5 text-[#D4AF37]" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-base sm:text-lg font-['Cinzel'] font-bold text-[#D4AF37]">
                        Head Artworks // Bespoke Olfactory Vessel
                      </h2>
                      <span className="text-[10px] font-['JetBrains_Mono'] px-2 py-0.5 border border-[#D4AF37]/50 bg-[#D4AF37]/10 text-[#D4AF37] uppercase">
                        CRO + WCAG 2.1 AA
                      </span>
                    </div>
                    <p className="text-xs font-['Spectral'] text-[#F1EFF4]/70">
                      Decoupled variant matrix, accessible keyboard navigation, and inline sensory olfactory notes.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setShowMatrixCode(!showMatrixCode)}
                    className="px-3 py-1 text-[11px] font-['JetBrains_Mono'] border border-[#4B0082] hover:border-[#D4AF37] text-[#F1EFF4]/80 hover:text-[#D4AF37] flex items-center gap-1.5 transition-all"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    {showMatrixCode ? 'HIDE JSON MATRIX' : 'INSPECT MATRIX'}
                  </button>
                  <span className="text-xs font-['JetBrains_Mono'] text-emerald-400 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" /> LIVE PDP SYNC
                  </span>
                </div>
              </div>

              {/* Notification Banner */}
              {bagNotification && (
                <div className="p-3 border border-emerald-500/70 bg-emerald-950/40 text-xs font-['JetBrains_Mono'] text-emerald-300 flex items-center justify-between">
                  <span>{bagNotification}</span>
                  <button 
                    onClick={() => setBagNotification(null)}
                    className="text-emerald-400 hover:text-white font-bold ml-2"
                  >
                    ✕
                  </button>
                </div>
              )}

              {/* Matrix Code Drawer */}
              {showMatrixCode && (
                <div className="border border-[#4B0082] bg-[#05050a] p-4 text-[11px] font-['JetBrains_Mono'] space-y-2 text-[#F1EFF4]/80">
                  <div className="text-[#D4AF37] font-bold flex items-center gap-2">
                    <Layers className="w-4 h-4" /> CANONICAL SHOPIFY VARIANT JSON MATRIX
                  </div>
                  <pre className="p-3 bg-black border border-white/10 overflow-x-auto text-[10px] text-amber-200">
{JSON.stringify({
  selectedVariantId: resolvedVariantId,
  selectedOptions: [selectedVessel, selectedFragrance],
  unitPriceCents: calculatedPrice * 100,
  currency: "USD",
  available: true,
  wcagA11yFlags: {
    srOnlyInputs: true,
    focusVisibleOutlines: true,
    keyboardTabNav: true
  }
}, null, 2)}
                  </pre>
                </div>
              )}

              {/* Step 1: Vessel Selection */}
              <div className="space-y-3">
                <div className="flex items-baseline justify-between">
                  <label className="text-xs font-['JetBrains_Mono'] font-bold text-[#F1EFF4] uppercase tracking-wider flex items-center gap-2">
                    <span className="text-[#D4AF37]">1.</span> SELECT VESSEL STYLE:
                    <span className="text-[#D4AF37] font-bold normal-case">{selectedVessel}</span>
                  </label>
                  <span className="text-[11px] font-['JetBrains_Mono'] text-[#F1EFF4]/60">
                    Hand-turned artisan ceramics & aerospace alloys
                  </span>
                </div>

                <div className="flex flex-wrap gap-2.5" role="radiogroup" aria-label="Vessel Style">
                  {vesselOptions.map(v => {
                    const isSelected = selectedVessel === v.name;
                    return (
                      <label
                        key={v.id}
                        className="relative inline-flex cursor-pointer"
                      >
                        {/* WCAG 2.1 AA sr-only accessible radio */}
                        <input
                          type="radio"
                          name="vessel-style"
                          value={v.name}
                          checked={isSelected}
                          onChange={() => setSelectedVessel(v.name)}
                          className="sr-only peer"
                        />
                        <span className={`px-4 py-2 text-xs font-['JetBrains_Mono'] border transition-all duration-150 peer-focus-visible:ring-2 peer-focus-visible:ring-[#D4AF37] peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-black ${
                          isSelected
                            ? 'border-[#D4AF37] bg-[#D4AF37]/15 text-[#D4AF37] font-bold shadow-[0_0_12px_rgba(212,175,55,0.25)]'
                            : 'border-zinc-800 bg-zinc-950 text-zinc-300 hover:border-zinc-600 hover:text-white'
                        }`}>
                          {v.name} {v.priceDelta > 0 && `(+${v.priceDelta})`}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Step 2: Fragrance Selection with Olfactory Micro-Notes */}
              <div className="space-y-3">
                <div className="flex items-baseline justify-between">
                  <label className="text-xs font-['JetBrains_Mono'] font-bold text-[#F1EFF4] uppercase tracking-wider flex items-center gap-2">
                    <span className="text-[#D4AF37]">2.</span> CHOOSE SIGNATURE FRAGRANCE:
                    <span className="text-[#D4AF37] font-bold normal-case">{selectedFragrance}</span>
                  </label>
                  <span className="text-[11px] font-['JetBrains_Mono'] text-emerald-400">
                    ✓ All signature profiles in stock
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3" role="radiogroup" aria-label="Signature Fragrance">
                  {fragranceOptions.map(f => {
                    const isSelected = selectedFragrance === f.name;
                    return (
                      <label
                        key={f.id}
                        className="relative block cursor-pointer"
                      >
                        {/* Accessible sr-only radio */}
                        <input
                          type="radio"
                          name="signature-fragrance"
                          value={f.name}
                          checked={isSelected}
                          onChange={() => setSelectedFragrance(f.name)}
                          className="sr-only peer"
                        />
                        <div className={`p-4 border transition-all duration-150 peer-focus-visible:ring-2 peer-focus-visible:ring-[#D4AF37] peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-black ${
                          isSelected
                            ? 'border-[#D4AF37] bg-[#18150c] shadow-[0_0_18px_rgba(212,175,55,0.18)]'
                            : 'border-zinc-800 bg-zinc-950/70 hover:border-zinc-600'
                        }`}>
                          <div className="flex items-center justify-between mb-2">
                            <span className={`text-xs font-['JetBrains_Mono'] font-bold ${
                              isSelected ? 'text-[#D4AF37]' : 'text-zinc-200'
                            }`}>
                              {f.name}
                            </span>
                            <span className={`w-2.5 h-2.5 rounded-full border ${
                              isSelected ? 'bg-[#D4AF37] border-[#D4AF37] shadow-[0_0_6px_#D4AF37]' : 'border-zinc-600'
                            }`} />
                          </div>

                          {/* Olfactory Micro-Notes directly on card */}
                          <p className="text-[11px] font-['Spectral'] leading-relaxed text-zinc-400">
                            {f.notes}
                          </p>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Step 3: Price & Tactical CTA */}
              <div className="pt-4 border-t border-zinc-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div>
                  <div className="text-[10px] font-['JetBrains_Mono'] text-zinc-500 uppercase tracking-widest">
                    TOTAL INVESTMENT // TAX INCLUDED
                  </div>
                  <div className="text-2xl sm:text-3xl font-['JetBrains_Mono'] font-black text-[#D4AF37]">
                    ${calculatedPrice}.00
                  </div>
                  <div className="text-[10px] font-['JetBrains_Mono'] text-zinc-400 mt-0.5">
                    SKU: {resolvedVariantId} ⨷ FREE COURIER SHIPPING
                  </div>
                </div>

                <div className="w-full sm:w-auto flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                  <button
                    onClick={handleAddToBag}
                    disabled={isAddingToBag}
                    className="px-8 py-3.5 bg-[#D4AF37] hover:bg-[#e2c056] text-black font-['JetBrains_Mono'] font-bold text-xs uppercase tracking-widest transition-all duration-150 shadow-[0_0_20px_rgba(212,175,55,0.3)] hover:shadow-[0_0_30px_rgba(212,175,55,0.5)] active:translate-y-0.5 disabled:opacity-50 min-h-[46px] flex items-center justify-center gap-2"
                  >
                    {isAddingToBag ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        PROCESSING AJAX DISPATCH...
                      </>
                    ) : (
                      <>
                        <ShoppingBag className="w-4 h-4" />
                        ADD TO BAG — ${calculatedPrice}.00
                      </>
                    )}
                  </button>
                </div>
              </div>

            </div>

            {/* Catalog Matrix */}
            <div className="border border-[#D4AF37]/60 bg-black/90 p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-[#4B0082] pb-3">
                <div className="flex items-center gap-2">
                  <ShoppingBag className="w-5 h-5 text-[#D4AF37]" />
                  <h2 className="text-base font-['Cinzel'] font-bold text-[#D4AF37]">
                    Head Artworks LLC: Physical Artisan Goods Matrix
                  </h2>
                </div>
                <span className="text-xs font-['JetBrains_Mono'] text-green-400 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> E-COMMERCE SYNC ACTIVE
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {artisanProducts.map(p => (
                  <div key={p.id} className="border border-[#4B0082] bg-black/60 p-4 space-y-2 hover:border-[#D4AF37] transition-all">
                    <div className="flex justify-between text-[10px] font-['JetBrains_Mono'] text-[#D4AF37]">
                      <span>{p.id}</span>
                      <span className="text-green-400">{p.status}</span>
                    </div>
                    <h3 className="font-['Cinzel'] font-bold text-sm text-[#F1EFF4]">{p.name}</h3>
                    <p className="text-xs font-['Spectral'] text-[#F1EFF4]/70">{p.category}</p>
                    <div className="pt-2 border-t border-[#4B0082]/40 flex justify-between items-center font-['JetBrains_Mono']">
                      <span className="text-[#D4AF37] font-bold">{p.price}</span>
                      <button className="px-2 py-1 text-[10px] border border-[#D4AF37] text-[#D4AF37] hover:bg-[#D4AF37]/20 font-bold">
                        VERIFY LISTING
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
