import { NotificationSoundId } from '../types';

export const NOTIFICATION_SOUNDS: { id: NotificationSoundId; label: string; description: string }[] = [
  { id: 'medical', label: 'تنبيه طبي واضح', description: 'نغمة طبية نقية ومريحة للأذن' },
  { id: 'gentle', label: 'نغمة هادئة', description: 'رنين ناعم وتدريجي' },
  { id: 'classic', label: 'جرس كلاسيكي', description: 'صوت منبه تقليدي واضح' },
  { id: 'urgent', label: 'رنين قوي متكرر', description: 'تنبيه عالٍ للتأكد من عدم تفويت الجرعة' },
];

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

/**
 * Plays a synthesized audible alarm chime completely offline via Web Audio API.
 */
export function playReminderSound(soundId: NotificationSoundId = 'medical', volume: number = 0.8): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const safeVol = Math.max(0.05, Math.min(1, volume));
  const now = ctx.currentTime;

  const patterns: Record<NotificationSoundId, { freq: number; start: number; dur: number; type: OscillatorType }[]> = {
    medical: [
      { freq: 587.33, start: 0, dur: 0.18, type: 'sine' },     // D5
      { freq: 880.0, start: 0.2, dur: 0.22, type: 'sine' },    // A5
      { freq: 587.33, start: 0.55, dur: 0.18, type: 'sine' },  // D5
      { freq: 880.0, start: 0.75, dur: 0.3, type: 'sine' },    // A5
    ],
    gentle: [
      { freq: 440.0, start: 0, dur: 0.3, type: 'sine' },
      { freq: 554.37, start: 0.28, dur: 0.3, type: 'sine' },
      { freq: 659.25, start: 0.56, dur: 0.45, type: 'sine' },
    ],
    classic: [
      { freq: 783.99, start: 0, dur: 0.14, type: 'triangle' },
      { freq: 987.77, start: 0.16, dur: 0.14, type: 'triangle' },
      { freq: 783.99, start: 0.36, dur: 0.14, type: 'triangle' },
      { freq: 987.77, start: 0.52, dur: 0.25, type: 'triangle' },
    ],
    urgent: [
      { freq: 1046.5, start: 0, dur: 0.12, type: 'square' },
      { freq: 1046.5, start: 0.18, dur: 0.12, type: 'square' },
      { freq: 1046.5, start: 0.36, dur: 0.12, type: 'square' },
      { freq: 1318.5, start: 0.56, dur: 0.25, type: 'square' },
    ],
  };

  const notes = patterns[soundId] || patterns.medical;
  for (const n of notes) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = n.type;
    osc.frequency.setValueAtTime(n.freq, now + n.start);

    const peak = n.type === 'square' ? safeVol * 0.25 : safeVol * 0.45;
    gain.gain.setValueAtTime(0.001, now + n.start);
    gain.gain.exponentialRampToValueAtTime(peak, now + n.start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + n.start + n.dur);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + n.start);
    osc.stop(now + n.start + n.dur + 0.02);
  }
}
