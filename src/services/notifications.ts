import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { ScheduledDose, UserSettings } from '../types';
import { formatTimeArabic } from '../utils/scheduler';
import { saveScheduledReminderMeta } from './storage';
import { playReminderSound } from './sound';

export type PermissionState = 'granted' | 'denied' | 'default' | 'unsupported';

export interface NotificationPlatformInfo {
  isNative: boolean;
  platform: string;
  permission: PermissionState;
  supportsClosedAppAlarms: boolean;
  supportsActionButtons: boolean;
}

function hashToPositiveInt(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) - hash + str.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash) % 2000000000 || 1;
}

export async function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return null;
  try {
    return await navigator.serviceWorker.register('./sw.js');
  } catch {
    return null;
  }
}

export async function getNotificationPlatformInfo(): Promise<NotificationPlatformInfo> {
  const isNative = Capacitor.isNativePlatform();
  const platform = Capacitor.getPlatform();

  if (isNative) {
    try {
      const check = await LocalNotifications.checkPermissions();
      const permission: PermissionState =
        check.display === 'granted'
          ? 'granted'
          : check.display === 'denied'
          ? 'denied'
          : 'default';
      return {
        isNative: true,
        platform,
        permission,
        supportsClosedAppAlarms: true,
        supportsActionButtons: true,
      };
    } catch {
      return {
        isNative: true,
        platform,
        permission: 'default',
        supportsClosedAppAlarms: true,
        supportsActionButtons: true,
      };
    }
  }

  if (typeof window === 'undefined' || !('Notification' in window)) {
    return {
      isNative: false,
      platform: 'web',
      permission: 'unsupported',
      supportsClosedAppAlarms: false,
      supportsActionButtons: false,
    };
  }

  return {
    isNative: false,
    platform: 'web',
    permission: Notification.permission as PermissionState,
    supportsClosedAppAlarms: false,
    supportsActionButtons: 'serviceWorker' in navigator,
  };
}

export async function requestNotificationPermission(): Promise<PermissionState> {
  if (Capacitor.isNativePlatform()) {
    try {
      const res = await LocalNotifications.requestPermissions();
      // Create high-importance Android channel for lock-screen + audible alarms
      if (Capacitor.getPlatform() === 'android') {
        await LocalNotifications.createChannel({
          id: 'dawaa_alarms',
          name: 'تنبيهات الأدوية (دواء)',
          description: 'تنبيهات صوتية لمواعيد الأدوية حتى عند إغلاق الهاتف',
          importance: 5,
          visibility: 1,
          vibration: true,
          lights: true,
        }).catch(() => {});
      }
      await LocalNotifications.registerActionTypes({
        types: [
          {
            id: 'DAWAA_DOSE_ACTIONS',
            actions: [
              { id: 'taken', title: 'تم التناول' },
              { id: 'snooze', title: 'غفوة' },
            ],
          },
        ],
      });
      return res.display === 'granted' ? 'granted' : 'denied';
    } catch {
      return 'denied';
    }
  }

  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  const result = await Notification.requestPermission();
  return result as PermissionState;
}

/**
 * Syncs upcoming medication doses into local scheduled notifications.
 * - On Native (Capacitor Android/iOS): schedules OS-level local notifications (work when app is closed, on lock screen, and across reboots via OS alarm manager).
 * - On Web: stores the schedule metadata for the active runtime scheduler & prevents duplicates.
 */
