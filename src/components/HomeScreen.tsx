import React from 'react';
import {
  AlarmClock,
  Bell,
  Calendar,
  CheckCircle2,
  Clock,
  History,
  Pill,
  Plus,
  XCircle,
  Moon,
  Sun,
} from 'lucide-react';
import { ScheduledDose, UserAccount } from '../types';
import { formatArabicDateFull, formatTimeArabic } from '../utils/scheduler';
import { DawaaLogo } from './DawaaLogo';

interface HomeScreenProps {
  user: UserAccount;
  todayDoses: ScheduledDose[];
  upcomingDoses: ScheduledDose[];
  onAddMedication: () => void;
  onMarkTaken: (dose: ScheduledDose) => void;
  onMarkMissed: (dose: ScheduledDose) => void;
  onSnooze: (dose: ScheduledDose) => void;
  onSelectDose: (dose: ScheduledDose) => void;
  onOpenHistory: () => void;
  onTestReminder: () => void;
  dark: boolean;
  onToggleTheme: () => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  user,
  todayDoses,
  upcomingDoses,
  onAddMedication,
  onMarkTaken,
  onMarkMissed,
  onSnooze,
  onSelectDose,
  onOpenHistory,
  onTestReminder,
  dark,
  onToggleTheme,
}) => {
  const totalToday = todayDoses.length;
  const completedToday = todayDoses.filter((d) => d.status === 'taken').length;
  const missedToday = todayDoses.filter((d) => d.status === 'missed').length;
  const nextDose = upcomingDoses[0] || null;
  const progressPct = totalToday > 0 ? Math.round((completedToday / totalToday) * 100) : 0;

  const cardClass = dark
    ? 'bg-[#1A1D24] border-[#262B36] text-white'
    : 'bg-white border-slate-200/80 text-[#102A43]';
  const mutedText = dark ? 'text-[#8E96A4]' : 'text-[#627D98]';

  return (
    <div className="space-y-5 pb-28 animate-fade-up">
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <DawaaLogo size="sm" dark={dark} />
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onTestReminder}
            className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
              dark
                ? 'bg-[#1A1D24] border-[#262B36] text-[#60A5FA] hover:bg-[#232732]'
                : 'bg-[#EBF4FF] border-[#BFDBFE] text-[#1565C0] hover:bg-[#DBEAFE]'
            }`}
            title="اختبار التنبيه الصوتي"
          >
            <Bell className="w-3.5 h-3.5" />
            تجربة التنبيه
          </button>
          <button
            type="button"
            onClick={onToggleTheme}
            className={`p-2 rounded-xl border transition cursor-pointer ${cardClass}`}
            aria-label="تبديل المظهر"
          >
            {dark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-[#1565C0]" />}
          </button>
        </div>
      </div>

      {/* Welcome & Date Banner */}
      <div className="rounded-3xl p-5 bg-gradient-to-bl from-[#1E88E5] via-[#1565C0] to-[#0D47A1] text-white shadow-lg shadow-[#1565C0]/20">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-blue-100 text-xs font-semibold flex items-center gap-1.5 mb-1">
              <Calendar className="w-3.5 h-3.5" />
              {formatArabicDateFull(new Date())}
            </p>
            <h1 className="text-xl sm:text-2xl font-extrabold">
              مرحباً، {user.fullName || user.username} 👋
            </h1>
            <p className="text-xs sm:text-sm text-blue-100/90 mt-1">
              {totalToday === 0
                ? 'لا توجد جرعات مجدولة لليوم. أضف دواءك الأول للبدء.'
                : completedToday === totalToday
                ? 'أحسنت! لقد أتممت جميع جرعات اليوم في موعدها.'
                : `أتممت ${completedToday} من ${totalToday} جرعات اليوم (${progressPct}%)`}
            </p>
          </div>
          <button
            type="button"
            onClick={onAddMedication}
            className="shrink-0 bg-white text-[#1565C0] hover:bg-blue-50 font-bold text-xs sm:text-sm px-3.5 py-2.5 rounded-2xl flex items-center gap-1.5 shadow-sm transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            إضافة دواء
          </button>
        </div>

        {/* Progress Bar */}
        {totalToday > 0 && (
          <div className="mt-4">
            <div className="h-2 w-full bg-white/20 rounded-full overflow-hidden">
              <div
                className="h-full bg-white rounded-full transition-all duration-500"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* 3 Stat Cards */}
      <div className="grid grid-cols-3 gap-3">
        <div className={`rounded-2xl p-3.5 border text-center ${cardClass}`}>
          <div className="w-9 h-9 mx-auto mb-2 rounded-xl bg-blue-500/12 text-[#1565C0] dark:text-[#60A5FA] flex items-center justify-center">
            <Pill className="w-5 h-5" />
          </div>
          <div className="text-2xl font-extrabold">{totalToday}</div>
          <div className={`text-[11px] font-semibold mt-0.5 ${mutedText}`}>جرعات اليوم</div>
        </div>

        <div className={`rounded-2xl p-3.5 border text-center ${cardClass}`}>
          <div className="w-9 h-9 mx-auto mb-2 rounded-xl bg-emerald-500/12 text-emerald-600 flex items-center justify-center">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div className="text-2xl font-extrabold text-emerald-600">{completedToday}</div>
          <div className={`text-[11px] font-semibold mt-0.5 ${mutedText}`}>تم تناولها</div>
        </div>

        <div className={`rounded-2xl p-3.5 border text-center ${cardClass}`}>
          <div className="w-9 h-9 mx-auto mb-2 rounded-xl bg-rose-500/12 text-rose-500 flex items-center justify-center">
            <XCircle className="w-5 h-5" />
          </div>
          <div className="text-2xl font-extrabold text-rose-500">{missedToday}</div>
          <div className={`text-[11px] font-semibold mt-0.5 ${mutedText}`}>جرعات فائتة</div>
        </div>
      </div>

      {/* Next Upcoming Reminder Highlight */}
      {nextDose && (
        <div
          className={`rounded-2xl p-4 border-2 border-[#5595F7]/60 ${
            dark ? 'bg-[#172133]' : 'bg-[#EBF4FF]/80'
          }`}
        >
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1565C0] dark:text-[#60A5FA]">
              <AlarmClock className="w-4 h-4" />
              التذكير القادم
            </span>
            <span className="text-xs font-extrabold px-2.5 py-1 rounded-full bg-[#1565C0] text-white">
              {formatTimeArabic(nextDose.scheduledTime)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <div onClick={() => onSelectDose(nextDose)} className="cursor-pointer">
              <h3 className="font-extrabold text-base">{nextDose.medication.name}</h3>
              <p className={`text-xs mt-0.5 ${mutedText}`}>
                {nextDose.medication.dosage} • {nextDose.medication.quantity}
                {nextDose.medication.instructions ? ` • ${nextDose.medication.instructions}` : ''}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onSnooze(nextDose)}
                className={`px-3 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                  dark
                    ? 'bg-[#1A1D24] border-[#2A303C] text-amber-400 hover:bg-[#232732]'
                    : 'bg-white border-slate-200 text-amber-600 hover:bg-amber-50'
                }`}
              >
                غفوة
              </button>
              <button
                type="button"
                onClick={() => onMarkTaken(nextDose)}
                className="px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm transition cursor-pointer"
              >
                تم التناول ✓
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quick Actions Row */}
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={onAddMedication}
          className={`p-3.5 rounded-2xl border flex items-center gap-3 font-bold text-sm transition cursor-pointer ${cardClass} hover:border-[#5595F7]`}
        >
          <div className="w-10 h-10 rounded-xl bg-[#1565C0]/12 text-[#1565C0] dark:text-[#60A5FA] flex items-center justify-center shrink-0">
            <Plus className="w-5 h-5" />
          </div>
          <span>إضافة دواء جديد</span>
        </button>

        <button
          type="button"
          onClick={onOpenHistory}
          className={`p-3.5 rounded-2xl border flex items-center gap-3 font-bold text-sm transition cursor-pointer ${cardClass} hover:border-[#5595F7]`}
        >
          <div className="w-10 h-10 rounded-xl bg-indigo-500/12 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
            <History className="w-5 h-5" />
          </div>
          <span>سجل الأدوية</span>
        </button>
      </div>

      {/* Today's Medication Schedule List */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-base font-extrabold flex items-center gap-2">
            <Clock className="w-4 h-4 text-[#1565C0]" />
            جدول أدوية اليوم
          </h2>
          <span className={`text-xs font-semibold ${mutedText}`}>{totalToday} مواعيد</span>
        </div>

        {todayDoses.length === 0 ? (
          <div className={`rounded-2xl p-8 border text-center ${cardClass}`}>
            <Pill className="w-10 h-10 mx-auto mb-3 text-slate-300" />
            <p className="font-bold text-sm">لا توجد أدوية مجدولة لليوم</p>
            <p className={`text-xs mt-1 mb-4 ${mutedText}`}>
              أضف أدويتك وجدولها باليوم أو الأسبوع أو الشهر أو كل عدة ساعات.
            </p>
            <button
              type="button"
              onClick={onAddMedication}
              className="px-5 py-2.5 rounded-xl bg-[#1565C0] text-white text-xs font-bold hover:bg-[#0D47A1] transition cursor-pointer"
            >
              + إضافة دواء الآن
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {todayDoses.map((dose) => {
              const isTaken = dose.status === 'taken';
              const isMissed = dose.status === 'missed';
              const isSnoozed = dose.status === 'snoozed';

              return (
                <div
                  key={dose.doseKey}
                  className={`rounded-2xl p-4 border transition ${cardClass} ${
                    isTaken ? 'opacity-80' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div
                      className="flex items-start gap-3 cursor-pointer flex-1"
                      onClick={() => onSelectDose(dose)}
                    >
                      <div
                        className="w-11 h-11 rounded-2xl flex items-center justify-center text-white shrink-0 shadow-sm overflow-hidden"
                        style={{ backgroundColor: dose.medication.color || '#1565C0' }}
                      >
                        {dose.medication.imageDataUrl ? (
                          <img
                            src={dose.medication.imageDataUrl}
                            alt={dose.medication.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <Pill className="w-5 h-5" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-extrabold text-sm sm:text-base truncate">
                            {dose.medication.name}
                          </h3>
                          <span
                            className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                              isTaken
                                ? 'bg-emerald-500/15 text-emerald-600'
                                : isMissed
                                ? 'bg-rose-500/15 text-rose-500'
                                : isSnoozed
                                ? 'bg-amber-500/15 text-amber-600'
                                : 'bg-blue-500/15 text-[#1565C0] dark:text-[#60A5FA]'
                            }`}
                          >
                            {isTaken
                              ? 'تم التناول'
                              : isMissed
                              ? 'فائتة'
                              : isSnoozed
                              ? 'مؤجلة (غفوة)'
                              : 'قادمة'}
                          </span>
                        </div>
                        <p className={`text-xs mt-0.5 ${mutedText}`}>
                          {dose.medication.dosage} • {dose.medication.quantity}
                        </p>
                        {dose.medication.instructions && (
                          <p className={`text-[11px] mt-1 ${mutedText}`}>
                            {dose.medication.instructions}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="text-left shrink-0">
                      <div className="text-sm font-extrabold text-[#1565C0] dark:text-[#60A5FA]">
                        {formatTimeArabic(dose.scheduledTime)}
                      </div>
                      {isTaken && dose.log?.takenAt && (
                        <div className="text-[10px] text-emerald-600 font-semibold mt-0.5">
                          أُخذت{' '}
                          {new Date(dose.log.takenAt).toLocaleTimeString('ar-SA', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </div>
                      )}
                    </div>
                  </div>

                  {!isTaken && (
                    <div className="flex items-center gap-2 mt-3 pt-3 border-t border-slate-200/60 dark:border-[#262B36]">
                      <button
                        type="button"
                        onClick={() => onMarkTaken(dose)}
                        className="flex-1 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition cursor-pointer"
                      >
                        ✓ تم التناول
                      </button>
                      <button
                        type="button"
                        onClick={() => onSnooze(dose)}
                        className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                          dark
                            ? 'bg-[#232732] border-[#2E3442] text-amber-400'
                            : 'bg-amber-50 border-amber-200 text-amber-700'
                        }`}
                      >
                        غفوة
                      </button>
                      {!isMissed && (
                        <button
                          type="button"
                          onClick={() => onMarkMissed(dose)}
                          className={`px-3 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                            dark
                              ? 'bg-[#232732] border-[#2E3442] text-rose-400'
                              : 'bg-rose-50 border-rose-200 text-rose-600'
                          }`}
                        >
                          فائتة
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
