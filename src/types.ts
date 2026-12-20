export type ScheduleType = 'daily' | 'weekly' | 'monthly' | 'interval_hours';

export interface DailyScheduleConfig {
  type: 'daily';
  times: string[]; // ["08:00", "20:00"]
  intervalDays: number; // 1 = every day, 2 = every 2 days, etc.
}

export interface WeeklyScheduleConfig {
  type: 'weekly';
  daysOfWeek: number[]; // 0=Sun, 1=Mon, 2=Tue, 3=Wed, 4=Thu, 5=Fri, 6=Sat
  perDayTimes: Record<number, string[]>; // e.g. { 0: ["09:00", "21:00"], 2: ["21:00"] }
  intervalWeeks: number; // 1 = every week, 2 = every 2 weeks
}

export interface MonthlyScheduleConfig {
  type: 'monthly';
  daysOfMonth: number[]; // 1..31
  includeFirstDay: boolean;
  includeLastDay: boolean;
  intervalMonths: number; // 1 = every month, 2 = every 2 months
  times: string[]; // default times
  perDateTimes: Record<string, string[]>; // key: "1".."31" or "last"
}

export interface IntervalHoursScheduleConfig {
  type: 'interval_hours';
  intervalHours: number; // 4, 6, 8, 12, or custom 1..24
  firstDoseTime: string; // "06:00"
}

export type ScheduleConfig =
  | DailyScheduleConfig
  | WeeklyScheduleConfig
  | MonthlyScheduleConfig
  | IntervalHoursScheduleConfig;

export interface Medication {
  id: string;
  userId: string;
  name: string;
  dosage: string; // e.g. "500 ملغ"
  quantity: string; // e.g. "قرص واحد"
  instructions: string; // e.g. "بعد الأكل"
  imageDataUrl?: string;
  dosesPerDay: number;
  startDate: string; // YYYY-MM-DD
  endDate?: string; // YYYY-MM-DD (optional = ongoing)
  schedule: ScheduleConfig;
  notes?: string;
  color?: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export type DoseStatus = 'upcoming' | 'taken' | 'missed' | 'snoozed';

export interface DoseLog {
  doseKey: string; // `${medicationId}__${YYYY-MM-DD}__${HH:mm}`
  userId: string;
  medicationId: string;
  medicationName: string;
  dosage: string;
  scheduledDate: string; // YYYY-MM-DD
  scheduledTime: string; // HH:mm
  scheduledIso: string;
  status: 'taken' | 'missed' | 'snoozed';
  takenAt?: string;
  snoozedUntil?: string;
  updatedAt: string;
}

export interface ScheduledDose {
  doseKey: string;
  medication: Medication;
  scheduledDate: string; // YYYY-MM-DD
  scheduledTime: string; // HH:mm
  scheduledDateObj: Date;
  scheduledIso: string;
  status: DoseStatus;
  log?: DoseLog;
}

export type NotificationSoundId = 'gentle' | 'medical' | 'classic' | 'urgent';

export interface UserSettings {
  remindersEnabled: boolean;
  soundId: NotificationSoundId;
  volume: number; // 0 to 1
  snoozeMinutes: number; // 5, 10, 15, 30
  language: 'ar' | 'en';
  theme: 'light' | 'dark';
  missedGraceMinutes: number; // default 30
}

export interface UserAccount {
  id: string;
  username: string;
  fullName: string;
  email: string;
  phone: string;
  age: string;
  passwordHash: string;
  createdAt: string;
  settings: UserSettings;
}

export type AppTab = 'home' | 'schedule' | 'medications' | 'profile';
