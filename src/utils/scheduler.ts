import { DoseLog, DoseStatus, Medication, ScheduledDose } from '../types';

export const ARABIC_DAYS = [
  { index: 6, short: 'سبت', full: 'السبت' },
  { index: 0, short: 'أحد', full: 'الأحد' },
  { index: 1, short: 'إثنين', full: 'الإثنين' },
  { index: 2, short: 'ثلاثاء', full: 'الثلاثاء' },
  { index: 3, short: 'أربعاء', full: 'الأربعاء' },
  { index: 4, short: 'خميس', full: 'الخميس' },
  { index: 5, short: 'جمعة', full: 'الجمعة' },
];

export const ARABIC_MONTHS = [
  'يناير',
  'فبراير',
  'مارس',
  'أبريل',
  'مايو',
  'يونيو',
  'يوليو',
  'أغسطس',
  'سبتمبر',
  'أكتوبر',
  'نوفمبر',
  'ديسمبر',
];

export function formatDateYMD(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseYMD(ymd: string): Date {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 0, 0, 0, 0);
}

export function addDays(date: Date, days: number): Date {
  const result = new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
  return result;
}

export function diffDays(a: Date, b: Date): number {
  const utcA = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
  const utcB = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.floor((utcB - utcA) / (1000 * 60 * 60 * 24));
}

export function daysInMonth(year: number, monthZeroIndexed: number): number {
  return new Date(year, monthZeroIndexed + 1, 0).getDate();
}

