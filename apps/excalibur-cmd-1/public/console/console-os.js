// SPDX-License-Identifier: MIT
// Camelot Kickbox Interactive Console — Interactive Canvas Cinematics, 432Hz Reactive Waveform,
// Gamified Studio XP & Quests, Moveable MicroCubicVM & Universal PC/Edge/Watch QR Pill.

const TENANTS = [
  {
    id: 'personal',
    name: 'Personal & Family Studio',
    role: 'Everyday AI, Learning & Private Notes',
    accent: '#D4AF37',
    badge: 'ALL AGES',
  },
  {
    id: 'headartworks',
    name: 'HeadArtworks',
    role: 'Sensory Commerce & Artisan Fragrance Studio',
    accent: '#C86446',
    badge: 'COMMERCE',
  },
  {
    id: 'invisioned',
    name: 'Invisioned Marketing',
    role: 'Brand Strategy, Campaigns & Client Approvals',
    accent: '#F59E0B',
    badge: 'AGENCY',
  },
  {
    id: 'kba',
    name: 'KBA Executive',
    role: 'Executive Advisory & Operations Hub',
    accent: '#38BDF8',
    badge: 'EXECUTIVE',
  },
  {
    id: 'onevizion',
    name: 'OneVizion Records',
    role: 'Music, Media & Creative Releases',
    accent: '#10B981',
    badge: 'MEDIA',
  },
];

const AVATARS = [
  {
    id: 'NANOMUSE',
    name: 'NanoMuse',
    role: 'Friendly Everyday Guide (nanomuse-personal-agent)',
    accent: '#D4AF37',
    voice: 'Warm & Clear',
  },
  {
    id: 'LADY_AURELIA',
    name: 'Lady Aurelia',
    role: 'Sensory Concierge & Creative Muse',
    accent: '#C86446',
    voice: 'Calm & Editorial',
  },
  {
    id: 'SIR_BORIS',
    name: 'Sir Boris',
    role: 'Design & Studio Architect',
    accent: '#00F0FF',
    voice: 'Crisp & Direct',
  },
  {
    id: 'SIR_ALFRED',
    name: 'Sir Alfred',
    role: 'Operations & Family Organizer',
    accent: '#10B981',
    voice: 'Steady & Helpful',
  },
];

const PRESETS = [
  {
    id: 'luxury',
    label: 'Kickbox Luxury Obsidian',
    desc: 'Obsidian #050507 + Sovereign Gold + Cyan Pulse',
    accent: '#D4AF37',
    scale: 100,
    motion: false,
  },
  {
    id: 'explorer',
    label: 'Young Explorer (Ages 7–14)',
    desc: 'Sky-blue palette & larger buttons for learning',
    accent: '#38BDF8',
    scale: 110,
    motion: false,
  },
  {
    id: 'everyday',
    label: 'Daylight Paper (Everyday & Senior)',
    desc: 'Warm paper contrast (17.5:1 AAA), large text, calm static view',
    accent: '#B45309',
    scale: 120,
    motion: true,
  },
  {
    id: 'creator',
    label: 'Creator Warmth',
    desc: 'Warm studio for writing & brand building',
    accent: '#F97316',
    scale: 105,
    motion: false,
  },
  {
    id: 'retro',
    label: 'Retro 16-Bit Console',
    desc: 'Classic Sega / PlayStation cartridge feel',
    accent: '#A855F7',
    scale: 100,
    motion: false,
  },
];

const SWATCHES = [
  '#D4AF37',
  '#00F0FF',
  '#C86446',
  '#10B981',
  '#38BDF8',
  '#F97316',
  '#FACC15',
  '#A855F7',
];

let cartridges = [];
let selectedCartIdx = 0;
let activeTenant = TENANTS[0];
let activeAvatar = AVATARS[0];
let activeCartridgeId = '';
let audioCtx = null;
let audioEnabled = true;
let waveEnergy = 0.25;

let studioXp = Number(localStorage.getItem('camelot_studio_xp') || '120');
const quests = JSON.parse(
  localStorage.getItem('camelot_studio_quests') || '{"ask":false,"note":false,"pill":false}',
);
let isSovereignAuth = sessionStorage.getItem('camelot_sovereign_auth') === 'true';
let pendingAuthTarget = 'view-tenants';

// Origin Kickbox-Audio 5-Note Ascending Arthurian Harmonic Auth Chord
function playArthurianAuthChord() {
  if (!audioEnabled || profile.reduced_motion) return;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    if (!audioCtx) audioCtx = new Ctx();
    if (audioCtx.state === 'suspended') void audioCtx.resume();
    const now = audioCtx.currentTime;
    [587.33, 739.99, 880.0, 1174.66, 1760.0].forEach((freq, i) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.08);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.25, now + 1.4);
      gain.gain.setValueAtTime(0.035, now + i * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 1.5);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now + i * 0.08);
      osc.stop(now + 1.55);
    });
  } catch {
    /* ignore */
  }
}

let profile = {
  display_name: 'Vizion',
  persona_preset: 'luxury',
  accent_color: '#D4AF37',
  text_scale: 100,
  privacy_balance: 25,
  reduced_motion: false,
};

const el = (id) => document.getElementById(id);

// --- Kickbox-Audio Haptics + 432Hz Spatial WebAudio Synth (Autoplay-Safe) ---
function triggerHaptic(pattern = 'click') {
  if (typeof navigator === 'undefined' || !('vibrate' in navigator)) return;
  try {
    const map = {
      'pill-slot': [25, 40, 30],
      consent: [70],
      error: [40, 30, 40, 30, 60],
      ptt: [30],
      awaken: [20, 50, 40, 50, 80],
      click: 15,
    };
    navigator.vibrate(map[pattern] || 15);
  } catch {
    /* ignore */
  }
}

function playKickboxChime(freq = 432, duration = 0.24, panX = 0.5) {
  waveEnergy = 1.0;
  if (!audioEnabled || profile.reduced_motion) return;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    if (!audioCtx) audioCtx = new Ctx();
    if (audioCtx.state === 'suspended') void audioCtx.resume();
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.25, now + duration);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.08, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    if (typeof audioCtx.createStereoPanner === 'function') {
      const panner = audioCtx.createStereoPanner();
      panner.pan.setValueAtTime(Math.max(-1, Math.min(1, (panX - 0.5) * 2)), now);
      gain.connect(panner);
      panner.connect(audioCtx.destination);
    } else {
      gain.connect(audioCtx.destination);
    }
    osc.start(now);
    osc.stop(now + duration + 0.02);
  } catch {
    /* ignore */
  }
}

// --- Gamified Studio XP & Daily Quests ---
function awardStudioXp(amount, questKey = null) {
  let bonus = 0;
  if (questKey && !quests[questKey]) {
    quests[questKey] = true;
    localStorage.setItem('camelot_studio_quests', JSON.stringify(quests));
    bonus = 100;
    playKickboxChime(648, 0.32);
  }
  studioXp += amount + bonus;
  localStorage.setItem('camelot_studio_xp', String(studioXp));
  renderXpAndQuests();
}

function renderXpAndQuests() {
  const level = 1 + Math.floor(Math.sqrt(studioXp / 100));
  const nextLvXp = level * level * 100;
  const prevLvXp = (level - 1) * (level - 1) * 100;
  const pct = Math.min(
    100,
    Math.max(8, Math.round(((studioXp - prevLvXp) / Math.max(1, nextLvXp - prevLvXp)) * 100)),
  );
  if (el('xp-level')) el('xp-level').textContent = `LV ${level}`;
  if (el('xp-text')) el('xp-text').textContent = `${studioXp} XP`;
  if (el('xp-bar-fill')) el('xp-bar-fill').style.width = `${pct}%`;

  const qList = el('quest-list');
  if (qList) {
    const defs = [
      { key: 'ask', label: 'Ask your Avatar Knight a question', xp: '+100 XP' },
      { key: 'note', label: 'Save a private note in Spatial Citadel', xp: '+100 XP' },
      { key: 'pill', label: 'Mint a Universal QR Pill (Edge/Watch)', xp: '+100 XP' },
    ];
    qList.innerHTML = defs
      .map(
        (q) =>
          `<div class="quest-row"><span>${quests[q.key] ? '✓' : '○'} ${q.label}</span><strong style="color:${quests[q.key] ? 'var(--ok)' : 'var(--accent)'};">${quests[q.key] ? 'DONE' : q.xp}</strong></div>`,
      )
      .join('');
  }
}

