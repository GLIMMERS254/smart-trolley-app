// Web Audio API Synthesizer + Browser Desktop/Mobile Notification Helper
// Generates distinct notification tones without external MP3 dependencies.

export const NOTIFICATION_TONES = [
  { id: 'chime', label: 'Smart Chime (Default)' },
  { id: 'bell', label: 'Shop Counter Bell' },
  { id: 'urgent', label: 'Double Urgent Ping' },
  { id: 'mute', label: 'Silent / Mute' }
];

let sharedAudioCtx = null;

function getAudioContext() {
  if (typeof window === 'undefined') return null;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

export function primeNotificationAudio() {
  getAudioContext();
}

export function playNotificationTone(toneId = 'chime', role = 'seller') {
  if (toneId === 'mute') return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;

  const playBeep = (freq, startOffset, duration, type = 'sine', peakGain = 0.22) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now + startOffset);

    gain.gain.setValueAtTime(0.0001, now + startOffset);
    gain.gain.exponentialRampToValueAtTime(peakGain, now + startOffset + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + startOffset);
    osc.stop(now + startOffset + duration + 0.02);
  };

  if (toneId === 'bell') {
    playBeep(1318.5, 0, 0.28, 'triangle', 0.25);
    playBeep(1760.0, 0.14, 0.38, 'sine', 0.24);
    return;
  }

  if (toneId === 'urgent') {
    playBeep(880, 0, 0.14, 'square', 0.12);
    playBeep(1174.66, 0.16, 0.14, 'square', 0.12);
    playBeep(1567.98, 0.32, 0.24, 'triangle', 0.2);
    return;
  }

  if (role === 'seller') {
    playBeep(659.25, 0, 0.18, 'sine', 0.22);
    playBeep(987.77, 0.15, 0.32, 'sine', 0.24);
  } else {
    playBeep(523.25, 0, 0.18, 'sine', 0.22);
    playBeep(783.99, 0.15, 0.32, 'sine', 0.24);
  }
}

export async function requestSystemNotificationPermission() {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  if (Notification.permission === 'granted') return 'granted';
  if (Notification.permission !== 'denied') {
    try {
      return await Notification.requestPermission();
    } catch {
      return 'denied';
    }
  }
  return Notification.permission;
}

export function triggerSystemNotification(title, body) {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;
  try {
    const n = new Notification(title, {
      body,
      icon: '/favicon-192x192.png',
      tag: 'smart-trolley-live-msg'
    });
    setTimeout(() => n.close(), 6000);
  } catch {
    // Ignore OS notification errors
  }
}