export async function syncScheduledNotifications(
  upcomingDoses: ScheduledDose[],
  settings: UserSettings
): Promise<number> {
  if (!settings.remindersEnabled) {
    saveScheduledReminderMeta([]);
    if (Capacitor.isNativePlatform()) {
      try {
        const pending = await LocalNotifications.getPending();
        if (pending.notifications.length > 0) {
          await LocalNotifications.cancel({ notifications: pending.notifications });
        }
      } catch {
        // ignore
      }
    }
    return 0;
  }

  const now = Date.now();
  // Deduplicate by doseKey and cap at 60 upcoming reminders (iOS local notification limit is 64)
  const seen = new Set<string>();
  const futureDoses: { dose: ScheduledDose; fireAt: Date }[] = [];

  for (const dose of upcomingDoses) {
    if (seen.has(dose.doseKey)) continue;
    seen.add(dose.doseKey);
    const fireAt =
      dose.status === 'snoozed' && dose.log?.snoozedUntil
        ? new Date(dose.log.snoozedUntil)
        : dose.scheduledDateObj;
    if (fireAt.getTime() > now) {
      futureDoses.push({ dose, fireAt });
    }
    if (futureDoses.length >= 60) break;
  }

  saveScheduledReminderMeta(
    futureDoses.map((f) => ({
      doseKey: f.dose.doseKey,
      fireAt: f.fireAt.toISOString(),
      medName: f.dose.medication.name,
    }))
  );

  if (Capacitor.isNativePlatform()) {
    try {
      const pending = await LocalNotifications.getPending();
      if (pending.notifications.length > 0) {
        await LocalNotifications.cancel({ notifications: pending.notifications });
      }
      if (futureDoses.length > 0) {
        await LocalNotifications.schedule({
          notifications: futureDoses.map(({ dose, fireAt }) => ({
            id: hashToPositiveInt(dose.doseKey),
            title: `موعد الدواء: ${dose.medication.name}`,
            body: `الجرعة: ${dose.medication.dosage} (${dose.medication.quantity}) — الساعة ${formatTimeArabic(dose.scheduledTime)}`,
            schedule: { at: fireAt, allowWhileIdle: true },
            channelId: 'dawaa_alarms',
            actionTypeId: 'DAWAA_DOSE_ACTIONS',
            extra: {
              doseKey: dose.doseKey,
              medicationId: dose.medication.id,
              scheduledIso: dose.scheduledIso,
            },
          })),
        });
      }
    } catch {
      // Native scheduling failed (e.g. permission denied)
    }
  }

  return futureDoses.length;
}

/**
 * Triggers an immediate audible + visual notification (used when a dose becomes due or during "Test Reminder").
 */
export async function fireImmediateReminder(
  dose: {
    doseKey: string;
    medicationId: string;
    medicationName: string;
    dosage: string;
    quantity: string;
    scheduledTime: string;
    scheduledIso: string;
  },
  settings: UserSettings
): Promise<void> {
  // 1. Always play audible chime via Web Audio API
  playReminderSound(settings.soundId, settings.volume);

  // 2. Show OS/Browser notification with action buttons when permitted
  const title = `حان موعد الدواء: ${dose.medicationName}`;
  const body = `الجرعة: ${dose.dosage} (${dose.quantity}) • الساعة ${formatTimeArabic(dose.scheduledTime)}`;

  if (Capacitor.isNativePlatform()) {
    try {
      await LocalNotifications.schedule({
        notifications: [
          {
            id: hashToPositiveInt(dose.doseKey + '_now'),
            title,
            body,
            schedule: { at: new Date(Date.now() + 500), allowWhileIdle: true },
            actionTypeId: 'DAWAA_DOSE_ACTIONS',
            extra: {
              doseKey: dose.doseKey,
              medicationId: dose.medicationId,
              scheduledIso: dose.scheduledIso,
            },
          },
        ],
      });
    } catch {
      // ignore
    }
    return;
  }

  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg && 'showNotification' in reg) {
      await reg.showNotification(title, {
        body,
        icon: './favicon.svg',
        badge: './favicon.svg',
        tag: dose.doseKey,
        requireInteraction: true,
        dir: 'rtl',
        lang: 'ar',
        data: {
          doseKey: dose.doseKey,
          medicationId: dose.medicationId,
          scheduledIso: dose.scheduledIso,
        },
        actions: [
          { action: 'taken', title: '✓ تم التناول' },
          { action: 'snooze', title: `⏰ غفوة (${settings.snoozeMinutes} د)` },
        ],
      } as NotificationOptions);
      return;
    }
  } catch {
    // Fallback to standard Notification API
  }

  try {
    new Notification(title, {
      body,
      icon: './favicon.svg',
      tag: dose.doseKey,
      dir: 'rtl',
      lang: 'ar',
    });
  } catch {
    // ignore
  }
}