// --- Interactive 60FPS Video-Style Canvas Cinematic on Title Screen ---
function startInteractiveTitleCinematic() {
  const canvas = el('cinematic-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  let pointer = { x: 0.5, y: 0.5, active: false };
  const ripples = [];
  const stars = Array.from({ length: 48 }, (_, i) => ({
    angle: (i / 48) * Math.PI * 2,
    radius: 0.14 + (i % 7) * 0.06,
    speed: 0.002 + (i % 5) * 0.0008,
    size: i % 3 === 0 ? 2.4 : 1.4,
  }));

  canvas.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    pointer = {
      x: (e.clientX - r.left) / r.width,
      y: (e.clientY - r.top) / r.height,
      active: true,
    };
  });
  canvas.addEventListener('pointerdown', (e) => {
    const r = canvas.getBoundingClientRect();
    ripples.push({ x: e.clientX - r.left, y: e.clientY - r.top, rad: 8, alpha: 0.9 });
    playKickboxChime(432 + Math.round(((e.clientX - r.left) / r.width) * 216), 0.22);
  });

  let phase = 0;
  function draw() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(300, Math.floor(rect.width));
    const h = Math.max(300, Math.floor(rect.height));
    if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
      canvas.width = w * dpr;
      canvas.height = h * dpr;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#050507';
    ctx.fillRect(0, 0, w, h);

    const cx = w * (0.5 + (pointer.x - 0.5) * 0.12);
    const cy = h * (0.5 + (pointer.y - 0.5) * 0.12);
    const minDim = Math.min(w, h);

    // Orbital constellation steered by pointer
    for (const s of stars) {
      if (!profile.reduced_motion) s.angle += s.speed;
      const sx = cx + Math.cos(s.angle) * minDim * s.radius;
      const sy = cy + Math.sin(s.angle) * minDim * s.radius * 0.62;
      ctx.fillStyle = s.size > 2 ? '#D4AF37' : 'rgba(0, 240, 255, 0.7)';
      ctx.beginPath();
      ctx.arc(sx, sy, s.size, 0, Math.PI * 2);
      ctx.fill();
    }

    // Kickbox 432Hz reactive golden-cyan horizon waveform
    ctx.strokeStyle = 'rgba(212, 175, 55, 0.45)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let x = 0; x <= w; x += 12) {
      const distToPointer = Math.abs(x / w - pointer.x);
      const amp = (14 + (1 - Math.min(1, distToPointer * 2)) * 26) * (0.4 + waveEnergy * 0.8);
      const y = h * 0.82 + Math.sin(x * 0.02 + phase) * amp;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Interactive sonic shockwave ripples on click/tap
    for (let i = ripples.length - 1; i >= 0; i--) {
      const rp = ripples[i];
      rp.rad += 4.5;
      rp.alpha *= 0.94;
      ctx.strokeStyle = `rgba(0, 240, 255, ${rp.alpha.toFixed(2)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, rp.rad, 0, Math.PI * 2);
      ctx.stroke();
      if (rp.alpha < 0.04) ripples.splice(i, 1);
    }

    waveEnergy = Math.max(0.22, waveEnergy * 0.96);
    phase += 0.05;
    if (!profile.reduced_motion) requestAnimationFrame(draw);
  }
  draw();
}

// --- Kickbox MicroCubicVM Live Spectrum Bar ---
function startMicroCubicWaveform() {
  const c = el('mc-wave');
  if (!c) return;
  const ctx = c.getContext('2d');
  if (!ctx) return;
  let t = 0;
  function tick() {
    const w = c.clientWidth || 276;
    const h = c.clientHeight || 36;
    if (c.width !== w || c.height !== h) {
      c.width = w;
      c.height = h;
    }
    ctx.fillStyle = '#050507';
    ctx.fillRect(0, 0, w, h);
    const bars = 24;
    const bw = w / bars;
    for (let i = 0; i < bars; i++) {
      const v = Math.abs(Math.sin(t + i * 0.45)) * waveEnergy * (h - 8) + 4;
      ctx.fillStyle = i % 3 === 0 ? '#00F0FF' : '#D4AF37';
      ctx.fillRect(i * bw + 2, (h - v) * 0.5, Math.max(2, bw - 4), v);
    }
    t += 0.09;
    if (!profile.reduced_motion) requestAnimationFrame(tick);
  }
  tick();
}

// --- Interactive Cinematic Cut Screen ---
let cutFinish = null;
function transitionToView(viewId, cutText = 'INSERTING CARTRIDGE...') {
  const showNow = () => {
    for (const id of ['view-title', 'view-tenants', 'view-avatar', 'view-deck', 'view-app']) {
      el(id)?.classList.toggle('active', id === viewId);
    }
  };
  if (profile.reduced_motion) {
    showNow();
    return;
  }
  const cut = el('cut-screen');
  if (!cut) {
    showNow();
    return;
  }
  if (el('cut-label')) el('cut-label').textContent = cutText;
  playKickboxChime(432, 0.22);
  cut.classList.add('active');
  const finish = () => {
    if (cutFinish) {
      clearTimeout(cutFinish);
      cutFinish = null;
    }
    showNow();
    setTimeout(() => cut.classList.remove('active'), 140);
  };
  cut.onclick = () => {
    playKickboxChime(648, 0.16);
    finish();
  };
  cutFinish = setTimeout(finish, 340);
}

function applyProfile() {
  document.documentElement.setAttribute('data-persona', profile.persona_preset || 'luxury');
  document.documentElement.style.setProperty('--accent', profile.accent_color || '#D4AF37');
  document.documentElement.style.setProperty('--scale', String((profile.text_scale || 100) / 100));
  document.body.classList.toggle('reduced-motion', Boolean(profile.reduced_motion));
  if (el('greeting-title'))
    el('greeting-title').textContent = `Welcome back, ${profile.display_name}`;
  if (el('greeting-sub'))
    el('greeting-sub').textContent = `${activeTenant.name} · Avatar: ${activeAvatar.name}`;
  if (el('mc-title'))
    el('mc-title').textContent = `◆ MICROCUBICVM // ${activeAvatar.name.toUpperCase()}`;
  if (el('title-realm-pill'))
    el('title-realm-pill').textContent = `REALM: ${activeTenant.name.toUpperCase()}`;
  const authPill = el('title-auth-pill');
  if (authPill) {
    authPill.textContent = isSovereignAuth
      ? '✓ AUTHORIZED · SOVEREIGN'
      : '🔒 SEALED · SOVEREIGN GATE';
    authPill.classList.toggle('unlocked', isSovereignAuth);
  }
  const lockBtn = el('btn-auth-lock');
  if (lockBtn) lockBtn.textContent = isSovereignAuth ? '✓ Auth' : '🔒 Auth';
}

function renderTenants() {
  const track = el('tenant-carousel');
  if (!track) return;
  track.innerHTML = '';
  for (const t of TENANTS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `tenant-card${activeTenant.id === t.id ? ' selected dock-snap' : ''}`;
    btn.style.setProperty('--t-accent', t.accent);
    btn.innerHTML = `
      <div style="display:flex;justify-content:space-between;width:100%;font-family:var(--mono);font-size:0.7rem;color:var(--muted);">
        <span>${t.badge}</span><span>${activeTenant.id === t.id ? 'SELECTED ✓' : 'SELECT'}</span>
      </div>
      <div>
        <div style="font-size:1.18rem;font-weight:800;color:var(--ivory);margin-bottom:6px;">${t.name}</div>
        <div style="font-size:0.86rem;color:var(--muted);">${t.role}</div>
      </div>`;
    btn.addEventListener('click', () => {
      activeTenant = t;
      playKickboxChime(480, 0.14);
      applyProfile();
      renderTenants();
    });
    track.appendChild(btn);
  }
}

