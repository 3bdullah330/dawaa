import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Clock,
  Pill,
  XCircle,
  AlarmClock,
} from 'lucide-react';
import { DoseLog, Medication, ScheduledDose } from '../types';
import {
  ARABIC_DAYS,
  ARABIC_MONTHS,
  addDays,
  daysInMonth,
  formatArabicDateFull,
  formatDateYMD,
  formatTimeArabic,
  getScheduledDosesForDate,
} from '../utils/scheduler';

interface CalendarScreenProps {
  medications: Medication[];
  logsByKey: Record<string, DoseLog>;
  onMarkTaken: (dose: ScheduledDose) => void;
  onSnooze: (dose: ScheduledDose) => void;
  onSelectDose: (dose: ScheduledDose) => void;
  dark: boolean;
}

type CalendarView = 'daily' | 'weekly' | 'monthly';

export const CalendarScreen: React.FC<CalendarScreenProps> = ({
  medications,
  logsByKey,
  onMarkTaken,
  onSnooze,
  onSelectDose,
  dark,
}) => {
  const [view, setView] = useState<CalendarView>('daily');
  const [selectedDate, setSelectedDate] = useState<Date>(() => new Date());

  const selectedYMD = formatDateYMD(selectedDate);
  const todayYMD = formatDateYMD(new Date());

  const cardClass = dark
    ? 'bg-[#1A1D24] border-[#262B36] text-white'
    : 'bg-white border-slate-200/80 text-[#102A43]';
  const mutedText = dark ? 'text-[#8E96A4]' : 'text-[#627D98]';

  // Daily doses
  const dailyDoses = useMemo(
    () => getScheduledDosesForDate(medications, logsByKey, selectedYMD),
    [medications, logsByKey, selectedYMD]
  );

  // Weekly dates (starting Saturday)
  const weekDates = useMemo(() => {
    const satOffset = (selectedDate.getDay() + 1) % 7;
    const weekStart = addDays(selectedDate, -satOffset);
    return Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  }, [selectedDate]);

  // Monthly grid
  const monthGrid = useMemo(() => {
    const year = selectedDate.getFullYear();
    const month = selectedDate.getMonth();
    const totalDays = daysInMonth(year, month);
    const firstDayOfMonth = new Date(year, month, 1);
    const leadingBlanks = (firstDayOfMonth.getDay() + 1) % 7; // Saturday = 0
    const cells: (Date | null)[] = [];
    for (let i = 0; i < leadingBlanks; i++) cells.push(null);
    for (let d = 1; d <= totalDays; d++) cells.push(new Date(year, month, d));
    return cells;
  }, [selectedDate]);

  const navigate = (direction: -1 | 1) => {
    if (view === 'daily') {
      setSelectedDate(addDays(selectedDate, direction));
    } else if (view === 'weekly') {
      setSelectedDate(addDays(selectedDate, direction * 7));
    } else {
      setSelectedDate(new Date(selectedDate.getFullYear(), selectedDate.getMonth() + direction, 1));
    }
  };

  const renderDoseRow = (dose: ScheduledDose) => {
    const isTaken = dose.status === 'taken';
    const isMissed = dose.status === 'missed';
    const isSnoozed = dose.status === 'snoozed';
    return (
      <div
        key={dose.doseKey}
        className={`rounded-2xl p-3.5 border flex items-center justify-between gap-3 ${cardClass}`}
      >
        <div
          className="flex items-center gap-3 min-w-0 cursor-pointer flex-1"
          onClick={() => onSelectDose(dose)}
        >
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0"
            style={{ backgroundColor: dose.medication.color || '#1565C0' }}
          >
            <Pill className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h4 className="font-bold text-sm truncate">{dose.medication.name}</h4>
            <p className={`text-xs ${mutedText}`}>
              {dose.medication.dosage} • {formatTimeArabic(dose.scheduledTime)}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {isTaken ? (
            <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600 bg-emerald-500/12 px-2.5 py-1 rounded-full">
              <CheckCircle2 className="w-3.5 h-3.5" /> تم
            </span>
          ) : (
            <>
              {isMissed && (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-500 bg-rose-500/12 px-2 py-1 rounded-full">
                  <XCircle className="w-3 h-3" /> فائتة
                </span>
              )}
              {isSnoozed && (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-600 bg-amber-500/12 px-2 py-1 rounded-full">
                  <AlarmClock className="w-3 h-3" /> مؤجلة
                </span>
              )}
              <button
                type="button"
                onClick={() => onSnooze(dose)}
                className="px-2.5 py-1.5 rounded-xl text-[11px] font-bold bg-amber-500/12 text-amber-600 cursor-pointer"
              >
                غفوة
              </button>
              <button
                type="button"
                onClick={() => onMarkTaken(dose)}
                className="px-3 py-1.5 rounded-xl text-[11px] font-bold bg-emerald-600 text-white cursor-pointer"
              >
                تناول ✓
              </button>
            </>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4 pb-28 animate-fade-up">
      {/* Header & 3 Instant Tabs */}
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-extrabold">المواعيد والتقويم</h1>
        <button
          type="button"
          onClick={() => setSelectedDate(new Date())}
          className="text-xs font-bold px-3 py-1.5 rounded-xl bg-[#1565C0]/12 text-[#1565C0] dark:text-[#60A5FA] cursor-pointer"
        >
          اليوم
        </button>
      </div>

      {/* يومي | أسبوعي | شهري */}
      <div className={`grid grid-cols-3 p-1.5 rounded-2xl border ${cardClass}`}>
        {[
          { id: 'daily' as CalendarView, label: 'يومي' },
          { id: 'weekly' as CalendarView, label: 'أسبوعي' },
          { id: 'monthly' as CalendarView, label: 'شهري' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setView(tab.id)}
            className={`py-2.5 rounded-xl text-sm font-bold transition cursor-pointer ${
              view === tab.id
                ? 'bg-[#1565C0] text-white shadow-sm'
                : mutedText
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Navigation Bar */}
      <div className={`rounded-2xl px-4 py-3 border flex items-center justify-between ${cardClass}`}>
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="p-2 rounded-xl hover:bg-slate-200/40 dark:hover:bg-white/10 cursor-pointer"
          aria-label="السابق"
        >
          <ChevronRight className="w-5 h-5" />
        </button>
        <div className="text-center font-extrabold text-sm">
          {view === 'daily' && formatArabicDateFull(selectedDate)}
          {view === 'weekly' &&
            `${weekDates[0].getDate()} ${ARABIC_MONTHS[weekDates[0].getMonth()]} — ${weekDates[6].getDate()} ${ARABIC_MONTHS[weekDates[6].getMonth()]}`}
          {view === 'monthly' &&
            `${ARABIC_MONTHS[selectedDate.getMonth()]} ${selectedDate.getFullYear()}`}
        </div>
        <button
          type="button"
          onClick={() => navigate(1)}
          className="p-2 rounded-xl hover:bg-slate-200/40 dark:hover:bg-white/10 cursor-pointer"
          aria-label="التالي"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
      </div>

      {/* DAILY VIEW */}
      {view === 'daily' && (
        <div className="space-y-3">
          {dailyDoses.length === 0 ? (
            <div className={`rounded-2xl p-8 border text-center ${cardClass}`}>
              <Clock className="w-9 h-9 mx-auto mb-2 text-slate-300" />
              <p className="font-bold text-sm">لا توجد جرعات مجدولة في هذا اليوم</p>
            </div>
          ) : (
            dailyDoses.map(renderDoseRow)
          )}
        </div>
      )}

      {/* WEEKLY VIEW */}
      {view === 'weekly' && (
        <div className="space-y-3">
          {weekDates.map((dateObj) => {
            const ymd = formatDateYMD(dateObj);
            const doses = getScheduledDosesForDate(medications, logsByKey, ymd);
            const isToday = ymd === todayYMD;
            const dayInfo = ARABIC_DAYS.find((d) => d.index === dateObj.getDay());

            return (
              <div
                key={ymd}
                className={`rounded-2xl p-4 border ${cardClass} ${
                  isToday ? 'ring-2 ring-[#5595F7]' : ''
                }`}
              >
                <div className="flex items-center justify-between mb-2.5">
                  <div className="flex items-center gap-2">
                    <span className="font-extrabold text-sm">{dayInfo?.full}</span>
                    <span className={`text-xs ${mutedText}`}>
                      {dateObj.getDate()} {ARABIC_MONTHS[dateObj.getMonth()]}
                    </span>
                    {isToday && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#1565C0] text-white">
                        اليوم
                      </span>
                    )}
                  </div>
                  <span className={`text-xs font-bold ${mutedText}`}>{doses.length} جرعات</span>
                </div>

                {doses.length === 0 ? (
                  <p className={`text-xs ${mutedText}`}>لا توجد أدوية مجدولة</p>
                ) : (
                  <div className="space-y-2">
                    {doses.map((dose) => (
                      <div
                        key={dose.doseKey}
                        onClick={() => onSelectDose(dose)}
                        className={`flex items-center justify-between p-2.5 rounded-xl cursor-pointer ${
                          dark ? 'bg-[#12151C]' : 'bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: dose.medication.color || '#1565C0' }}
                          />
                          <span className="text-xs font-bold">{dose.medication.name}</span>
                          <span className={`text-[11px] ${mutedText}`}>({dose.medication.dosage})</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-[#1565C0] dark:text-[#60A5FA]">
                            {formatTimeArabic(dose.scheduledTime)}
                          </span>
                          {dose.status === 'taken' && (
                            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                          )}
                          {dose.status === 'missed' && (
                            <XCircle className="w-4 h-4 text-rose-500" />
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* MONTHLY VIEW */}
      {view === 'monthly' && (
        <div className="space-y-4">
          <div className={`rounded-2xl p-3.5 border ${cardClass}`}>
            {/* Day Names Header */}
            <div className="grid grid-cols-7 gap-1 mb-2 text-center">
              {ARABIC_DAYS.map((d) => (
                <div key={d.index} className={`text-[11px] font-bold py-1 ${mutedText}`}>
                  {d.short}
                </div>
              ))}
            </div>
            {/* Month Grid */}
            <div className="grid grid-cols-7 gap-1">
              {monthGrid.map((cell, idx) => {
                if (!cell) return <div key={`empty_${idx}`} className="h-12" />;
                const ymd = formatDateYMD(cell);
                const doses = getScheduledDosesForDate(medications, logsByKey, ymd);
                const isSelected = ymd === selectedYMD;
                const isToday = ymd === todayYMD;
                const hasMeds = doses.length > 0;

                return (
                  <button
                    key={ymd}
                    type="button"
                    onClick={() => setSelectedDate(cell)}
                    className={`h-12 rounded-xl flex flex-col items-center justify-center relative transition cursor-pointer ${
                      isSelected
                        ? 'bg-[#1565C0] text-white font-extrabold shadow-sm'
                        : isToday
                        ? 'border-2 border-[#5595F7] font-bold'
                        : dark
                        ? 'hover:bg-[#232732]'
                        : 'hover:bg-slate-100'
                    }`}
                  >
                    <span className="text-xs">{cell.getDate()}</span>
                    {hasMeds && (
                      <div className="flex items-center gap-0.5 mt-0.5">
                        {doses.slice(0, 3).map((d) => (
                          <span
                            key={d.doseKey}
                            className={`w-1.5 h-1.5 rounded-full ${
                              isSelected
                                ? 'bg-white'
                                : d.status === 'taken'
                                ? 'bg-emerald-500'
                                : d.status === 'missed'
                                ? 'bg-rose-500'
                                : 'bg-[#5595F7]'
                            }`}
                          />
                        ))}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected Date Details below Month Calendar */}
          <div>
            <h3 className="text-sm font-extrabold mb-2.5">
              مواعيد {formatArabicDateFull(selectedDate)} ({dailyDoses.length})
            </h3>
            {dailyDoses.length === 0 ? (
              <div className={`rounded-2xl p-6 border text-center text-xs ${cardClass} ${mutedText}`}>
                لا توجد أدوية مجدولة في هذا التاريخ
              </div>
            ) : (
              <div className="space-y-2.5">{dailyDoses.map(renderDoseRow)}</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
