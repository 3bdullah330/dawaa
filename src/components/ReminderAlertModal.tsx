import React from 'react';
import { AlarmClock, BellRing, CheckCircle2, Clock, Pill, X } from 'lucide-react';
import { ScheduledDose } from '../types';
import { describeScheduleArabic, formatTimeArabic } from '../utils/scheduler';

interface ReminderAlertModalProps {
  dose: ScheduledDose;
  isLiveAlarm: boolean;
  snoozeMinutes: number;
  onMarkTaken: (dose: ScheduledDose) => void;
  onSnooze: (dose: ScheduledDose) => void;
  onClose: () => void;
  dark: boolean;
}

export const ReminderAlertModal: React.FC<ReminderAlertModalProps> = ({
  dose,
  isLiveAlarm,
  snoozeMinutes,
  onMarkTaken,
  onSnooze,
  onClose,
  dark,
}) => {
  const modalBg = dark ? 'bg-[#1A1D24] text-white border-[#2A303C]' : 'bg-white text-[#102A43] border-slate-200';
  const mutedText = dark ? 'text-[#8E96A4]' : 'text-[#627D98]';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs">
      <div className={`w-full max-w-md rounded-3xl border shadow-2xl p-6 space-y-5 animate-fade-up ${modalBg}`}>
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div
              className={`w-12 h-12 rounded-2xl flex items-center justify-center text-white shadow-md ${
                isLiveAlarm ? 'bg-[#1565C0] pulse-ring' : ''
              }`}
              style={{ backgroundColor: dose.medication.color || '#1565C0' }}
            >
              {isLiveAlarm ? <BellRing className="w-6 h-6" /> : <Pill className="w-6 h-6" />}
            </div>
            <div>
              <span className="text-xs font-extrabold text-[#1565C0] dark:text-[#60A5FA]">
                {isLiveAlarm ? 'حان موعد تناول الدواء!' : 'تفاصيل الجرعة'}
              </span>
              <h2 className="text-lg font-extrabold">{dose.medication.name}</h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-slate-200/40 dark:hover:bg-white/10 cursor-pointer"
            aria-label="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className={`rounded-2xl p-4 space-y-2 text-sm ${dark ? 'bg-[#12151C]' : 'bg-[#F4F7FA]'}`}>
          <div className="flex items-center justify-between">
            <span className={`text-xs ${mutedText}`}>الوقت المحدد:</span>
            <span className="font-extrabold text-[#1565C0] dark:text-[#60A5FA] flex items-center gap-1">
              <Clock className="w-4 h-4" />
              {formatTimeArabic(dose.scheduledTime)} ({dose.scheduledDate})
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className={`text-xs ${mutedText}`}>الجرعة والكمية:</span>
            <span className="font-bold">
              {dose.medication.dosage} — {dose.medication.quantity}
            </span>
          </div>
          {dose.medication.instructions && (
            <div className="flex items-center justify-between">
              <span className={`text-xs ${mutedText}`}>التعليمات:</span>
              <span className="font-semibold">{dose.medication.instructions}</span>
            </div>
          )}
          <div className="flex items-center justify-between">
            <span className={`text-xs ${mutedText}`}>الجدول:</span>
            <span className="text-xs font-semibold">{describeScheduleArabic(dose.medication)}</span>
          </div>
          {dose.medication.notes && (
            <div className="pt-2 border-t border-slate-200/60 dark:border-[#262B36] text-xs">
              <span className={mutedText}>ملاحظات: </span>
              {dose.medication.notes}
            </div>
          )}
        </div>

        {dose.status !== 'taken' ? (
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => {
                onMarkTaken(dose);
                onClose();
              }}
              className="w-full py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-md transition cursor-pointer"
            >
              <CheckCircle2 className="w-5 h-5" />
              تم تناول الجرعة الآن
            </button>
            <button
              type="button"
              onClick={() => {
                onSnooze(dose);
                onClose();
              }}
              className="w-full py-3 rounded-2xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-600 font-bold text-sm flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <AlarmClock className="w-4 h-4" />
              غفوة لمدة {snoozeMinutes} دقائق
            </button>
          </div>
        ) : (
          <div className="p-3 rounded-2xl bg-emerald-500/15 text-emerald-600 text-center text-sm font-bold">
            تم تناول هذه الجرعة بالفعل ✓
          </div>
        )}
      </div>
    </div>
  );
};