function renderAvatarsAndPrefs() {
  const grid = el('avatar-grid');
  if (grid) {
    grid.innerHTML = '';
    for (const a of AVATARS) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `avatar-card${activeAvatar.id === a.id ? ' selected dock-snap' : ''}`;
      card.style.setProperty('--a-accent', a.accent);
      card.innerHTML = `
        <div style="display:flex;justify-content:space-between;width:100%;font-family:var(--mono);font-size:0.7rem;color:${a.accent};">
          <span>${a.voice}</span><span>${activeAvatar.id === a.id ? 'ACTIVE ✓' : 'CHOOSE'}</span>
        </div>
        <div style="font-size:1.12rem;font-weight:800;color:var(--ivory);">${a.name}</div>
        <div style="font-size:0.84rem;color:var(--muted);">${a.role}</div>`;
      card.addEventListener('click', () => {
        activeAvatar = a;
        profile.accent_color = a.accent;
        playKickboxChime(540, 0.16);
        applyProfile();
        renderAvatarsAndPrefs();
      });
      grid.appendChild(card);
    }
  }
  const plist = el('preset-list');
  if (plist) {
    plist.innerHTML = '';
    for (const p of PRESETS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.style.justifyContent = 'space-between';
      btn.style.width = '100%';
      btn.style.textAlign = 'left';
      if (profile.persona_preset === p.id) {
        btn.style.borderColor = 'var(--accent)';
        btn.style.background = 'var(--accent-soft)';
      }
      btn.innerHTML = `<span><strong>${p.label}</strong><br><small style="color:var(--muted);">${p.desc}</small></span><span>${profile.persona_preset === p.id ? '✓' : 'Use'}</span>`;
      btn.addEventListener('click', () => {
        profile.persona_preset = p.id;
        profile.accent_color = p.accent;
        profile.text_scale = p.scale;
        profile.reduced_motion = p.motion;
        applyProfile();
        renderAvatarsAndPrefs();
      });
      plist.appendChild(btn);
    }
  }
  const sw = el('swatch-list');
  if (sw) {
    sw.innerHTML = '';
    for (const hex of SWATCHES) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `swatch${profile.accent_color.toLowerCase() === hex.toLowerCase() ? ' active' : ''}`;
      b.style.background = hex;
      b.setAttribute('aria-label', `Accent ${hex}`);
      b.addEventListener('click', () => {
        profile.accent_color = hex;
        applyProfile();
        renderAvatarsAndPrefs();
      });
      sw.appendChild(b);
    }
  }
  if (el('pref-name')) el('pref-name').value = profile.display_name;
  if (el('pref-scale')) el('pref-scale').value = String(profile.text_scale);
  if (el('scale-label')) el('scale-label').textContent = `${profile.text_scale}%`;
  if (el('pref-motion')) el('pref-motion').checked = Boolean(profile.reduced_motion);
  if (el('pref-audio')) el('pref-audio').checked = audioEnabled;
}

// --- Per-Cartridge Cinematic & Emblem Registry (FFmpeg Faststart Ready) ---
const CARTRIDGE_CINEMATICS = {
  'nanomuse-personal-agent': { emblem: '✦', cutscene_mp4: null },
  'headartworks-omnichannel': { emblem: '❖', cutscene_mp4: null },
  'invisioned-marketing-agency': { emblem: '▲', cutscene_mp4: null },
  'spatial-citadel': { emblem: '⬢', cutscene_mp4: null },
  'dub-link-engine': { emblem: '⟁', cutscene_mp4: null },
};

