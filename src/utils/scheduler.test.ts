import { describe, expect, it } from 'vitest';
import { DoseLog, Medication } from '../types';
import {
  getMedicationTimesForDate,
  getScheduledDosesForDate,
  makeDoseKey,
} from './scheduler';

function baseMed(overrides: Partial<Medication>): Medication {
  return {
    id: 'med_1',
    userId: 'u1',
    name: 'دواء تجريبي',
    dosage: '500 ملغ',
    quantity: 'قرص واحد',
    instructions: 'بعد الأكل',
    dosesPerDay: 1,
    startDate: '2026-01-01',
    schedule: { type: 'daily', times: ['08:00', '20:00'], intervalDays: 1 },
    active: true,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    ...overrides,
  };
}

describe('DAWAA Advanced Medication Scheduler', () => {
  it('A. Daily Schedule — every day & every N days with multiple times', () => {
    const daily = baseMed({
      startDate: '2026-01-01',
      endDate: '2026-01-05',
      schedule: { type: 'daily', times: ['20:00', '08:00', '08:00'], intervalDays: 2 },
    });
    expect(getMedicationTimesForDate(daily, '2026-01-01')).toEqual(['08:00', '20:00']);
    expect(getMedicationTimesForDate(daily, '2026-01-02')).toEqual([]);
    expect(getMedicationTimesForDate(daily, '2026-01-03')).toEqual(['08:00', '20:00']);
    expect(getMedicationTimesForDate(daily, '2026-01-06')).toEqual([]); // past endDate
  });

  it('B. Weekly Schedule — specific days with different times per day & intervalWeeks', () => {
    // 2026-01-04 is Sunday (0), 2026-01-06 is Tuesday (2), 2026-01-08 is Thursday (4)
    const weekly = baseMed({
      startDate: '2026-01-03', // Saturday
      schedule: {
        type: 'weekly',
        daysOfWeek: [0, 2, 4],
        perDayTimes: {
          0: ['09:00'],
          2: ['14:00', '21:00'],
          4: ['21:00'],
        },
        intervalWeeks: 2,
      },
    });
    expect(getMedicationTimesForDate(weekly, '2026-01-04')).toEqual(['09:00']);
    expect(getMedicationTimesForDate(weekly, '2026-01-06')).toEqual(['14:00', '21:00']);
    expect(getMedicationTimesForDate(weekly, '2026-01-08')).toEqual(['21:00']);
    // Next week (intervalWeeks=2) should be skipped
    expect(getMedicationTimesForDate(weekly, '2026-01-11')).toEqual([]);
    // Two weeks later should trigger again
    expect(getMedicationTimesForDate(weekly, '2026-01-18')).toEqual(['09:00']);
  });

  it('C. Monthly Schedule — specific dates, first/last day, and short-month clamping (Feb 28)', () => {
    const monthly = baseMed({
      startDate: '2026-01-01',
      schedule: {
        type: 'monthly',
        daysOfMonth: [15, 31],
        includeFirstDay: true,
        includeLastDay: true,
        intervalMonths: 1,
        times: ['10:00'],
        perDateTimes: { '15': ['18:30'] },
      },
    });
    expect(getMedicationTimesForDate(monthly, '2026-01-01')).toEqual(['10:00']);
    expect(getMedicationTimesForDate(monthly, '2026-01-15')).toEqual(['18:30']);
    expect(getMedicationTimesForDate(monthly, '2026-01-31')).toEqual(['10:00']);
    // February 2026 has 28 days: day 31 clamps to 28 and deduplicates with includeLastDay
    expect(getMedicationTimesForDate(monthly, '2026-02-28')).toEqual(['10:00']);
    expect(getMedicationTimesForDate(monthly, '2026-02-27')).toEqual([]);
  });

  it('D. Every Few Hours Schedule — every 8 hours starting 06:00 with zero duplicates', () => {
    const hourly = baseMed({
      startDate: '2026-01-10',
      schedule: {
        type: 'interval_hours',
        intervalHours: 8,
        firstDoseTime: '06:00',
      },
    });
    expect(getMedicationTimesForDate(hourly, '2026-01-10')).toEqual(['06:00', '14:00', '22:00']);
    expect(getMedicationTimesForDate(hourly, '2026-01-11')).toEqual(['06:00', '14:00', '22:00']);
  });

  it('Computes taken, snoozed, missed, and upcoming statuses accurately without auto-marking taken', () => {
    const med = baseMed({
      startDate: '2026-05-01',
      schedule: { type: 'daily', times: ['08:00', '12:00', '18:00'], intervalDays: 1 },
    });
    const takenKey = makeDoseKey(med.id, '2026-05-01', '08:00');
    const logs: Record<string, DoseLog> = {
      [takenKey]: {
        doseKey: takenKey,
        userId: 'u1',
        medicationId: med.id,
        medicationName: med.name,
        dosage: med.dosage,
        scheduledDate: '2026-05-01',
        scheduledTime: '08:00',
        scheduledIso: '2026-05-01T08:00:00.000Z',
        status: 'taken',
        takenAt: '2026-05-01T08:05:00.000Z',
        updatedAt: '2026-05-01T08:05:00.000Z',
      },
    };
    // Current time: 14:00 (08:00 is taken, 12:00 is missed past 30m grace, 18:00 is upcoming)
    const now = new Date(2026, 4, 1, 14, 0, 0);
    const doses = getScheduledDosesForDate([med], logs, '2026-05-01', now, 30);
    expect(doses.map((d) => d.status)).toEqual(['taken', 'missed', 'upcoming']);
  });
});
