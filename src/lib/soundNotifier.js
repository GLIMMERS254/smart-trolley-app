// Web Audio API Synthesizer + Spoken Voice Announcement + Lock-Screen Wake Notification
// Delivers WhatsApp-style audio chime, spoken sender/message voice, vibration, and lock-screen wake.

export const NOTIFICATION_TONES = [
  { id: 'voice_chime', label: 'Chime + Voice Announcement (Default)' },
  { id: 'chime', label: 'Smart Chime Only' },
  { id: 'bell', label: 'Shop Counter Bell + Voice' },
  { id: 'urgent', label: 'Double Urgent Ping + Voice' },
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

// Unlock audio & speech synthesis on first user tap so incoming messages speak & chime immediately
export function primeNotificationAudio() {
  getAudioContext();
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.getVoices();
    } catch {
      // Ignore speech init errors
    }
  }
}

export function speakNotificationMessage(spokenText) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || !spokenText) return;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(String(spokenText).slice(0, 160));
    utterance.lang = 'en-KE';
    utterance.rate = 1.03;
    utterance.pitch = 1.05;
    utterance.volume = 1.0;
    window.speechSynthesis.speak(utterance);
  } catch {
    // Ignore speech synthesis errors on restricted webviews
  }
}

export function playNotificationTone(toneId = 'voice_chime', role = 'seller', spokenText = '') {
  if (toneId === 'mute') return;

  // Trigger WhatsApp-style double phone vibration
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate([220, 110, 220]);
    } catch {
      // Ignore vibration errors on desktop
    }
  }

  const ctx = getAudioContext();
  if (ctx) {
    const now = ctx.currentTime;

    const playBeep = (freq, startOffset, duration, type = 'sine', peakGain = 0.24) => {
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

    if (toneId === 'bell' || toneId === 'bell_voice') {
      playBeep(1318.5, 0, 0.25, 'triangle', 0.26);
      playBeep(1760.0, 0.13, 0.34, 'sine', 0.25);
    } else if (toneId === 'urgent') {
      playBeep(880, 0, 0.14, 'square', 0.14);
      playBeep(1174.66, 0.16, 0.14, 'square', 0.14);
      playBeep(1567.98, 0.32, 0.22, 'triangle', 0.22);
    } else if (role === 'seller') {
      playBeep(659.25, 0, 0.16, 'sine', 0.24);
      playBeep(987.77, 0.14, 0.28, 'sine', 0.25);
    } else {
      playBeep(523.25, 0, 0.16, 'sine', 0.24);
      playBeep(783.99, 0.14, 0.28, 'sine', 0.25);
    }
  }

  // Speak the sender & message aloud right after the chime
  if (toneId !== 'chime' && spokenText) {
    setTimeout(() => {
      speakNotificationMessage(spokenText);
    }, 420);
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

// Dispatches OS-level Service Worker Notification so locked/off phone screens light up like WhatsApp
export async function triggerSystemNotification(title, body, targetUrl = '/') {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  const options = {
    body,
    icon: '/favicon-192x192.png',
    badge: '/favicon-96x96.png',
    tag: `smart-trolley-msg-${Date.now()}`,
    renotify: true,
    requireInteraction: true,
    silent: false,
    vibrate: [250, 120, 250],
    data: { url: targetUrl }
  };

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title, options);
        return;
      }
    }
    const n = new Notification(title, options);
    n.onclick = () => {
      window.focus();
      n.close();
    };
    setTimeout(() => n.close(), 8000);
  } catch {
    // Ignore OS notification errors on restricted webviews
  }
}