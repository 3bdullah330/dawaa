import { DoseLog, Medication, UserAccount, UserSettings } from '../types';
import { formatDateYMD } from '../utils/scheduler';

const KEYS = {
  USERS: 'dawaa_users_v1',
  SESSION: 'dawaa_session_user_id_v1',
  MEDS: 'dawaa_medications_v1',
  LOGS: 'dawaa_dose_logs_v1',
  SCHEDULED_META: 'dawaa_scheduled_reminders_v1',
};

export const DEFAULT_SETTINGS: UserSettings = {
  remindersEnabled: true,
  soundId: 'medical',
  volume: 0.85,
  snoozeMinutes: 10,
  language: 'ar',
  theme: 'light',
  missedGraceMinutes: 30,
};

export async function hashPassword(password: string): Promise<string> {
  const salted = `dawaa_salt_2026::${password}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const data = new TextEncoder().encode(salted);
    const digest = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Fallback deterministic hash for non-secure contexts
  let hash = 0;
  for (let i = 0; i < salted.length; i++) {
    hash = (hash << 5) - hash + salted.charCodeAt(i);
    hash |= 0;
  }
  return `fb_${Math.abs(hash).toString(16)}`;
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Handle storage quota gracefully
  }
}

export function getUsers(): UserAccount[] {
  return readJson<UserAccount[]>(KEYS.USERS, []);
}

export function saveUsers(users: UserAccount[]): void {
  writeJson(KEYS.USERS, users);
}

export function getSessionUserId(): string | null {
  return localStorage.getItem(KEYS.SESSION);
}

export function setSessionUserId(userId: string | null): void {
  if (userId) {
    localStorage.setItem(KEYS.SESSION, userId);
  } else {
    localStorage.removeItem(KEYS.SESSION);
  }
}

export function getMedications(userId: string): Medication[] {
  const all = readJson<Medication[]>(KEYS.MEDS, []);
  return all.filter((m) => m.userId === userId);
}

export function saveMedication(med: Medication): void {
  const all = readJson<Medication[]>(KEYS.MEDS, []);
  const idx = all.findIndex((m) => m.id === med.id);
  if (idx >= 0) {
    all[idx] = med;
  } else {
    all.push(med);
  }
  writeJson(KEYS.MEDS, all);
}

export function deleteMedication(medId: string): void {
  const all = readJson<Medication[]>(KEYS.MEDS, []);
  writeJson(
    KEYS.MEDS,
    all.filter((m) => m.id !== medId)
  );
}

export function getDoseLogs(userId: string): Record<string, DoseLog> {
  const all = readJson<Record<string, DoseLog>>(KEYS.LOGS, {});
  const filtered: Record<string, DoseLog> = {};
  for (const [k, v] of Object.entries(all)) {
    if (v.userId === userId) {
      filtered[k] = v;
    }
  }
  return filtered;
}

export function saveDoseLog(log: DoseLog): void {
  const all = readJson<Record<string, DoseLog>>(KEYS.LOGS, {});
  all[log.doseKey] = log;
  writeJson(KEYS.LOGS, all);
}

export function deleteDoseLogsForMedication(medId: string): void {
  const all = readJson<Record<string, DoseLog>>(KEYS.LOGS, {});
  for (const key of Object.keys(all)) {
    if (all[key].medicationId === medId) {
      delete all[key];
    }
  }
  writeJson(KEYS.LOGS, all);
}

export function saveScheduledReminderMeta(entries: { doseKey: string; fireAt: string; medName: string }[]): void {
  writeJson(KEYS.SCHEDULED_META, entries);
}

export function getScheduledReminderMeta(): { doseKey: string; fireAt: string; medName: string }[] {
  return readJson(KEYS.SCHEDULED_META, []);
}

export function exportUserBackup(userId: string): string {
  const user = getUsers().find((u) => u.id === userId);
  const meds = getMedications(userId);
  const logs = getDoseLogs(userId);
  return JSON.stringify(
    {
      app: 'DAWAA',
      exportedAt: new Date().toISOString(),
      user: user ? { ...user, passwordHash: undefined } : null,
      medications: meds,
      doseLogs: logs,
    },
    null,
    2
  );
}

/**
 * Seeds starter sample medications for a newly registered user only if requested,
 * or creates a demo user if someone clicks "تجربة سريعة".
 */
export function createSampleMedications(userId: string): Medication[] {
  const today = formatDateYMD(new Date());
  const nowIso = new Date().toISOString();
  const samples: Medication[] = [
    {
      id: `med_${Date.now()}_1`,
      userId,
      name: 'فيتامين د3',
      dosage: '1000 وحدة دولية',
      quantity: 'كبسولة واحدة',
      instructions: 'بعد وجبة الإفطار مع كوب ماء',
      dosesPerDay: 1,
      startDate: today,
      schedule: {
        type: 'daily',
        times: ['08:00'],
        intervalDays: 1,
      },
      notes: 'للمساعدة في تقوية المناعة والعظام',
      color: '#2563EB',
      active: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: `med_${Date.now()}_2`,
      userId,
      name: 'أوغمنتين (مضاد حيوي)',
      dosage: '1000 ملغ',
      quantity: 'قرص واحد',
      instructions: 'مع بداية الوجبة لتجنب اضطراب المعدة',
      dosesPerDay: 3,
      startDate: today,
      schedule: {
        type: 'interval_hours',
        intervalHours: 8,
        firstDoseTime: '06:00',
      },
      notes: 'إكمال الكورس العلاجي بالكامل',
      color: '#0284C7',
      active: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: `med_${Date.now()}_3`,
      userId,
      name: 'أوميغا 3',
      dosage: '1000 ملغ',
      quantity: 'كبسولة واحدة',
      instructions: 'بعد العشاء',
      dosesPerDay: 1,
      startDate: today,
      schedule: {
        type: 'weekly',
        daysOfWeek: [0, 2, 4], // الأحد، الثلاثاء، الخميس
        perDayTimes: {
          0: ['21:00'],
          2: ['21:00'],
          4: ['21:00'],
        },
        intervalWeeks: 1,
      },
      notes: 'دعم صحة القلب',
      color: '#0D9488',
      active: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];
  samples.forEach(saveMedication);
  return samples;
}