export function formatTimeArabic(timeHHMM: string): string {
  const [hStr, mStr] = timeHHMM.split(':');
  const h = Number(hStr);
  const m = String(Number(mStr || 0)).padStart(2, '0');
  const period = h >= 12 ? 'م' : 'ص';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${m} ${period}`;
}

export function formatArabicDateFull(date: Date): string {
  const dayObj = ARABIC_DAYS.find((d) => d.index === date.getDay());
  const dayName = dayObj ? dayObj.full : '';
  return `${dayName}، ${date.getDate()} ${ARABIC_MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

export function makeDoseKey(medicationId: string, ymd: string, timeHHMM: string): string {
  return `${medicationId}__${ymd}__${timeHHMM}`;
}

function normalizeTimes(times: string[]): string[] {
  const valid = times
    .map((t) => t.trim())
    .filter((t) => /^\d{2}:\d{2}$/.test(t));
  return Array.from(new Set(valid)).sort();
}

/**
 * Generates all scheduled doses for a single medication on a specific target date (YYYY-MM-DD).
 * Handles Daily (with intervalDays), Weekly (with perDayTimes & intervalWeeks),
 * Monthly (with specific days, first/last day, month-length clamping, perDateTimes, intervalMonths),
 * and Every-N-Hours (with exact rollover across days, zero duplicates).
 */
export function getMedicationTimesForDate(med: Medication, targetYMD: string): string[] {
  if (!med.active) return [];
  if (targetYMD < med.startDate) return [];
  if (med.endDate && targetYMD > med.endDate) return [];

  const start = parseYMD(med.startDate);
  const target = parseYMD(targetYMD);
  const dayDiff = diffDays(start, target);
  if (dayDiff < 0) return [];

  const sched = med.schedule;

  if (sched.type === 'daily') {
    const interval = Math.max(1, Math.floor(sched.intervalDays || 1));
    if (dayDiff % interval !== 0) return [];
    return normalizeTimes(sched.times);
  }

  if (sched.type === 'weekly') {
    const dow = target.getDay();
    if (!sched.daysOfWeek.includes(dow)) return [];

    const intervalWeeks = Math.max(1, Math.floor(sched.intervalWeeks || 1));
    if (intervalWeeks > 1) {
      // Align week numbers starting from Saturday (Arabic week start)
      const startSatOffset = (start.getDay() + 1) % 7;
      const targetSatOffset = (target.getDay() + 1) % 7;
      const startWeekStart = addDays(start, -startSatOffset);
      const targetWeekStart = addDays(target, -targetSatOffset);
      const weeksBetween = Math.floor(diffDays(startWeekStart, targetWeekStart) / 7);
      if (weeksBetween < 0 || weeksBetween % intervalWeeks !== 0) return [];
    }

    const dayTimes = sched.perDayTimes?.[dow] || [];
    return normalizeTimes(dayTimes);
  }

  if (sched.type === 'monthly') {
    const intervalMonths = Math.max(1, Math.floor(sched.intervalMonths || 1));
    const monthsBetween =
      (target.getFullYear() - start.getFullYear()) * 12 +
      (target.getMonth() - start.getMonth());
    if (monthsBetween < 0 || monthsBetween % intervalMonths !== 0) return [];

    const maxDay = daysInMonth(target.getFullYear(), target.getMonth());
    const targetDay = target.getDate();
    const collectedTimes: string[] = [];

    // Check explicit daysOfMonth (clamping 29/30/31 to maxDay for shorter months)
    for (const rawDay of sched.daysOfMonth) {
      const effectiveDay = Math.min(rawDay, maxDay);
      if (effectiveDay === targetDay) {
        const specific = sched.perDateTimes?.[String(rawDay)];
        collectedTimes.push(...(specific && specific.length > 0 ? specific : sched.times));
      }
    }

    // Check includeFirstDay
    if (sched.includeFirstDay && targetDay === 1) {
      const specific = sched.perDateTimes?.['1'];
      collectedTimes.push(...(specific && specific.length > 0 ? specific : sched.times));
    }

    // Check includeLastDay
    if (sched.includeLastDay && targetDay === maxDay) {
      const specific = sched.perDateTimes?.['last'];
      collectedTimes.push(...(specific && specific.length > 0 ? specific : sched.times));
    }

    return normalizeTimes(collectedTimes);
  }

  if (sched.type === 'interval_hours') {
    const intervalHours = Math.max(1, Math.min(24, Number(sched.intervalHours) || 8));
    const [firstH, firstM] = (sched.firstDoseTime || '08:00').split(':').map(Number);
    const startTs = new Date(
      start.getFullYear(),
      start.getMonth(),
      start.getDate(),
      firstH || 0,
      firstM || 0,
      0,
      0
    ).getTime();

    const dayStartTs = new Date(
      target.getFullYear(),
      target.getMonth(),
      target.getDate(),
      0,
      0,
      0,
      0
    ).getTime();
    const dayEndTs = dayStartTs + 24 * 60 * 60 * 1000;
    const stepMs = intervalHours * 60 * 60 * 1000;

    let firstIdx = 0;
    if (dayStartTs > startTs) {
      firstIdx = Math.ceil((dayStartTs - startTs) / stepMs);
    }

    const times: string[] = [];
    for (let idx = firstIdx; ; idx++) {
      const doseTs = startTs + idx * stepMs;
      if (doseTs >= dayEndTs) break;
      if (doseTs >= dayStartTs) {
        const d = new Date(doseTs);
        const hh = String(d.getHours()).padStart(2, '0');
        const mm = String(d.getMinutes()).padStart(2, '0');
        times.push(`${hh}:${mm}`);
      }
    }
    return normalizeTimes(times);
  }

  return [];
}

/**
 * Generates full ScheduledDose objects for a given date across all medications,
 * merging with DoseLog records and computing accurate statuses (taken / snoozed / missed / upcoming).
 */
export function getScheduledDosesForDate(
  medications: Medication[],
  logsByKey: Record<string, DoseLog>,
  targetYMD: string,
  now: Date = new Date(),
  missedGraceMinutes: number = 30
): ScheduledDose[] {
  const doses: ScheduledDose[] = [];
  const seenKeys = new Set<string>();

  for (const med of medications) {
    const times = getMedicationTimesForDate(med, targetYMD);
    for (const timeHHMM of times) {
      const doseKey = makeDoseKey(med.id, targetYMD, timeHHMM);
      if (seenKeys.has(doseKey)) continue;
      seenKeys.add(doseKey);

      const [h, m] = timeHHMM.split(':').map(Number);
      const baseDate = parseYMD(targetYMD);
      const scheduledDateObj = new Date(
        baseDate.getFullYear(),
        baseDate.getMonth(),
        baseDate.getDate(),
        h,
        m,
        0,
        0
      );
      const scheduledIso = scheduledDateObj.toISOString();
      const log = logsByKey[doseKey];

      let status: DoseStatus = 'upcoming';
      if (log?.status === 'taken') {
        status = 'taken';
      } else if (log?.status === 'missed') {
        status = 'missed';
      } else if (log?.status === 'snoozed' && log.snoozedUntil) {
        const snoozeTime = new Date(log.snoozedUntil).getTime();
        if (now.getTime() < snoozeTime + missedGraceMinutes * 60 * 1000) {
          status = 'snoozed';
        } else {
          status = 'missed';
        }
      } else {
        const graceEnd = scheduledDateObj.getTime() + missedGraceMinutes * 60 * 1000;
        if (now.getTime() > graceEnd) {
          status = 'missed';
        } else {
          status = 'upcoming';
        }
      }

      doses.push({
        doseKey,
        medication: med,
        scheduledDate: targetYMD,
        scheduledTime: timeHHMM,
        scheduledDateObj,
        scheduledIso,
        status,
        log,
      });
    }
  }

  return doses.sort((a, b) => a.scheduledDateObj.getTime() - b.scheduledDateObj.getTime());
}

/**
 * Generates upcoming doses across the next N days (for notification scheduling & dashboard).
 */
export function getUpcomingDoses(
  medications: Medication[],
  logsByKey: Record<string, DoseLog>,
  daysAhead: number = 14,
  now: Date = new Date()
): ScheduledDose[] {
  const results: ScheduledDose[] = [];
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  for (let i = 0; i < daysAhead; i++) {
    const d = addDays(today, i);
    const ymd = formatDateYMD(d);
    const dayDoses = getScheduledDosesForDate(medications, logsByKey, ymd, now);
    for (const dose of dayDoses) {
      if (dose.status === 'upcoming' || dose.status === 'snoozed') {
        results.push(dose);
      }
    }
  }

  return results.sort((a, b) => a.scheduledDateObj.getTime() - b.scheduledDateObj.getTime());
}

/**
 * Produces a human-readable Arabic summary of any medication schedule.
 */
export function describeScheduleArabic(med: Medication): string {
  const s = med.schedule;
  if (s.type === 'daily') {
    const freq =
      s.intervalDays === 1
        ? 'يومياً'
        : s.intervalDays === 2
        ? 'كل يومين'
        : `كل ${s.intervalDays} أيام`;
    const timesStr = s.times.map(formatTimeArabic).join('، ');
    return `${freq} — ${timesStr || 'لم يُحدد وقت'}`;
  }
  if (s.type === 'weekly') {
    const dayNames = ARABIC_DAYS.filter((d) => s.daysOfWeek.includes(d.index))
      .map((d) => d.full)
      .join('، ');
    const freq =
      s.intervalWeeks === 1
        ? 'أسبوعياً'
        : s.intervalWeeks === 2
        ? 'كل أسبوعين'
        : `كل ${s.intervalWeeks} أسابيع`;
    return `${freq} (${dayNames || 'لا توجد أيام'})`;
  }
  if (s.type === 'monthly') {
    const parts: string[] = [];
    if (s.includeFirstDay) parts.push('أول الشهر');
    if (s.daysOfMonth.length > 0) parts.push(`أيام ${s.daysOfMonth.join('، ')}`);
    if (s.includeLastDay) parts.push('آخر الشهر');
    const freq =
      s.intervalMonths === 1
        ? 'شهرياً'
        : s.intervalMonths === 2
        ? 'كل شهرين'
        : `كل ${s.intervalMonths} أشهر`;
    return `${freq} (${parts.join(' + ') || 'لم يُحدد يوم'})`;
  }
  if (s.type === 'interval_hours') {
    return `كل ${s.intervalHours} ساعات — يبدأ ${formatTimeArabic(s.firstDoseTime)}`;
  }
  return '';
}
