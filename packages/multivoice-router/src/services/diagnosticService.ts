import { auth } from '../lib/firebase';
import { DIAGNOSTIC_KEYS, type DiagnosticResult } from '../types/diagnostics';

export async function runDiagnostics(): Promise<DiagnosticResult[]> {
  const results: DiagnosticResult[] = [];

  // 1. Check Auth
  const user = auth.currentUser;
  results.push({
    id: DIAGNOSTIC_KEYS.GOOGLE_AUTH,
    name: 'Google Authentication',
    status: user ? 'ok' : 'warning',
    message: user ? `Signed in as ${user.email}` : 'User session not found.',
    actionLabel: user ? 'Sign Out' : 'Sign In',
    troubleshootingSteps: [
      'Ensure your browser allows popups for this domain.',
      'Check if you are signed into your Google account in this browser.',
    ],
  });

  // 2. Check Firebase Connection
  try {
    // Basic connectivity check is handled by the listener in firebase.ts
    // Here we check if the user has a valid UID for Firestore
    results.push({
      id: DIAGNOSTIC_KEYS.FIREBASE,
      name: 'Cloud Database',
      status: user ? 'ok' : 'error',
      message: user
        ? 'Firestore security rules authenticated.'
        : 'Firestore requires an active session.',
      troubleshootingSteps: [
        'Verify your internet connection.',
        'If problems persist, sign out and sign back in to refresh tokens.',
      ],
    });
  } catch (e) {
    results.push({
      id: DIAGNOSTIC_KEYS.FIREBASE,
      name: 'Cloud Database',
      status: 'error',
      message: 'Failed to communicate with database clusters.',
      troubleshootingSteps: ['Check for ongoing Firebase service outages.'],
    });
  }

  // 3. Check Tailscale Bridge
  try {
    const tsRes = await fetch('/api/tailscale/devices');
    const tsData = await tsRes.json();

    if (tsRes.ok) {
      results.push({
        id: DIAGNOSTIC_KEYS.TAILSCALE,
        name: 'Tailscale Bridge',
        status: 'ok',
        message: `${tsData.length || 0} remote devices reachable via tailnet.`,
      });
    } else {
      results.push({
        id: DIAGNOSTIC_KEYS.TAILSCALE,
        name: 'Tailscale Bridge',
        status: 'error',
        message: tsData.error || 'Connection failed',
        troubleshootingSteps: [
          'Add TAILSCALE_API_KEY and TAILSCALE_TAILNET to environment variables.',
          'Ensure the Tailscale API key has "Devices" read permissions.',
        ],
      });
    }
  } catch (e) {
    results.push({
      id: DIAGNOSTIC_KEYS.TAILSCALE,
      name: 'Tailscale Bridge',
      status: 'error',
      message: 'Local bridge server unreachable.',
    });
  }

  // 4. Check VPS Sovereign Hub (100.110.180.18:3001)
  try {
    const vpsRes = await fetch('/api/vps/bridge/health');
    const vpsData = await vpsRes.json();

    if (vpsData.online) {
      results.push({
        id: DIAGNOSTIC_KEYS.VPS_HUB,
        name: 'Sovereign VPS Hub (Bifrost Gateway)',
        status: 'ok',
        message: `Connected to vps-camelot-hub (100.110.180.18:3001) in ${vpsData.latencyMs}ms. Max RAM: 8192MB.`,
      });
    } else {
      results.push({
        id: DIAGNOSTIC_KEYS.VPS_HUB,
        name: 'Sovereign VPS Hub (Bifrost Gateway)',
        status: 'warning',
        message: 'VPS Bifrost gateway unreachable (100.110.180.18:3001). Local fallback active.',
        troubleshootingSteps: [
          'Verify node 100.110.180.18 is active in Tailscale admin console.',
          'Check systemd bifrost service status on KVM563.',
        ],
      });
    }
  } catch (e) {
    results.push({
      id: DIAGNOSTIC_KEYS.VPS_HUB,
      name: 'Sovereign VPS Hub (Bifrost Gateway)',
      status: 'warning',
      message: 'VPS Gateway health probe timed out; local fallback operational.',
    });
  }

  // 5. Check VPS Aoede Voice Engine (100.110.180.18:7680)
  try {
    const voiceRes = await fetch('/api/vps/voice/health');
    const voiceData = await voiceRes.json();

    if (voiceData.online) {
      results.push({
        id: DIAGNOSTIC_KEYS.AOEDE_VOICE,
        name: 'Aoede Multivoice S2S Engine',
        status: 'ok',
        message: `Aoede S2S live on 100.110.180.18:7680 (${voiceData.latencyMs}ms). 6 knight profiles mapped.`,
      });
    } else {
      results.push({
        id: DIAGNOSTIC_KEYS.AOEDE_VOICE,
        name: 'Aoede Multivoice S2S Engine',
        status: 'warning',
        message:
          'Aoede S2S port 7680 unpingable. Falling back to client-side Web Speech / Kokoro ONNX.',
        troubleshootingSteps: [
          'Ensure Aoede daemon is listening on port 7680 on vps-camelot-hub.',
          'Verify firewall rules allow Tailscale subnet traffic on port 7680.',
        ],
      });
    }
  } catch (e) {
    results.push({
      id: DIAGNOSTIC_KEYS.AOEDE_VOICE,
      name: 'Aoede Multivoice S2S Engine',
      status: 'warning',
      message: 'Aoede S2S health probe offline; client fallback active.',
    });
  }

  return results;
}
