import { getActiveSpeechLang, resolvedLang } from './i18n';
import { saveUserPreference } from './user-prefs';

export type AlertSoundId = 'voice' | 'chime' | 'radar' | 'bell' | 'siren' | 'engine';

export interface AlertSoundOption {
  id: AlertSoundId;
  label: string;
}

export const ALERT_SOUNDS: AlertSoundOption[] = [
  { id: 'voice', label: 'Voix (Haut-parleur)' },
  { id: 'chime', label: 'Carillon' },
  { id: 'radar', label: 'Radar' },
  { id: 'bell', label: 'Cloche' },
  { id: 'siren', label: 'Alerte' },
  { id: 'engine', label: 'Démarrage' },
];

export interface CarAlertConfig {
  enabled: boolean;
  sound: AlertSoundId;
}

export interface AlertCarInfo {
  brand?: string;
  model?: string;
  color?: string;
  plate?: string;
}

const STORAGE_KEY = 'autotrack_car_alerts';
const SILENT_WAV = 'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';
let audioCtx: AudioContext | null = null;
let sharedTtsAudio: HTMLAudioElement | null = null;
let audioUnlocked = false;
let alarmInterval: ReturnType<typeof setInterval> | null = null;
let alarmTimeout: ReturnType<typeof setTimeout> | null = null;

function getSharedTtsAudio(): HTMLAudioElement | null {
  if (typeof window === 'undefined') return null;
  if (!sharedTtsAudio) {
    sharedTtsAudio = new Audio();
    sharedTtsAudio.preload = 'auto';
  }
  return sharedTtsAudio;
}

export function unlockWebAudio(): void {
  if (audioUnlocked || typeof window === 'undefined') return;
  audioUnlocked = true;

  const ctx = getAudioContext();
  if (ctx && ctx.state === 'suspended') {
    void ctx.resume().catch(() => {});
  }

  const audio = getSharedTtsAudio();
  if (audio && !audio.src) {
    audio.src = SILENT_WAV;
    audio.volume = 0;
    void audio
      .play()
      .then(() => {
        audio.pause();
        audio.currentTime = 0;
        audio.volume = 1;
      })
      .catch(() => {
        audioUnlocked = false;
      });
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('pointerdown', unlockWebAudio, { passive: true });
  window.addEventListener('keydown', unlockWebAudio, { passive: true });
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || (window as any).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  return audioCtx;
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startOffset: number,
  duration: number,
  type: OscillatorType = 'sine',
  gainPeak = 0.35,
  endFreq?: number,
) {
  const now = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (endFreq) {
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
  }
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

function getSystemLang(): string {
  return getActiveSpeechLang();
}

function formatSpeechText(car?: AlertCarInfo, lang = getSystemLang()): string {
  const name = [car?.brand, car?.model].filter(Boolean).join(' ').trim() || 'vehicle';
  const digits = (car?.plate || '').replace(/\D/g, '');
  const last2 = digits.slice(-2);
  const label = last2 ? `${name} ${last2}` : name;

  const baseLang = lang.slice(0, 2).toLowerCase();
  if (baseLang === 'fr') return `${label} commence à rouler`;
  if (baseLang === 'ar') return `${label} بدأت تتحرك`;
  return `${label} start moving`;
}

function speakWithBrowserFallback(text: string, sysLang: string, baseLang: string): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    const synth = window.speechSynthesis;
    const doSpeak = () => {
      const utter = new SpeechSynthesisUtterance(text);
      const voices = synth.getVoices?.() || [];
      const matchedVoice = voices.find((v) =>
        v.lang?.toLowerCase().startsWith(baseLang),
      );
      if (matchedVoice) {
        utter.voice = matchedVoice;
      }
      utter.lang = matchedVoice?.lang || sysLang;
      utter.rate = 0.95;
      utter.pitch = 1;
      utter.volume = 1;
      synth.speak(utter);
    };

    if (synth.speaking || synth.pending) {
      synth.cancel();
      setTimeout(doSpeak, 60);
    } else {
      doSpeak();
    }
  } catch {
    // ignore speech synthesis errors
  }
}