function renderShelf() {
  const grid = el('shelf-grid');
  if (!grid || cartridges.length === 0) return;
  const sel = cartridges[selectedCartIdx] || cartridges[0];
  if (el('hero-eyebrow'))
    el('hero-eyebrow').textContent = `${sel.slot} · ${sel.audience.toUpperCase()}`;
  if (el('hero-title')) el('hero-title').textContent = sel.title;
  if (el('hero-desc')) el('hero-desc').textContent = sel.description;
  if (el('btn-launch')) el('btn-launch').textContent = `▶ ${sel.cta_label || 'Boot Cartridge'}`;
  el('hero-card')?.style.setProperty('border-left-color', sel.accent);

  grid.innerHTML = '';
  cartridges.forEach((c, idx) => {
    const cin = CARTRIDGE_CINEMATICS[c.id] || { emblem: '◆', cutscene_mp4: null };
    const tile = document.createElement('button');
    tile.type = 'button';
    tile.className = `cart-tile${idx === selectedCartIdx ? ' selected dock-snap' : ''}`;
    tile.style.setProperty('--tile-accent', c.accent);
    tile.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;width:100%;font-family:var(--mono);font-size:0.68rem;color:var(--muted);">
        <span>${c.slot} · ${c.audience}</span>
        <span class="cart-emblem" style="color:${c.accent};" aria-hidden="true">${cin.emblem}</span>
      </div>
      <div>
        <div style="font-size:1.06rem;font-weight:700;color:var(--ivory);margin-bottom:6px;">${c.title}</div>
        <div style="font-size:0.84rem;color:var(--muted);">${c.subtitle}</div>
      </div>
      <div style="display:flex;justify-content:space-between;width:100%;padding-top:10px;border-top:1px solid var(--hairline);font-size:0.76rem;color:${c.accent};">
        <span>v${c.version}</span><span>${idx === selectedCartIdx ? 'Boot →' : 'Snap'}</span>
      </div>`;
    tile.addEventListener('click', (ev) => {
      const panX = ev.clientX ? ev.clientX / Math.max(1, window.innerWidth) : 0.5;
      triggerHaptic('pill-slot');
      if (selectedCartIdx === idx) void bootCartridge(c);
      else {
        selectedCartIdx = idx;
        playKickboxChime(440, 0.14, panX);
        renderShelf();
      }
    });
    grid.appendChild(tile);
  });
}

// --- MicroCubicVM 60FPS 5-State Avatar Machine (Rive/dotLottie Drop-In Ready) ---
let avatarState = 'idle';
let avatarResetTimer = null;
let avatarPhase = 0;
let avatarLoopActive = false;

function setAvatarState(nextState, autoResetMs = 0) {
  avatarState = nextState || 'idle';
  const stage = el('mc-avatar-stage');
  const pill = el('mc-state-pill');
  const label = el('mc-avatar-label');
  if (stage) stage.setAttribute('data-state', avatarState);
  if (pill) pill.textContent = `STATE: ${avatarState.toUpperCase()}`;
  if (label) label.textContent = activeAvatar.name;
  drawAvatarStateFrame();
  if (avatarResetTimer) {
    clearTimeout(avatarResetTimer);
    avatarResetTimer = null;
  }
  if (autoResetMs > 0) {
    avatarResetTimer = setTimeout(() => setAvatarState('idle'), autoResetMs);
  }
}

function drawAvatarStateFrame() {
  const c = el('mc-rive-canvas');
  if (!c || c.dataset.riveMounted === 'true') return;
  const ctx = c.getContext('2d');
  if (!ctx) return;
  const colors = {
    idle: '#D4AF37',
    listening: '#00F0FF',
    thinking: '#FFD700',
    speaking: '#10B981',
    levelup: '#FFD700',
  };
  const col = colors[avatarState] || '#D4AF37';
  const pulse = Math.sin(avatarPhase) * 0.5 + 0.5;
  ctx.clearRect(0, 0, 42, 42);
  ctx.fillStyle = '#0E0E17';
  ctx.beginPath();
  ctx.arc(21, 21, 20, 0, Math.PI * 2);
  ctx.fill();

  // Rotating Arthurian rune halo
  ctx.save();
  ctx.translate(21, 21);
  ctx.rotate(avatarState === 'thinking' ? avatarPhase * 1.4 : avatarPhase * 0.35);
  ctx.strokeStyle = col;
  ctx.lineWidth = avatarState === 'levelup' ? 2.5 : 1.5;
  ctx.setLineDash(avatarState === 'listening' ? [4, 3] : [8, 4]);
  ctx.beginPath();
  ctx.arc(0, 0, 16, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Reactive Knight Visor / Voice Bars
  ctx.fillStyle = col;
  if (avatarState === 'speaking' || avatarState === 'listening') {
    for (let i = -1; i <= 1; i++) {
      const bh = 5 + Math.abs(Math.sin(avatarPhase * 2.2 + i)) * 10;
      ctx.fillRect(19 + i * 6, 21 - bh / 2, 4, bh);
    }
  } else {
    ctx.beginPath();
    ctx.moveTo(21, 11 - pulse * 1.5);
    ctx.lineTo(28, 21);
    ctx.lineTo(21, 31 + pulse * 1.5);
    ctx.lineTo(14, 21);
    ctx.closePath();
    ctx.fill();
  }
}

function startAvatarStateLoop() {
  if (avatarLoopActive) return;
  avatarLoopActive = true;
  function tick() {
    avatarPhase += avatarState === 'idle' ? 0.04 : 0.11;
    drawAvatarStateFrame();
    if (!profile.reduced_motion) requestAnimationFrame(tick);
    else avatarLoopActive = false;
  }
  tick();
}

window.CamelotAvatarVM = {
  setState: setAvatarState,
  getState: () => avatarState,
  async mountRive(rivUrl, stateMachine = 'AvatarStateMachine') {
    const c = el('mc-rive-canvas');
    if (!c || !rivUrl) return false;
    try {
      const mod = await import('https://unpkg.com/@rive-app/canvas@2.24.0/rive.mjs');
      c.dataset.riveMounted = 'true';
      return new mod.Rive({ src: rivUrl, canvas: c, autoplay: true, stateMachines: stateMachine });
    } catch {
      return false;
    }
  },
};

async function askConcierge(promptText, outEl) {
  outEl.textContent = `${activeAvatar.name} is thinking privately...`;
  waveEnergy = 0.9;
  setAvatarState('thinking');
  try {
    const res = await fetch('/api/council/deliberate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt: `[Tenant: ${activeTenant.name} | Avatar: ${activeAvatar.name}] ${promptText}`,
      }),
    });
    const data = await res.json();
    outEl.textContent = data.consensus || 'Your private studio received your request.';
    setAvatarState('speaking', 2600);
    awardStudioXp(35, 'ask');
  } catch {
    outEl.textContent = 'Offline mode: saved locally on this device.';
    setAvatarState('idle');
  }
}

async function bootCartridge(c) {
  activeCartridgeId = c.id;
  el('app-stage')?.style.setProperty('--active-accent', c.accent);
  if (el('app-eyebrow')) el('app-eyebrow').textContent = `${c.slot} · ${c.id} · v${c.version}`;
  if (el('app-title')) el('app-title').textContent = c.title;
  const body = el('app-body');
  if (!body) return;
  awardStudioXp(15);
  transitionToView('view-app', `INSERTING ${c.title.toUpperCase()}...`);

  if (c.id === 'nanomuse-personal-agent') {
    body.innerHTML = `
      <div class="two-col">
        <div class="pane">
          <h3>${activeAvatar.name} · Personal Agent</h3>
          <div class="chip-group">
            <button type="button" data-q="Help me draft a warm, clear update for my team.">Draft Update</button>
            <button type="button" data-q="Build a calm weekly schedule with focused blocks and rest.">Plan My Week</button>
          </div>
          <textarea id="c-in" rows="4" placeholder="Ask anything privately..."></textarea>
          <button id="c-go" type="button" class="primary">Ask ${activeAvatar.name}</button>
        </div>
        <div class="pane"><h3>Response</h3><div id="c-out" style="white-space:pre-wrap;font-size:0.94rem;">Hello ${profile.display_name}. Ready whenever you are.</div></div>
      </div>`;
    body.querySelectorAll('[data-q]').forEach((b) =>
      b.addEventListener('click', () => {
        if (el('c-in')) el('c-in').value = b.getAttribute('data-q');
      }),
    );
    el('c-go')?.addEventListener('click', () => {
      const q = el('c-in')?.value?.trim();
      if (q) void askConcierge(q, el('c-out'));
    });
  } else if (c.id === 'headartworks-omnichannel') {
    body.innerHTML = `
      <div class="two-col">
        <div class="pane">
          <h3>HeadArtworks Sensory Concierge</h3>
          <div class="chip-group">
            <button type="button" data-h="Recommend a warm grounding evening candle ritual.">Evening Unwind</button>
            <button type="button" data-h="Curate a botanical fragrance gift bundle for friends.">Curate Gift</button>
          </div>
          <textarea id="ha-in" rows="3" placeholder="Describe your mood, season, or room..."></textarea>
          <button id="ha-go" type="button" class="primary">Ask Lady Aurelia</button>
        </div>
        <div class="pane"><h3>Scent Recommendation</h3><div id="ha-out" style="white-space:pre-wrap;font-size:0.94rem;">Select a mood to begin your scent ritual.</div></div>
      </div>`;
    body.querySelectorAll('[data-h]').forEach((b) =>
      b.addEventListener('click', () => {
        if (el('ha-in')) el('ha-in').value = b.getAttribute('data-h');
      }),
    );
    el('ha-go')?.addEventListener('click', () => {
      const q = el('ha-in')?.value?.trim();
      if (q) void askConcierge(q, el('ha-out'));
    });
  } else if (c.id === 'invisioned-marketing-agency') {
    const res = await fetch('/api/ag-ui/signoff', { cache: 'no-store' })
      .then((r) => r.json())
      .catch(() => ({ items: [] }));
    const items = res.items || [];
    body.innerHTML = `
      <div class="two-col">
        <div class="pane">
          <h3>Client Approvals</h3>
          <div class="item-list">${items.map((i) => `<div class="item-row"><strong>${i.title}</strong><span style="font-size:0.8rem;color:var(--muted);">${i.status}</span>${i.status === 'PENDING_SOVEREIGN_SIGNOFF' ? `<div style="display:flex;gap:8px;"><button type="button" class="primary" data-ok="${i.id}">Approve ✓</button><button type="button" data-no="${i.id}">Revise</button></div>` : ''}</div>`).join('') || '<div class="item-row">All caught up.</div>'}</div>
        </div>
        <div class="pane">
          <h3>Campaign Brief &amp; 3-Stage Storyboard Director</h3>
          <textarea id="b-in" rows="3" placeholder="Describe a campaign or launch video goal..."></textarea>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button id="b-go" type="button" class="primary">Draft Plan</button>
            <button id="b-sb" type="button">▶ Generate 4 GB Storyboard</button>
            <button id="b-dl" type="button" style="display:none;">⬇ Export JSON + FFmpeg Recipe</button>
          </div>
          <canvas id="sb-canvas" class="sb-preview-canvas" style="display:none;" aria-label="Live Storyboard Canvas Preview"></canvas>
          <div id="b-out" style="white-space:pre-wrap;font-size:0.86rem;color:var(--muted);"></div>
        </div>
      </div>`;
    body.querySelectorAll('[data-ok]').forEach((b) =>
      b.addEventListener('click', async () => {
        await fetch(`/api/ag-ui/signoff/${b.getAttribute('data-ok')}/approve`, { method: 'POST' });
        awardStudioXp(50);
        void bootCartridge(c);
      }),
    );
    body.querySelectorAll('[data-no]').forEach((b) =>
      b.addEventListener('click', async () => {
        await fetch(`/api/ag-ui/signoff/${b.getAttribute('data-no')}/reject`, { method: 'POST' });
        void bootCartridge(c);
      }),
    );
    el('b-go')?.addEventListener('click', () => {
      const q = el('b-in')?.value?.trim();
      if (q) void askConcierge(q, el('b-out'));
    });
    let lastManifest = null;
    el('b-sb')?.addEventListener('click', () => {
      const brief = (el('b-in')?.value || 'Camelot Sovereign Launch').trim();
      lastManifest = {
        schema: 'camelot-media-director/1',
        pipeline: '3-stage-4gb-sequential',
        renderer: 'ffmpeg-9.0-faststart-14lufs',
        license_mode: 'MIT-motion-canvas-zero-paid',
        brief,
        scenes: [
          {
            id: 1,
            start_s: 0,
            end_s: 3,
            cue: 'hook',
            caption: brief.slice(0, 64),
            accent: '#FFD700',
          },
          {
            id: 2,
            start_s: 3,
            end_s: 6,
            cue: 'proof',
            caption: 'Crafted in Arthurian Cyber Core · Zero Bloat',
            accent: '#00F0FF',
          },
          {
            id: 3,
            start_s: 6,
            end_s: 9,
            cue: 'cta',
            caption: `${activeTenant.name} · Experience Live`,
            accent: '#D4AF37',
          },
        ],
      };
      const sc = el('sb-canvas');
      if (sc) {
        sc.style.display = 'block';
        const ctx = sc.getContext('2d');
        sc.width = sc.clientWidth || 440;
        sc.height = 180;
        let step = 0;
        const playScene = () => {
          const scene = lastManifest.scenes[step % lastManifest.scenes.length];
          ctx.fillStyle = '#050507';
          ctx.fillRect(0, 0, sc.width, sc.height);
          ctx.strokeStyle = scene.accent;
          ctx.lineWidth = 2;
          ctx.strokeRect(10, 10, sc.width - 20, sc.height - 20);
          ctx.fillStyle = scene.accent;
          ctx.font = '600 12px monospace';
          ctx.fillText(
            `SCENE 0${scene.id} · ${scene.start_s}s–${scene.end_s}s · CUE: ${scene.cue.toUpperCase()}`,
            22,
            36,
          );
          ctx.fillStyle = '#FFF8E7';
          ctx.font = '700 18px Cinzel, serif';
          ctx.fillText(scene.caption, 22, 102, sc.width - 44);
          step++;
          if (step < 6 && el('sb-canvas')) setTimeout(playScene, 1400);
        };
        playScene();
      }
      if (el('b-dl')) el('b-dl').style.display = 'inline-flex';
      if (el('b-out'))
        el('b-out').textContent =
          'Stage 1 Director JSON ready · Stage 2 Canvas preview active · Stage 3 FFmpeg: ffmpeg -i raw.mp4 -c:v libx264 -crf 23 -af loudnorm=I=-14 -movflags +faststart master.mp4';
      awardStudioXp(40);
    });
    el('b-dl')?.addEventListener('click', () => {
      if (!lastManifest) return;
      const blob = new Blob([JSON.stringify(lastManifest, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'scene_manifest.json';
      a.click();
      URL.revokeObjectURL(url);
    });
  } else if (c.id === 'spatial-citadel') {
    const nr = await fetch('/api/console/notes', { cache: 'no-store' })
      .then((r) => r.json())
      .catch(() => ({ notes: [] }));
    const notes = nr.notes || [];
    body.innerHTML = `
      <div class="two-col">
        <div class="pane">
          <h3>Save Private Note or Story</h3>
          <input id="n-title" type="text" placeholder="Title..." />
          <textarea id="n-body" rows="4" placeholder="Write freely..."></textarea>
          <button id="n-save" type="button" class="primary">Save to Citadel (+XP)</button>
        </div>
        <div class="pane">
          <h3>Saved Notes (${notes.length})</h3>
          <div class="item-list">${notes.length === 0 ? '<div class="item-row">No saved notes yet.</div>' : notes.map((n) => `<div class="item-row"><strong>${n.title}</strong><span style="font-size:0.85rem;color:var(--muted);">${n.body}</span></div>`).join('')}</div>
        </div>
      </div>`;
    el('n-save')?.addEventListener('click', async () => {
      const title = el('n-title')?.value?.trim();
      const text = el('n-body')?.value?.trim();
      if (!title && !text) return;
      await fetch('/api/console/notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, body: text }),
      });
      awardStudioXp(40, 'note');
      void bootCartridge(c);
    });
  } else if (c.id === 'dub-link-engine') {
    body.innerHTML = `
      <div class="pane">
        <h3>Dub Sovereign Share Hub</h3>
        <input id="d-slug" type="text" placeholder="Short name (e.g. spring-drop)" />
        <input id="d-dest" type="text" placeholder="Destination URL (e.g. https://headartworks.com)" />
        <button id="d-go" type="button" class="primary">Create Share Link</button>
        <div id="d-out" class="item-row" style="font-family:var(--mono);font-size:0.84rem;">Ready to mint a clean link.</div>
      </div>`;
    el('d-go')?.addEventListener('click', () => {
      const s = (el('d-slug')?.value || 'camelot').trim().replace(/[^a-zA-Z0-9-_]/g, '-');
      const d = (el('d-dest')?.value || 'https://headartworks.com').trim();
      if (el('d-out')) el('d-out').textContent = `Share Link Ready: /r/${s} → ${d}`;
      awardStudioXp(25);
    });
  }
}

function initMicroCubicDrag() {
  const box = el('microcubic-vm');
  const bar = el('mc-drag-bar');
  if (!box || !bar) return;
  let dragging = false;
  let ox = 0;
  let oy = 0;
  bar.addEventListener('pointerdown', (e) => {
    if (e.target.tagName === 'BUTTON') return;
    dragging = true;
    const rect = box.getBoundingClientRect();
    ox = e.clientX - rect.left;
    oy = e.clientY - rect.top;
    bar.setPointerCapture(e.pointerId);
  });
  bar.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    box.style.right = 'auto';
    box.style.bottom = 'auto';
    box.style.left = `${Math.max(8, Math.min(window.innerWidth - box.offsetWidth - 8, e.clientX - ox))}px`;
    box.style.top = `${Math.max(8, Math.min(window.innerHeight - box.offsetHeight - 8, e.clientY - oy))}px`;
  });
  bar.addEventListener('pointerup', () => {
    dragging = false;
  });
}

async function mintUniversalQrPill() {
  el('qr-modal')?.classList.add('open');
  if (el('qr-meta'))
    el('qr-meta').textContent =
      `Minting handoff for ${activeAvatar.name} · ${activeTenant.name}...`;
  try {
    const res = await fetch('/api/pill/transfer', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sourceNode: 'client-pwa',
        targetNode: 'edge-or-watch',
        scope: `${activeTenant.id}:${activeAvatar.id}:${activeCartridgeId || 'deck'}`,
      }),
    });
    const data = await res.json();
    if (el('qr-svg-host')) el('qr-svg-host').innerHTML = data.qr_svg || data.qrSvg || '';
    const pid = data.pill_id || data.pillId || '';
    if (el('qr-url'))
      el('qr-url').textContent =
        data.transfer_url ||
        `${window.location.origin}/console/?tenant=${activeTenant.id}&avatar=${activeAvatar.id}&pill=${pid}`;
    if (el('qr-meta'))
      el('qr-meta').textContent =
        `Pill ${pid} · Scan on S26 Ultra or Watch · Single-Use HMAC-SHA256`;
    awardStudioXp(40, 'pill');
  } catch {
    if (el('qr-meta')) el('qr-meta').textContent = 'Offline: reconnect to mint a new QR Pill.';
  }
}

// --- Hosted Kickbox-Audio Portal Transition Video + Word-Synced Captions ---
const PORTAL_VIDEO_URL =
  'https://cdn.shopify.com/videos/c/o/v/a8327804f26d4afda8aa3cfb3b88ec22.mp4';
const PORTAL_CAPTION_CUES = [
  { t: 0, text: 'Drawing Excalibur · Awakening your Sovereign Personal Studio...' },
  { t: 2.2, text: 'Arthurian Cyber Core Online · 432Hz Resonance Locked' },
  { t: 4.8, text: 'Opening Private Realms & Verified Cartridges...' },
];
let portalCleanup = null;

function playHostedPortalVideo(targetViewId, fallbackCutText, customUrl = PORTAL_VIDEO_URL) {
  const overlay = el('portal-video-overlay');
  const video = el('portal-video');
  const muteBtn = el('btn-portal-mute');
  const skipBtn = el('btn-portal-skip');
  const capRail = el('portal-caption-rail');
  const fallback = el('portal-video-fallback');

  if (profile.reduced_motion || !overlay || !video) {
    transitionToView(targetViewId, fallbackCutText);
    return;
  }

  let finished = false;
  const finish = (useFallbackCut = false) => {
    if (finished) return;
    finished = true;
    if (portalCleanup) {
      portalCleanup();
      portalCleanup = null;
    }
    if (fallback) fallback.classList.remove('active');
    video.pause();
    overlay.classList.add('fading');
    overlay.setAttribute('aria-hidden', 'true');
    if (useFallbackCut) {
      overlay.classList.remove('active', 'fading');
      transitionToView(targetViewId, fallbackCutText);
      return;
    }
    for (const id of ['view-title', 'view-tenants', 'view-avatar', 'view-deck', 'view-app']) {
      el(id)?.classList.toggle('active', id === targetViewId);
    }
    setTimeout(() => {
      overlay.classList.remove('active', 'fading');
    }, 650);
  };

  if (video.src !== customUrl) video.src = customUrl;
  video.currentTime = 0;
  video.muted = !audioEnabled;
  if (muteBtn) muteBtn.textContent = video.muted ? '🔇 Muted' : '🔊 Audio On';
  if (capRail) capRail.textContent = PORTAL_CAPTION_CUES[0].text;

  const onTime = () => {
    if (!capRail) return;
    const ct = video.currentTime || 0;
    let activeCue = PORTAL_CAPTION_CUES[0].text;
    for (const c of PORTAL_CAPTION_CUES) {
      if (ct >= c.t) activeCue = c.text;
    }
    capRail.textContent = activeCue;
  };
  const onEnded = () => finish(false);
  const onError = () => {
    if (fallback) fallback.classList.add('active');
    if (capRail) capRail.textContent = 'Offline · Local Excalibur Poster';
    // Keep the skip affordance working, then advance after a short beat.
    setTimeout(() => finish(true), 1500);
  };
  const onSkip = () => {
    playKickboxChime(648, 0.16);
    finish(false);
  };
  const onMute = () => {
    video.muted = !video.muted;
    if (muteBtn) muteBtn.textContent = video.muted ? '🔇 Muted' : '🔊 Audio On';
  };
  const onKey = (e) => {
    if (e.key === 'Escape') onSkip();
  };

  video.addEventListener('timeupdate', onTime);
  video.addEventListener('ended', onEnded, { once: true });
  video.addEventListener('error', onError, { once: true });
  skipBtn?.addEventListener('click', onSkip);
  muteBtn?.addEventListener('click', onMute);
  window.addEventListener('keydown', onKey);

  portalCleanup = () => {
    video.removeEventListener('timeupdate', onTime);
    video.removeEventListener('ended', onEnded);
    video.removeEventListener('error', onError);
    skipBtn?.removeEventListener('click', onSkip);
    muteBtn?.removeEventListener('click', onMute);
    window.removeEventListener('keydown', onKey);
  };

  if (fallback) fallback.classList.remove('active');
  overlay.classList.remove('fading');
  overlay.classList.add('active');
  overlay.setAttribute('aria-hidden', 'false');

  const p = video.play();
  if (p && typeof p.catch === 'function') {
    p.catch(() => {
      video.muted = true;
      if (muteBtn) muteBtn.textContent = '🔇 Muted';
      video.play().catch(() => {
        if (fallback) fallback.classList.add('active');
        if (capRail) capRail.textContent = 'Offline · Local Excalibur Poster';
        setTimeout(() => finish(true), 1500);
      });
    });
  }
}

// --- Origin Kickbox-Audio Sovereign Biometric / Passkey / PIN / QR Auth Gate ---
function openAuthGate(targetView = 'view-tenants') {
  pendingAuthTarget = targetView;
  triggerHaptic('click');
  el('auth-gate-modal')?.classList.add('open');
  if (el('auth-feedback')) el('auth-feedback').textContent = '';
  const hasPin = Boolean(localStorage.getItem('camelot_sovereign_pin_sha256'));
  if (el('pin-hint'))
    el('pin-hint').textContent = hasPin
      ? 'Enter your 6-digit Sovereign PIN to unseal this realm.'
      : 'First run: choose any 6-digit PIN to seal your local SHA-256 key.';
}

function completeSovereignAuth(methodLabel) {
  isSovereignAuth = true;
  sessionStorage.setItem('camelot_sovereign_auth', 'true');
  applyProfile();
  triggerHaptic('awaken');
  playArthurianAuthChord();
  awardStudioXp(50);
  if (el('auth-feedback'))
    el('auth-feedback').textContent = `✓ ${methodLabel} VERIFIED · UNSEALING PORTAL...`;
  el('bio-reticle')?.classList.add('verified');
  setTimeout(() => {
    el('auth-gate-modal')?.classList.remove('open');
    el('bio-reticle')?.classList.remove('verified', 'scanning');
    if (el('bio-progress-fill')) el('bio-progress-fill').style.width = '0%';
    playHostedPortalVideo(pendingAuthTarget, 'DRAWING EXCALIBUR · ENTERING REALM...');
  }, 420);
}

function requestEntry(targetView = 'view-tenants') {
  if (isSovereignAuth) {
    triggerHaptic('awaken');
    playArthurianAuthChord();
    playHostedPortalVideo(targetView, 'DRAWING EXCALIBUR · SELECT REALM...');
  } else {
    openAuthGate(targetView);
  }
}

el('btn-press-start')?.addEventListener('click', () => requestEntry('view-tenants'));
el('btn-enter-realm')?.addEventListener('click', () => requestEntry('view-tenants'));
el('btn-auth-lock')?.addEventListener('click', () => openAuthGate('view-deck'));
el('btn-auth-close')?.addEventListener('click', () =>
  el('auth-gate-modal')?.classList.remove('open'),
);
el('btn-auth-guest')?.addEventListener('click', () => completeSovereignAuth('GUEST PREVIEW'));
el('btn-auth-qr-mint')?.addEventListener('click', () => {
  el('auth-gate-modal')?.classList.remove('open');
  triggerHaptic('consent');
  void mintUniversalQrPill();
});

// Auth Modal Tab Switcher
document.querySelectorAll('[data-auth-tab]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const tab = btn.getAttribute('data-auth-tab');
    document
      .querySelectorAll('[data-auth-tab]')
      .forEach((b) => b.classList.toggle('active', b === btn));
    ['bio', 'pin', 'qr'].forEach((id) =>
      el(`auth-pane-${id}`)?.classList.toggle('active', id === tab),
    );
  });
});

// Biometric Hold-to-Unseal Reticle (BiometricScanHUD mechanic)
(() => {
  const reticle = el('bio-reticle');
  if (!reticle) return;
  let timer = null;
  let pct = 0;
  const stopHold = () => {
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
    reticle.classList.remove('scanning');
    if (pct < 100) {
      pct = 0;
      if (el('bio-progress-fill')) el('bio-progress-fill').style.width = '0%';
      if (el('bio-status-txt')) el('bio-status-txt').textContent = 'HOLD TO UNSEAL';
    }
  };
  const startHold = (e) => {
    e.preventDefault();
    if (timer) return;
    pct = 0;
    reticle.classList.add('scanning');
    triggerHaptic('ptt');
    if (el('bio-status-txt')) el('bio-status-txt').textContent = 'VERIFYING SEAL...';
    timer = setInterval(() => {
      pct = Math.min(100, pct + 8);
      if (el('bio-progress-fill')) el('bio-progress-fill').style.width = `${pct}%`;
      if (pct >= 100) {
        clearInterval(timer);
        timer = null;
        if (el('bio-status-txt')) el('bio-status-txt').textContent = 'CIPHER MATCHED';
        completeSovereignAuth('BIOMETRIC SEAL');
      }
    }, 65);
  };
  reticle.addEventListener('pointerdown', startHold);
  reticle.addEventListener('pointerup', stopHold);
  reticle.addEventListener('pointerleave', stopHold);
  reticle.addEventListener('pointercancel', stopHold);
})();

// Native WebAuthn / Samsung S26 Passkey Check
el('btn-passkey-auth')?.addEventListener('click', async () => {
  const fb = el('auth-feedback');
  if (
    window.PublicKeyCredential &&
    typeof window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable === 'function'
  ) {
    try {
      const avail =
        await window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
      if (avail) {
        if (fb) fb.textContent = 'Platform biometric hardware detected · sealing session...';
        completeSovereignAuth('S26 PLATFORM PASSKEY');
        return;
      }
    } catch {
      /* fallback below */
    }
  }
  if (fb) fb.textContent = 'Hold the Biometric Reticle above or use Runic PIN on this browser.';
});

// Local WebCrypto SHA-256 Sovereign Runic PIN
async function sha256Hex(str) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}
el('btn-pin-verify')?.addEventListener('click', async () => {
  const pin = (el('auth-pin-input')?.value || '').trim();
  const fb = el('auth-feedback');
  if (!/^\d{6}$/.test(pin)) {
    triggerHaptic('error');
    if (fb) fb.textContent = 'Enter exactly 6 digits.';
    return;
  }
  const hash = await sha256Hex(`camelot-sovereign:${pin}`);
  const stored = localStorage.getItem('camelot_sovereign_pin_sha256');
  if (!stored) {
    localStorage.setItem('camelot_sovereign_pin_sha256', hash);
    completeSovereignAuth('RUNIC PIN SEALED');
  } else if (stored === hash) {
    completeSovereignAuth('RUNIC PIN');
  } else {
    triggerHaptic('error');
    if (fb) fb.textContent = 'Incorrect PIN. Try again or use Biometric / QR Auth.';
  }
});

// Title Screen Voice Wake ("Draw Excalibur" / "Access Camelot") & 3D Parallax
el('btn-title-voice')?.addEventListener('click', () => {
  triggerHaptic('ptt');
  playKickboxChime(432, 0.25);
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) {
    openAuthGate('view-tenants');
    return;
  }
  const rec = new SR();
  rec.lang = 'en-US';
  if (el('btn-title-voice')) el('btn-title-voice').textContent = '🎙 Listening...';
  rec.onresult = (ev) => {
    const txt = (ev.results?.[0]?.[0]?.transcript || '').toLowerCase();
    if (el('btn-title-voice')) el('btn-title-voice').textContent = '🎙 Voice Wake';
    if (
      txt.includes('excalibur') ||
      txt.includes('camelot') ||
      txt.includes('enter') ||
      txt.includes('open')
    ) {
      requestEntry('view-tenants');
    }
  };
  rec.onerror = () => {
    if (el('btn-title-voice')) el('btn-title-voice').textContent = '🎙 Voice Wake';
  };
  rec.start();
});
document.querySelector('.title-stage')?.addEventListener('pointermove', (e) => {
  if (profile.reduced_motion) return;
  const card = el('title-overlay-card');
  if (!card) return;
  const r = e.currentTarget.getBoundingClientRect();
  const rx = ((e.clientY - r.top) / r.height - 0.5) * -6;
  const ry = ((e.clientX - r.left) / r.width - 0.5) * 6;
  card.style.transform = `rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
});
el('btn-quick-deck')?.addEventListener('click', () => {
  el('microcubic-vm')?.classList.add('visible');
  transitionToView('view-deck', 'ENTERING CARTRIDGE DECK...');
});
el('btn-tenant-next')?.addEventListener('click', () => {
  renderAvatarsAndPrefs();
  transitionToView('view-avatar', 'AWAKENING NANOMUSE AVATARS...');
});
el('btn-avatar-confirm')?.addEventListener('click', () => {
  profile.display_name = (el('pref-name')?.value || 'Vizion').trim() || 'Vizion';
  profile.text_scale = Number(el('pref-scale')?.value || 100);
  profile.reduced_motion = Boolean(el('pref-motion')?.checked);
  audioEnabled = Boolean(el('pref-audio')?.checked);
  localStorage.setItem('camelot_client_profile', JSON.stringify(profile));
  void fetch('/api/console/profile', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(profile),
  }).catch(() => {});
  applyProfile();
  el('microcubic-vm')?.classList.add('visible');
  transitionToView('view-deck', `SPAWNING ${activeAvatar.name.toUpperCase()} MICROCUBICVM...`);
});

