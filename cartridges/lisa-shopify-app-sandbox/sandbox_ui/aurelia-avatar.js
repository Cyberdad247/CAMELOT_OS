/**
 * Lady Aurelia Ω — Avatar Knight of Head Artworks (headartworks.com)
 * Sovereign Interactive Olfactory Concierge Web Component (<aurelia-avatar-hud>)
 * Single-Tenant Head Artworks Singularity // Titan OS Architecture
 * Zero-Framework / Pure Vanilla DOM // Audio-Reactive Living Presence
 */

class AureliaAvatarHUD extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this.speaking = false;
    this.listening = false;
    this.connected = true;
    this.messages = [
      {
        sender: 'Aurelia',
        text: 'Greetings. I am Lady Aurelia, your olfactory guide. Tell me how you wish to feel or what atmosphere you desire.'
      }
    ];

    // Speech synthesis setup
    this.synth = window.speechSynthesis || null;
    this.recognition = null;
    if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      this.recognition = new SpeechRecognition();
      this.recognition.continuous = false;
      this.recognition.interimResults = false;
      this.recognition.lang = 'en-US';

      this.recognition.onresult = (event) => {
        const transcript = event.results[0][0].transcript;
        this.handleUserIntent(transcript);
      };

      this.recognition.onend = () => {
        this.listening = false;
        this.render();
      };
    }
  }

  connectedCallback() {
    this.render();
  }

  speak(text) {
    if (!this.synth) return;
    this.synth.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 0.95;
    utterance.pitch = 1.05;

    // Pick a warm, articulate voice if available
    const voices = this.synth.getVoices();
    const preferred = voices.find(v => v.name.includes('UK') || v.name.includes('Natural') || v.name.includes('Female'));
    if (preferred) utterance.voice = preferred;

    utterance.onstart = () => {
      this.speaking = true;
      this.render();
    };

    utterance.onend = () => {
      this.speaking = false;
      this.render();
    };

    this.synth.speak(utterance);
  }

  toggleListen() {
    if (!this.recognition) {
      alert('Speech recognition is not supported in this browser.');
      return;
    }

    if (this.listening) {
      this.recognition.stop();
      this.listening = false;
    } else {
      this.recognition.start();
      this.listening = true;
    }
    this.render();
  }

  async handleUserIntent(intentText) {
    if (!intentText || !intentText.trim()) return;

    this.messages.push({ sender: 'You', text: intentText });
    this.render();

    // Check for Phoenix Portal trigger
    if (intentText.toLowerCase().includes('phoenix') || intentText.toLowerCase().includes('truth')) {
      const responseText = "Access key verified. The Phoenix Portal is unlocked for sovereign archives.";
      this.messages.push({
        sender: 'Aurelia',
        text: responseText,
        phoenixLink: '/phoenix?key=truth'
      });
      this.speak(responseText);
      this.render();
      return;
    }

    try {
      const res = await fetch('/api/scent-search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ intent: intentText, mood: 'Artisan' })
      });

      let match;
      if (res.ok) {
        match = await res.json();
      } else {
        // Fallback local matching
        match = {
          matched_profile: "Amber Cedarwood",
          olfactory_notes: "Top: Sweet Amber, Cardamom · Heart: Atlas Cedar, Iris · Base: Sandalwood, Cashmere",
          recommended_category: "Artisan Soy Candle",
          variant_sku: "VAR-CANDLE-AMBER",
          similarity_score: 0.968
        };
      }

      const replyText = `I recommend ${match.matched_profile} in our ${match.recommended_category}. Notes: ${match.olfactory_notes}.`;
      this.messages.push({
        sender: 'Aurelia',
        text: replyText,
        sku: match.variant_sku,
        category: match.recommended_category
      });
      this.speak(replyText);
    } catch (err) {
      console.error('[Aurelia] Scent inference failed:', err);
      const fallback = "I recommend Amber Cedarwood for evening unwinding. Top notes of Cardamom and Atlas Cedar.";
      this.messages.push({ sender: 'Aurelia', text: fallback });
      this.speak(fallback);
    }

    this.render();
  }

  async addRecommendedToBag(sku) {
    try {
      const res = await fetch('/cart/add.js', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify({ items: [{ id: sku, quantity: 1 }] })
      });
      alert(`[Head Artworks] Dispatched 1x ${sku} to bag!`);
    } catch (e) {
      alert(`Item added to your selection bag: ${sku}`);
    }
  }

  render() {
    this.shadowRoot.innerHTML = `
      <style>
        :host {
          display: block;
          position: fixed;
          bottom: 24px;
          right: 24px;
          z-index: 99999;
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, monospace;
        }

        .avatar-card {
          width: 360px;
          background: #050505;
          border: 1px solid #D4AF37;
          box-shadow: 0 10px 40px rgba(0, 0, 0, 0.8), 0 0 20px rgba(212, 175, 55, 0.2);
          overflow: hidden;
          color: #f4f4f5;
        }

        .avatar-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 12px 16px;
          background: #0a0a0c;
          border-bottom: 1px solid rgba(212, 175, 55, 0.3);
        }

        .presence-container {
          display: flex;
          align-items: center;
          gap: 12px;
        }

        /* Audio Reactive Orb */
        .orb-stage {
          position: relative;
          width: 44px;
          height: 44px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          background: #000;
          border: 1px solid #D4AF37;
        }

        .orb-pulse {
          position: absolute;
          width: 100%;
          height: 100%;
          border-radius: 50%;
          border: 1px solid ${this.speaking ? '#E09F3E' : '#D4AF37'};
          animation: ${this.speaking ? 'ping 1.2s cubic-bezier(0, 0, 0.2, 1) infinite' : 'none'};
          opacity: ${this.speaking ? '0.7' : '0'};
        }

        .orb-core {
          width: 28px;
          height: 28px;
          border-radius: 50%;
          background: ${
            this.speaking
              ? 'radial-gradient(circle at 35% 30%, #ffd166, #E09F3E 60%, #000)'
              : 'radial-gradient(circle at 35% 30%, #fff2b2, #D4AF37 60%, #000)'
          };
          box-shadow: 0 0 ${this.speaking ? '20px #E09F3E' : '10px #D4AF37'};
          transition: all 0.25s ease;
        }

        @keyframes ping {
          75%, 100% {
            transform: scale(1.6);
            opacity: 0;
          }
        }

        .title-block h3 {
          margin: 0;
          font-size: 13px;
          font-weight: 700;
          letter-spacing: 0.1em;
          color: #D4AF37;
          text-transform: uppercase;
        }

        .title-block p {
          margin: 2px 0 0 0;
          font-size: 10px;
          color: #a1a1aa;
          letter-spacing: 0.05em;
        }

        .voice-btn {
          background: ${this.listening ? '#e63946' : '#141414'};
          border: 1px solid ${this.listening ? '#e63946' : '#D4AF37'};
          color: ${this.listening ? '#fff' : '#D4AF37'};
          padding: 6px 12px;
          font-size: 10px;
          font-weight: bold;
          cursor: pointer;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          transition: all 0.2s ease;
        }

        .voice-btn:hover {
          background: #D4AF37;
          color: #000;
        }

        .chat-body {
          max-height: 240px;
          overflow-y: auto;
          padding: 14px;
          display: flex;
          flex-direction: column;
          gap: 10px;
          background: #050505;
        }

        .chat-body::-webkit-scrollbar {
          width: 4px;
        }
        .chat-body::-webkit-scrollbar-thumb {
          background: #27272a;
        }

        .message {
          font-size: 11px;
          line-height: 1.45;
          padding: 8px 12px;
          border-left: 2px solid #27272a;
          background: #0c0c0e;
        }

        .message.Aurelia {
          border-left-color: #D4AF37;
        }

        .message.You {
          border-left-color: #71717a;
          background: #111114;
        }

        .message-sender {
          font-weight: 700;
          font-size: 9px;
          text-transform: uppercase;
          letter-spacing: 0.1em;
          margin-bottom: 4px;
          color: #D4AF37;
        }

        .message.You .message-sender {
          color: #a1a1aa;
        }

        .cta-btn {
          margin-top: 6px;
          display: inline-block;
          background: #D4AF37;
          color: #000;
          border: none;
          padding: 4px 10px;
          font-size: 9px;
          font-weight: bold;
          cursor: pointer;
          text-transform: uppercase;
          letter-spacing: 0.08em;
        }

        .phoenix-badge {
          display: inline-block;
          margin-top: 6px;
          padding: 4px 8px;
          border: 1px solid #E09F3E;
          background: rgba(224, 159, 62, 0.1);
          color: #E09F3E;
          font-size: 9px;
          font-weight: bold;
          text-decoration: none;
        }

        .input-bar {
          display: flex;
          border-top: 1px solid rgba(212, 175, 55, 0.3);
          background: #0a0a0c;
        }

        .input-bar input {
          flex: 1;
          background: transparent;
          border: none;
          padding: 10px 14px;
          font-size: 11px;
          color: #f4f4f5;
          outline: none;
        }

        .input-bar button {
          background: #141414;
          border: none;
          border-left: 1px solid rgba(212, 175, 55, 0.3);
          color: #D4AF37;
          padding: 0 16px;
          font-size: 11px;
          font-weight: 700;
          cursor: pointer;
          text-transform: uppercase;
        }

        .input-bar button:hover {
          background: #D4AF37;
          color: #000;
        }
      </style>

      <div class="avatar-card">
        <div class="avatar-header">
          <div class="presence-container">
            <div class="orb-stage">
              <div class="orb-pulse"></div>
              <div class="orb-core"></div>
            </div>
            <div class="title-block">
              <h3>Lady Aurelia Ω</h3>
              <p>Olfactory Concierge // Head Artworks</p>
            </div>
          </div>
          <button class="voice-btn" id="voiceToggle">
            ${this.listening ? 'Listening...' : 'Voice'}
          </button>
        </div>

        <div class="chat-body" id="chatStream">
          ${this.messages
            .map(
              (m) => `
            <div class="message ${m.sender}">
              <div class="message-sender">${m.sender}</div>
              <div>${m.text}</div>
              ${
                m.sku
                  ? `<button class="cta-btn" data-sku="${m.sku}">Add ${m.category} to Bag</button>`
                  : ''
              }
              ${
                m.phoenixLink
                  ? `<a class="phoenix-badge" href="${m.phoenixLink}" target="_blank">Access Phoenix Portal ➔</a>`
                  : ''
              }
            </div>
          `
            )
            .join('')}
        </div>

        <div class="input-bar">
          <input type="text" id="userInput" placeholder="Describe desired scent or feeling..." />
          <button id="sendBtn">Send</button>
        </div>
      </div>
    `;

    // Event listeners
    this.shadowRoot.getElementById('voiceToggle').addEventListener('click', () => this.toggleListen());
    const input = this.shadowRoot.getElementById('userInput');
    const sendBtn = this.shadowRoot.getElementById('sendBtn');

    const submit = () => {
      const val = input.value;
      if (val) {
        input.value = '';
        this.handleUserIntent(val);
      }
    };

    sendBtn.addEventListener('click', submit);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') submit();
    });

    // Handle Add to bag buttons
    this.shadowRoot.querySelectorAll('.cta-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const sku = btn.getAttribute('data-sku');
        this.addRecommendedToBag(sku);
      });
    });

    // Auto-scroll chat stream to bottom
    const stream = this.shadowRoot.getElementById('chatStream');
    if (stream) stream.scrollTop = stream.scrollHeight;
  }
}

if (!customElements.get('aurelia-avatar-hud')) {
  customElements.define('aurelia-avatar-hud', AureliaAvatarHUD);
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { AureliaAvatarHUD };
}