function speakCarAlert(car?: AlertCarInfo): void {
  if (typeof window === 'undefined') return;
  const sysLang = getSystemLang();
  const baseLang = resolvedLang.value || sysLang.slice(0, 2).toLowerCase();
  const text = formatSpeechText(car, sysLang);

  const apiBase =
    import.meta.env.VITE_API_BASE_URL || 'https://gps-tracker-app-9nms.onrender.com';
  const ttsUrl = `${apiBase.replace(/\/+$/, '')}/health/tts?lang=${encodeURIComponent(baseLang)}&text=${encodeURIComponent(text)}`;

  try {
    const audio = getSharedTtsAudio() || new Audio();
    audio.pause();
    audio.src = ttsUrl;
    audio.currentTime = 0;
    audio.volume = 1;
    void audio.play().catch(() => {
      speakWithBrowserFallback(text, sysLang, baseLang);
    });
  } catch {
    speakWithBrowserFallback(text, sysLang, baseLang);
  }
}

export async function playAlertSound(
  sound: AlertSoundId = 'chime',
  car?: AlertCarInfo,
): Promise<void> {
  unlockWebAudio();
  const ctx = getAudioContext();
  if (ctx) {
    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        // continue to speech even if AudioContext resume fails
      }
    }

    switch (sound) {
      case 'voice':
        playTone(ctx, 523.25, 0, 0.14, 'sine', 0.3);
        playTone(ctx, 783.99, 0.12, 0.2, 'sine', 0.34);
        break;
      case 'radar':
        playTone(ctx, 1180, 0, 0.12, 'sine', 0.32);
        playTone(ctx, 1180, 0.18, 0.12, 'sine', 0.32);
        playTone(ctx, 1480, 0.36, 0.22, 'sine', 0.36);
        break;
      case 'bell':
        playTone(ctx, 880, 0, 0.35, 'triangle', 0.36);
        playTone(ctx, 1320, 0.06, 0.35, 'sine', 0.24);
        break;
      case 'siren':
        playTone(ctx, 740, 0, 0.18, 'square', 0.18, 980);
        playTone(ctx, 740, 0.24, 0.18, 'square', 0.18, 980);
        break;
      case 'engine':
        playTone(ctx, 140, 0, 0.28, 'sawtooth', 0.16, 320);
        playTone(ctx, 523.25, 0.26, 0.22, 'triangle', 0.28);
        break;
      case 'chime':
      default:
        playTone(ctx, 523.25, 0, 0.18, 'sine', 0.32);
        playTone(ctx, 783.99, 0.15, 0.28, 'sine', 0.36);
        break;
    }
  }

  // Speak car details right after the alert notification sound finishes
  if (car) {
    setTimeout(() => {
      speakCarAlert(car);
    }, 650);
  }
}

export function stopAlertAlarm(): void {
  if (alarmInterval) {
    clearInterval(alarmInterval);
    alarmInterval = null;
  }
  if (alarmTimeout) {
    clearTimeout(alarmTimeout);
    alarmTimeout = null;
  }
  if (sharedTtsAudio) {
    try {
      sharedTtsAudio.pause();
      sharedTtsAudio.currentTime = 0;
    } catch {
      // ignore
    }
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
}

export function startAlertAlarm(
  sound: AlertSoundId = 'chime',
  _durationMs = 10000,
  car?: AlertCarInfo,
): void {
  stopAlertAlarm();
  void playAlertSound(sound, car);
}

export function loadCarAlerts(): Record<string, CarAlertConfig> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function getCarAlertConfig(carId: string): CarAlertConfig {
  const all = loadCarAlerts();
  return all[carId] || { enabled: false, sound: 'voice' };
}

export function saveCarAlertConfig(carId: string, cfg: CarAlertConfig): void {
  const all = loadCarAlerts();
  all[carId] = cfg;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
  } catch {
    // ignore storage quota errors
  }
  saveUserPreference({ carAlerts: all });
}