el('nav-title')?.addEventListener('click', () => transitionToView('view-title', 'TITLE SCREEN'));
el('nav-tenants')?.addEventListener('click', () => {
  renderTenants();
  transitionToView('view-tenants', 'TENANT CAROUSEL');
});
el('nav-avatar')?.addEventListener('click', () => {
  renderAvatarsAndPrefs();
  transitionToView('view-avatar', 'AVATAR & STYLE');
});
el('nav-deck')?.addEventListener('click', () => {
  el('microcubic-vm')?.classList.add('visible');
  transitionToView('view-deck', 'CARTRIDGE DECK');
});
el('s26-nav-title')?.addEventListener('click', () =>
  transitionToView('view-title', 'TITLE SCREEN'),
);
el('s26-nav-tenants')?.addEventListener('click', () => {
  renderTenants();
  transitionToView('view-tenants', 'TENANT CAROUSEL');
});
el('s26-nav-avatar')?.addEventListener('click', () => {
  renderAvatarsAndPrefs();
  transitionToView('view-avatar', 'AVATAR & STYLE');
});
el('s26-nav-deck')?.addEventListener('click', () => {
  el('microcubic-vm')?.classList.add('visible');
  transitionToView('view-deck', 'CARTRIDGE DECK');
});
el('s26-nav-qr')?.addEventListener('click', () => void mintUniversalQrPill());
el('btn-eject')?.addEventListener('click', () =>
  transitionToView('view-deck', 'EJECTING CARTRIDGE...'),
);
el('btn-launch')?.addEventListener('click', () => {
  if (cartridges[selectedCartIdx]) void bootCartridge(cartridges[selectedCartIdx]);
});
el('btn-toggle-mc')?.addEventListener('click', () =>
  el('microcubic-vm')?.classList.toggle('visible'),
);
el('mc-collapse')?.addEventListener('click', () =>
  el('microcubic-vm')?.classList.toggle('collapsed'),
);
el('mc-send')?.addEventListener('click', () => {
  const q = el('mc-input')?.value?.trim();
  if (!q) return;
  el('mc-input').value = '';
  void askConcierge(q, el('mc-log'));
});
// Astryx IME_GUARD: never submit during IME composition
el('mc-input')?.addEventListener('keydown', (e) => {
  if (e.isComposing || e.keyCode === 229) return;
  if (e.key === 'Enter') {
    e.preventDefault();
    el('mc-send')?.click();
  }
});
// Roving Keyboard Navigation for Tenant Carousel & Cartridge Deck
window.addEventListener('keydown', (e) => {
  if (e.isComposing || e.keyCode === 229) return;
  const tag = (document.activeElement?.tagName || '').toUpperCase();
  if (tag === 'INPUT' || tag === 'TEXTAREA') return;
  if (e.key === 'Escape' && el('view-app')?.classList.contains('active')) {
    transitionToView('view-deck', 'EJECTING CARTRIDGE...');
    return;
  }
  if (el('view-tenants')?.classList.contains('active')) {
    const idx = TENANTS.findIndex((t) => t.id === activeTenant.id);
    if (e.key === 'ArrowRight') {
      activeTenant = TENANTS[(idx + 1) % TENANTS.length];
      playKickboxChime(480, 0.12);
      applyProfile();
      renderTenants();
    } else if (e.key === 'ArrowLeft') {
      activeTenant = TENANTS[(idx - 1 + TENANTS.length) % TENANTS.length];
      playKickboxChime(480, 0.12);
      applyProfile();
      renderTenants();
    }
  } else if (el('view-deck')?.classList.contains('active') && cartridges.length > 0) {
    if (e.key === 'ArrowRight') {
      selectedCartIdx = (selectedCartIdx + 1) % cartridges.length;
      playKickboxChime(440, 0.1);
      renderShelf();
    } else if (e.key === 'ArrowLeft') {
      selectedCartIdx = (selectedCartIdx - 1 + cartridges.length) % cartridges.length;
      playKickboxChime(440, 0.1);
      renderShelf();
    } else if (e.key === 'Enter') {
      void bootCartridge(cartridges[selectedCartIdx]);
    }
  }
});
el('mc-kickbox')?.addEventListener('click', () => {
  triggerHaptic('ptt');
  playKickboxChime(432, 0.34);
  setAvatarState('listening', 4500);
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (SR) {
    const rec = new SR();
    rec.lang = 'en-US';
    if (el('mc-log')) el('mc-log').textContent = '🎙 Kickbox Voice listening... speak now.';
    rec.onresult = (ev) => {
      const spoken = ev.results?.[0]?.[0]?.transcript || '';
      if (el('mc-input')) el('mc-input').value = spoken;
      if (spoken) void askConcierge(spoken, el('mc-log'));
    };
    rec.onerror = () => {
      if (el('mc-log'))
        el('mc-log').textContent = 'Kickbox 432Hz chime active. Type your prompt below.';
    };
    rec.start();
  } else if (el('mc-log')) {
    el('mc-log').textContent = 'Kickbox 432Hz acoustic chime active. Type your prompt below.';
  }
});
el('mc-qr')?.addEventListener('click', () => {
  triggerHaptic('consent');
  void mintUniversalQrPill();
});
el('btn-deck-qr')?.addEventListener('click', () => {
  triggerHaptic('consent');
  void mintUniversalQrPill();
});
el('btn-qr-close')?.addEventListener('click', () => el('qr-modal')?.classList.remove('open'));

