import { Medication } from '../types';
import { describeScheduleArabic, parseYMD } from './scheduler';

const ICS_WEEKDAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function formatICSDateLocal(date: Date, hhmm: string): string {
  const [h, m] = hhmm.split(':').map(Number);
  return `${date.getFullYear()}${pad2(date.getMonth() + 1)}${pad2(date.getDate())}T${pad2(h || 0)}${pad2(m || 0)}00`;
}

function formatICSUntil(ymd: string): string {
  const d = parseYMD(ymd);
  return `${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}T235959`;
}

function escapeICS(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
}

function buildVEvent(
  uid: string,
  med: Medication,
  dtStart: string,
  rrule: string
): string {
  const summary = escapeICS(`💊 موعد دواء: ${med.name} (${med.dosage})`);
  const desc = escapeICS(
    `الكمية: ${med.quantity}\nالتعليمات: ${med.instructions || 'حسب إرشادات الطبيب'}\nالجدول: ${describeScheduleArabic(med)}${med.notes ? `\nملاحظات: ${med.notes}` : ''}`
  );
  return [
    'BEGIN:VEVENT',
    `UID:${uid}@dawaa.app`,
    `DTSTAMP:${formatICSDateLocal(new Date(), '00:00')}`,
    `DTSTART:${dtStart}`,
    `DURATION:PT10M`,
    `RRULE:${rrule}`,
    `SUMMARY:${summary}`,
    `DESCRIPTION:${desc}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${summary}`,
    'TRIGGER:PT0M',
    'END:VALARM',
    'END:VEVENT',
  ].join('\r\n');
}

/**
 * Generates an RFC 5545 .ics calendar file with native VALARM reminders
 * that fire on iPhone (Apple Calendar) and Android (Google Calendar)
 * even when the browser/app is completely closed or the phone is locked.
 */
export function generateMedicationsICS(medications: Medication[]): string {
  const events: string[] = [];

  for (const med of medications) {
    if (!med.active) continue;
    const start = parseYMD(med.startDate);
    const untilPart = med.endDate ? `;UNTIL=${formatICSUntil(med.endDate)}` : '';
    const s = med.schedule;

    if (s.type === 'daily') {
      s.times.forEach((time, idx) => {
        const dtStart = formatICSDateLocal(start, time);
        const rrule = `FREQ=DAILY;INTERVAL=${Math.max(1, s.intervalDays)}${untilPart}`;
        events.push(buildVEvent(`${med.id}-d-${idx}`, med, dtStart, rrule));
      });
    } else if (s.type === 'weekly') {
      s.daysOfWeek.forEach((dow) => {
        const times = s.perDayTimes?.[dow] || ['21:00'];
        const diffToDow = (dow - start.getDay() + 7) % 7;
        const firstDay = new Date(start.getFullYear(), start.getMonth(), start.getDate() + diffToDow);
        times.forEach((time, idx) => {
          const dtStart = formatICSDateLocal(firstDay, time);
          const rrule = `FREQ=WEEKLY;INTERVAL=${Math.max(1, s.intervalWeeks)};BYDAY=${ICS_WEEKDAYS[dow]}${untilPart}`;
          events.push(buildVEvent(`${med.id}-w-${dow}-${idx}`, med, dtStart, rrule));
        });
      });
    } else if (s.type === 'monthly') {
      const targetDays = new Set<number>(s.daysOfMonth);
      if (s.includeFirstDay) targetDays.add(1);
      const dayList = Array.from(targetDays);
      if (dayList.length > 0) {
        s.times.forEach((time, idx) => {
          const dtStart = formatICSDateLocal(start, time);
          const rrule = `FREQ=MONTHLY;INTERVAL=${Math.max(1, s.intervalMonths)};BYMONTHDAY=${dayList.join(',')}${untilPart}`;
          events.push(buildVEvent(`${med.id}-m-${idx}`, med, dtStart, rrule));
        });
      }
      if (s.includeLastDay) {
        s.times.forEach((time, idx) => {
          const dtStart = formatICSDateLocal(start, time);
          const rrule = `FREQ=MONTHLY;INTERVAL=${Math.max(1, s.intervalMonths)};BYMONTHDAY=-1${untilPart}`;
          events.push(buildVEvent(`${med.id}-mlast-${idx}`, med, dtStart, rrule));
        });
      }
    } else if (s.type === 'interval_hours') {
      const dtStart = formatICSDateLocal(start, s.firstDoseTime || '06:00');
      const rrule = `FREQ=HOURLY;INTERVAL=${Math.max(1, s.intervalHours)}${untilPart}`;
      events.push(buildVEvent(`${med.id}-h-0`, med, dtStart, rrule));
    }
  }

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//DAWAA//Arabic Medication Manager//AR',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:مواعيد أدوية دواء (DAWAA)',
    ...events,
    'END:VCALENDAR',
  ].join('\r\n');
}

export function downloadMedicationsICS(medications: Medication[], filename = 'dawaa-reminders.ics'): void {
  const ics = generateMedicationsICS(medications);
  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