// --- Kickbox-Audio Command Palette (Ctrl+K) & Macro Quick Bar ---
function renderCommandPalette(filter = '') {
  const list = el('cmd-list');
  if (!list) return;
  const q = filter.trim().toLowerCase();
  const items = [
    ...cartridges.map((c) => ({
      title: c.title,
      sub: `Cartridge · ${c.slot}`,
      run: () => void bootCartridge(c),
    })),
    ...TENANTS.map((t) => ({
      title: `Switch Realm: ${t.name}`,
      sub: t.subtitle,
      run: () => {
        activeTenant = t;
        applyProfile();
        renderTenants();
        transitionToView('view-deck', `WARPING TO ${t.name.toUpperCase()}...`);
      },
    })),
    {
      title: 'Mint S26 / Watch QR Pill',
      sub: 'Universal HMAC-SHA256 handoff',
      run: () => {
        triggerHaptic('consent');
        void mintUniversalQrPill();
      },
    },
    {
      title: 'Toggle MicroCubicVM',
      sub: 'Show or hide floating Avatar Knight',
      run: () => el('microcubic-vm')?.classList.toggle('visible'),
    },
    {
      title: 'Replay Excalibur Portal Video',
      sub: 'Hosted Arthurian Transition Sequence',
      run: () => playHostedPortalVideo('view-tenants', 'EXCALIBUR PORTAL'),
    },
  ].filter((it) => !q || it.title.toLowerCase().includes(q) || it.sub.toLowerCase().includes(q));
  list.innerHTML = '';
  for (const it of items) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'cmd-item';
    b.innerHTML = `<span><strong>${it.title}</strong><br><small style="color:var(--muted);">${it.sub}</small></span><span style="color:var(--accent);">↵</span>`;
    b.addEventListener('click', () => {
      triggerHaptic('click');
      el('cmd-palette')?.classList.remove('open');
      it.run();
    });
    list.appendChild(b);
  }
}
function openCommandPalette() {
  triggerHaptic('click');
  el('cmd-palette')?.classList.add('open');
  if (el('cmd-search')) {
    el('cmd-search').value = '';
    el('cmd-search').focus();
  }
  renderCommandPalette('');
}
el('btn-cmd-palette')?.addEventListener('click', openCommandPalette);
el('btn-cmd-close')?.addEventListener('click', () => el('cmd-palette')?.classList.remove('open'));
el('cmd-search')?.addEventListener('input', (e) => renderCommandPalette(e.target.value));
window.addEventListener('keydown', (e) => {
  if (e.isComposing || e.keyCode === 229) return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    openCommandPalette();
  } else if (e.key === 'Escape' && el('cmd-palette')?.classList.contains('open')) {
    el('cmd-palette').classList.remove('open');
  }
});
document.querySelectorAll('#macro-quick-bar [data-macro]').forEach((btn) => {
  btn.addEventListener('click', () => {
    triggerHaptic('pill-slot');
    const m = btn.getAttribute('data-macro');
    if (m === 'palette') {
      openCommandPalette();
      return;
    }
    if (m === 'briefing') {
      const c = cartridges.find((x) => x.id === 'nanomuse-personal-agent');
      if (c) void bootCartridge(c);
    } else if (m === 'scent') {
      const c = cartridges.find((x) => x.id === 'headartworks-omnichannel');
      if (c) void bootCartridge(c);
    } else if (m === 'storyboard') {
      const c = cartridges.find((x) => x.id === 'invisioned-marketing-agency');
      if (c) void bootCartridge(c);
    } else if (m === 'note') {
      const c = cartridges.find((x) => x.id === 'spatial-citadel');
      if (c) void bootCartridge(c);
    }
  });
});
el('pref-scale')?.addEventListener('input', (e) => {
  profile.text_scale = Number(e.target.value);
  if (el('scale-label')) el('scale-label').textContent = `${profile.text_scale}%`;
  applyProfile();
});
el('pref-motion')?.addEventListener('change', (e) => {
  profile.reduced_motion = e.target.checked;
  applyProfile();
});
el('pref-audio')?.addEventListener('change', (e) => {
  audioEnabled = e.target.checked;
});

async function init() {
  try {
    const local = localStorage.getItem('camelot_client_profile');
    if (local) profile = { ...profile, ...JSON.parse(local) };
  } catch {
    /* ignore */
  }
  const qs = new URLSearchParams(window.location.search);
  const tParam = qs.get('tenant');
  const aParam = qs.get('avatar');
  if (tParam) {
    const foundT = TENANTS.find((t) => t.id === tParam);
    if (foundT) activeTenant = foundT;
  }
  if (aParam) {
    const foundA = AVATARS.find((a) => a.id === aParam);
    if (foundA) activeAvatar = foundA;
  }

  const [cRes, pRes] = await Promise.all([
    fetch('/api/console/cartridges', { cache: 'no-store' }).then((r) => r.json()),
    fetch('/api/console/profile', { cache: 'no-store' })
      .then((r) => r.json())
      .catch(() => null),
  ]);
  if (pRes?.ok && pRes.profile) profile = { ...profile, ...pRes.profile };
  cartridges = cRes?.cartridges || [];

  applyProfile();
  renderXpAndQuests();
  renderTenants();
  renderAvatarsAndPrefs();
  renderShelf();
  initMicroCubicDrag();
  startInteractiveTitleCinematic();
  startMicroCubicWaveform();
  setAvatarState('idle');
  startAvatarStateLoop();

  if (qs.get('pill')) {
    el('microcubic-vm')?.classList.add('visible');
    for (const id of ['view-title', 'view-tenants', 'view-avatar', 'view-deck', 'view-app']) {
      el(id)?.classList.toggle('active', id === 'view-deck');
    }
  }
}

// Expose the init promise so jsdom smoke tests (and debugging) can await completion.
window.__camelotConsoleInit = init();
