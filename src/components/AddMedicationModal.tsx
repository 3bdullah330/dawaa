import React, { useMemo, useState } from 'react';
import { Calendar, Clock, ImagePlus, Plus, Trash2, X, Repeat } from 'lucide-react';
import { Medication, ScheduleConfig, ScheduleType } from '../types';
import {
  ARABIC_DAYS,
  formatDateYMD,
  formatTimeArabic,
  getMedicationTimesForDate,
} from '../utils/scheduler';

interface AddMedicationModalProps {
  userId: string;
  editingMedication?: Medication | null;
  onClose: () => void;
  onSave: (med: Medication) => void;
  dark: boolean;
}

const MED_COLORS = ['#1565C0', '#0284C7', '#0D9488', '#2563EB', '#4F46E5', '#059669'];

export const AddMedicationModal: React.FC<AddMedicationModalProps> = ({
  userId,
  editingMedication,
  onClose,
  onSave,
  dark,
}) => {
  const todayYMD = formatDateYMD(new Date());

  const [name, setName] = useState(editingMedication?.name || '');
  const [dosage, setDosage] = useState(editingMedication?.dosage || '');
  const [quantity, setQuantity] = useState(editingMedication?.quantity || 'قرص واحد');
  const [instructions, setInstructions] = useState(editingMedication?.instructions || 'بعد الأكل');
  const [notes, setNotes] = useState(editingMedication?.notes || '');
  const [imageDataUrl, setImageDataUrl] = useState<string | undefined>(
    editingMedication?.imageDataUrl
  );
  const [color, setColor] = useState(editingMedication?.color || '#1565C0');
  const [startDate, setStartDate] = useState(editingMedication?.startDate || todayYMD);
  const [endDate, setEndDate] = useState(editingMedication?.endDate || '');

  const initType: ScheduleType = editingMedication?.schedule.type || 'daily';
  const [scheduleType, setScheduleType] = useState<ScheduleType>(initType);

  // A. Daily State
  const [dailyTimes, setDailyTimes] = useState<string[]>(
    editingMedication?.schedule.type === 'daily'
      ? editingMedication.schedule.times
      : ['08:00', '20:00']
  );
  const [dailyIntervalDays, setDailyIntervalDays] = useState<number>(
    editingMedication?.schedule.type === 'daily' ? editingMedication.schedule.intervalDays : 1
  );

  // B. Weekly State
  const [weeklyDays, setWeeklyDays] = useState<number[]>(
    editingMedication?.schedule.type === 'weekly'
      ? editingMedication.schedule.daysOfWeek
      : [0, 2, 4] // الأحد، الثلاثاء، الخميس
  );
  const [weeklyPerDayTimes, setWeeklyPerDayTimes] = useState<Record<number, string[]>>(
    editingMedication?.schedule.type === 'weekly'
      ? editingMedication.schedule.perDayTimes
      : { 0: ['21:00'], 2: ['21:00'], 4: ['21:00'] }
  );
  const [weeklyIntervalWeeks, setWeeklyIntervalWeeks] = useState<number>(
    editingMedication?.schedule.type === 'weekly' ? editingMedication.schedule.intervalWeeks : 1
  );

  // C. Monthly State
  const [monthlyDays, setMonthlyDays] = useState<number[]>(
    editingMedication?.schedule.type === 'monthly'
      ? editingMedication.schedule.daysOfMonth
      : [1, 15]
  );
  const [includeFirstDay, setIncludeFirstDay] = useState<boolean>(
    editingMedication?.schedule.type === 'monthly'
      ? editingMedication.schedule.includeFirstDay
      : false
  );
  const [includeLastDay, setIncludeLastDay] = useState<boolean>(
    editingMedication?.schedule.type === 'monthly'
      ? editingMedication.schedule.includeLastDay
      : false
  );
  const [monthlyIntervalMonths, setMonthlyIntervalMonths] = useState<number>(
    editingMedication?.schedule.type === 'monthly'
      ? editingMedication.schedule.intervalMonths
      : 1
  );
  const [monthlyTimes, setMonthlyTimes] = useState<string[]>(
    editingMedication?.schedule.type === 'monthly'
      ? editingMedication.schedule.times
      : ['10:00']
  );
  const [monthlyPerDateTimes, setMonthlyPerDateTimes] = useState<Record<string, string[]>>(
    editingMedication?.schedule.type === 'monthly' ? editingMedication.schedule.perDateTimes : {}
  );

  // D. Every Few Hours State
  const [intervalHours, setIntervalHours] = useState<number>(
    editingMedication?.schedule.type === 'interval_hours'
      ? editingMedication.schedule.intervalHours
      : 8
  );
  const [firstDoseTime, setFirstDoseTime] = useState<string>(
    editingMedication?.schedule.type === 'interval_hours'
      ? editingMedication.schedule.firstDoseTime
      : '06:00'
  );

  const [error, setError] = useState('');

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImageDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const toggleWeeklyDay = (dayIdx: number) => {
    if (weeklyDays.includes(dayIdx)) {
      setWeeklyDays(weeklyDays.filter((d) => d !== dayIdx));
    } else {
      setWeeklyDays([...weeklyDays, dayIdx]);
      if (!weeklyPerDayTimes[dayIdx] || weeklyPerDayTimes[dayIdx].length === 0) {
        setWeeklyPerDayTimes({ ...weeklyPerDayTimes, [dayIdx]: ['21:00'] });
      }
    }
  };

  const toggleMonthlyDay = (dayNum: number) => {
    if (monthlyDays.includes(dayNum)) {
      setMonthlyDays(monthlyDays.filter((d) => d !== dayNum));
    } else {
      setMonthlyDays([...monthlyDays, dayNum].sort((a, b) => a - b));
    }
  };

  // Preview of calculated times for "Every Few Hours"
  const previewHourlyTimes = useMemo(() => {
    const mockMed: Medication = {
      id: 'preview',
      userId,
      name: 'preview',
      dosage: '',
      quantity: '',
      instructions: '',
      dosesPerDay: 1,
      startDate,
      schedule: {
        type: 'interval_hours',
        intervalHours,
        firstDoseTime,
      },
      active: true,
      createdAt: '',
      updatedAt: '',
    };
    return getMedicationTimesForDate(mockMed, startDate);
  }, [intervalHours, firstDoseTime, startDate, userId]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!name.trim()) {
      setError('يرجى إدخال اسم الدواء');
      return;
    }
    if (!dosage.trim()) {
      setError('يرجى إدخال الجرعة (مثال: 500 ملغ)');
      return;
    }
    if (endDate && endDate < startDate) {
      setError('تاريخ الانتهاء يجب أن يكون بعد تاريخ البدء');
      return;
    }

    let schedule: ScheduleConfig;
    let dosesPerDay = 1;

    if (scheduleType === 'daily') {
      const cleanTimes = Array.from(new Set(dailyTimes.filter(Boolean))).sort();
      if (cleanTimes.length === 0) {
        setError('يرجى إضافة وقت واحد على الأقل للجرعة اليومية');
        return;
      }
      schedule = {
        type: 'daily',
        times: cleanTimes,
        intervalDays: Math.max(1, dailyIntervalDays),
      };
      dosesPerDay = cleanTimes.length;
    } else if (scheduleType === 'weekly') {
      if (weeklyDays.length === 0) {
        setError('يرجى اختيار يوم واحد على الأقل من أيام الأسبوع');
        return;
      }
      const cleanedPerDay: Record<number, string[]> = {};
      let maxCount = 1;
      for (const d of weeklyDays) {
        const t = Array.from(new Set((weeklyPerDayTimes[d] || ['21:00']).filter(Boolean))).sort();
        cleanedPerDay[d] = t.length > 0 ? t : ['21:00'];
        if (cleanedPerDay[d].length > maxCount) maxCount = cleanedPerDay[d].length;
      }
      schedule = {
        type: 'weekly',
        daysOfWeek: weeklyDays,
        perDayTimes: cleanedPerDay,
        intervalWeeks: Math.max(1, weeklyIntervalWeeks),
      };
      dosesPerDay = maxCount;
    } else if (scheduleType === 'monthly') {
      if (monthlyDays.length === 0 && !includeFirstDay && !includeLastDay) {
        setError('يرجى اختيار تاريخ واحد على الأقل من الشهر (أو أول/آخر الشهر)');
        return;
      }
      const cleanTimes = Array.from(new Set(monthlyTimes.filter(Boolean))).sort();
      schedule = {
        type: 'monthly',
        daysOfMonth: monthlyDays,
        includeFirstDay,
        includeLastDay,
        intervalMonths: Math.max(1, monthlyIntervalMonths),
        times: cleanTimes.length > 0 ? cleanTimes : ['10:00'],
        perDateTimes: monthlyPerDateTimes,
      };
      dosesPerDay = cleanTimes.length || 1;
    } else {
      const safeHours = Math.max(1, Math.min(24, Number(intervalHours) || 8));
      schedule = {
        type: 'interval_hours',
        intervalHours: safeHours,
        firstDoseTime: firstDoseTime || '06:00',
      };
      dosesPerDay = Math.max(1, Math.floor(24 / safeHours));
    }

    const nowIso = new Date().toISOString();
    const med: Medication = {
      id: editingMedication?.id || `med_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      userId,
      name: name.trim(),
      dosage: dosage.trim(),
      quantity: quantity.trim() || 'قرص واحد',
      instructions: instructions.trim(),
      imageDataUrl,
      dosesPerDay,
      startDate,
      endDate: endDate || undefined,
      schedule,
      notes: notes.trim() || undefined,
      color,
      active: editingMedication?.active ?? true,
      createdAt: editingMedication?.createdAt || nowIso,
      updatedAt: nowIso,
    };

    onSave(med);
  };

  const modalBg = dark ? 'bg-[#12151C] text-white' : 'bg-[#F4F7FA] text-[#102A43]';
  const cardBg = dark ? 'bg-[#1A1D24] border-[#262B36]' : 'bg-white border-slate-200';
  const inputClass = dark
    ? 'bg-[#12151C] border-[#2A303C] text-white placeholder-[#7D838E] focus:border-[#5595F7]'
    : 'bg-[#F8FAFC] border-slate-200 text-[#102A43] placeholder-slate-400 focus:border-[#1565C0] focus:bg-white';

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs">
      <div
        className={`w-full max-w-2xl max-h-[94vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl shadow-2xl ${modalBg}`}
      >
        {/* Sticky Header */}
        <div
          className={`sticky top-0 z-10 flex items-center justify-between px-5 py-4 border-b ${
            dark ? 'bg-[#12151C]/95 border-[#262B36]' : 'bg-white/95 border-slate-200'
          } backdrop-blur-md`}
        >
          <h2 className="text-lg font-extrabold">
            {editingMedication ? 'تعديل الدواء والجدول' : 'إضافة دواء جديد'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-slate-200/40 dark:hover:bg-white/10 cursor-pointer"
            aria-label="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-5">
          {/* Basic Medication Info */}
          <div className={`rounded-2xl p-4 border space-y-4 ${cardBg}`}>
            <h3 className="text-sm font-extrabold text-[#1565C0] dark:text-[#60A5FA]">
              1. معلومات الدواء الأساسية
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold mb-1.5">اسم الدواء *</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="مثال: باراسيتامول / أوغمنتين"
                  className={`w-full px-4 py-3 rounded-xl border text-sm outline-none ${inputClass}`}
                />
              </div>

              <div>
                <label className="block text-xs font-bold mb-1.5">الجرعة *</label>
                <input
                  type="text"
                  value={dosage}
                  onChange={(e) => setDosage(e.target.value)}
                  placeholder="مثال: 500 ملغ"
                  className={`w-full px-4 py-3 rounded-xl border text-sm outline-none ${inputClass}`}
                />
              </div>

              <div>
                <label className="block text-xs font-bold mb-1.5">الكمية في كل مرة</label>
                <input
                  type="text"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  placeholder="مثال: قرص واحد / 5 مل"
                  className={`w-full px-4 py-3 rounded-xl border text-sm outline-none ${inputClass}`}
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold mb-1.5">تعليمات الاستخدام</label>
                <input
                  type="text"
                  value={instructions}
                  onChange={(e) => setInstructions(e.target.value)}
                  placeholder="مثال: بعد الأكل مع كوب ماء"
                  className={`w-full px-4 py-3 rounded-xl border text-sm outline-none ${inputClass}`}
                />
              </div>

              <div>
                <label className="block text-xs font-bold mb-1.5">صورة الدواء (اختياري)</label>
                <label
                  className={`flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-dashed text-xs font-bold cursor-pointer ${inputClass}`}
                >
                  <ImagePlus className="w-4 h-4 text-[#1565C0]" />
                  {imageDataUrl ? 'تغيير الصورة' : 'رفع صورة'}
                  <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
                </label>
                {imageDataUrl && (
                  <div className="mt-2 flex items-center gap-2">
                    <img
                      src={imageDataUrl}
                      alt="معاينة الدواء"
                      className="w-12 h-12 rounded-xl object-cover border"
                    />
                    <button
                      type="button"
                      onClick={() => setImageDataUrl(undefined)}
                      className="text-xs text-rose-500 font-bold cursor-pointer"
                    >
                      حذف الصورة
                    </button>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold mb-1.5">لون التمييز</label>
                <div className="flex items-center gap-2 pt-1.5">
                  {MED_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setColor(c)}
                      className={`w-7 h-7 rounded-full transition cursor-pointer ${
                        color === c ? 'ring-2 ring-offset-2 ring-[#1565C0] scale-110' : ''
                      }`}
                      style={{ backgroundColor: c }}
                      aria-label={`لون ${c}`}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Dates */}
          <div className={`rounded-2xl p-4 border space-y-3 ${cardBg}`}>
            <h3 className="text-sm font-extrabold text-[#1565C0] dark:text-[#60A5FA] flex items-center gap-1.5">
              <Calendar className="w-4 h-4" />
              2. مدة العلاج
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold mb-1.5">تاريخ البدء *</label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className={`w-full px-4 py-2.5 rounded-xl border text-sm outline-none ${inputClass}`}
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">تاريخ الانتهاء (اختياري)</label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  min={startDate}
                  className={`w-full px-4 py-2.5 rounded-xl border text-sm outline-none ${inputClass}`}
                />
              </div>
            </div>
          </div>

          {/* Advanced Scheduling System */}
          <div className={`rounded-2xl p-4 border space-y-4 ${cardBg}`}>
            <h3 className="text-sm font-extrabold text-[#1565C0] dark:text-[#60A5FA] flex items-center gap-1.5">
              <Repeat className="w-4 h-4" />
              3. نظام الجدولة المتقدم
            </h3>

            {/* 4 Schedule Mode Selector */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[
                { id: 'daily' as ScheduleType, label: 'جدول يومي' },
                { id: 'weekly' as ScheduleType, label: 'جدول أسبوعي' },
                { id: 'monthly' as ScheduleType, label: 'جدول شهري' },
                { id: 'interval_hours' as ScheduleType, label: 'كل عدة ساعات' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setScheduleType(tab.id)}
                  className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition cursor-pointer ${
                    scheduleType === tab.id
                      ? 'bg-[#1565C0] text-white border-[#1565C0] shadow-sm'
                      : dark
                      ? 'bg-[#12151C] border-[#2A303C] text-slate-300'
                      : 'bg-slate-50 border-slate-200 text-slate-700'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* A. DAILY */}
            {scheduleType === 'daily' && (
              <div className="space-y-3 pt-1">
                <div>
                  <label className="block text-xs font-bold mb-1.5">التكرار كل (عدد الأيام)</label>
                  <div className="flex items-center gap-2">
                    {[1, 2, 3].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setDailyIntervalDays(n)}
                        className={`px-3.5 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                          dailyIntervalDays === n
                            ? 'bg-[#5595F7] text-white border-[#5595F7]'
                            : inputClass
                        }`}
                      >
                        {n === 1 ? 'كل يوم' : n === 2 ? 'كل يومين' : `كل ${n} أيام`}
                      </button>
                    ))}
                    <input
                      type="number"
                      min={1}
                      max={30}
                      value={dailyIntervalDays}
                      onChange={(e) => setDailyIntervalDays(Math.max(1, Number(e.target.value) || 1))}
                      className={`w-20 px-3 py-2 rounded-xl border text-xs text-center ${inputClass}`}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-xs font-bold">
                      أوقات الجرعات اليومية ({dailyTimes.length} جرعات/يوم)
                    </label>
                    <button
                      type="button"
                      onClick={() => setDailyTimes([...dailyTimes, '14:00'])}
                      className="text-xs font-bold text-[#1565C0] dark:text-[#60A5FA] flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" /> إضافة وقت
                    </button>
                  </div>
                  <div className="space-y-2">
                    {dailyTimes.map((t, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <Clock className="w-4 h-4 text-[#1565C0]" />
                        <input
                          type="time"
                          value={t}
                          onChange={(e) => {
                            const next = [...dailyTimes];
                            next[idx] = e.target.value;
                            setDailyTimes(next);
                          }}
                          className={`flex-1 px-3 py-2 rounded-xl border text-sm ${inputClass}`}
                        />
                        <span className="text-xs font-semibold text-slate-400 w-16 text-center">
                          {formatTimeArabic(t)}
                        </span>
                        {dailyTimes.length > 1 && (
                          <button
                            type="button"
                            onClick={() => setDailyTimes(dailyTimes.filter((_, i) => i !== idx))}
                            className="p-2 text-rose-500 hover:bg-rose-500/10 rounded-lg cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* B. WEEKLY */}
            {scheduleType === 'weekly' && (
              <div className="space-y-4 pt-1">
                <div>
                  <label className="block text-xs font-bold mb-2">اختر أيام الأسبوع</label>
                  <div className="grid grid-cols-7 gap-1.5">
                    {ARABIC_DAYS.map((day) => {
                      const active = weeklyDays.includes(day.index);
                      return (
                        <button
                          key={day.index}
                          type="button"
                          onClick={() => toggleWeeklyDay(day.index)}
                          className={`py-2.5 rounded-xl text-[11px] font-bold border transition cursor-pointer ${
                            active
                              ? 'bg-[#1565C0] text-white border-[#1565C0]'
                              : inputClass
                          }`}
                        >
                          {day.short}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1.5">التكرار الأسبوعي</label>
                  <div className="flex items-center gap-2">
                    {[1, 2, 3, 4].map((w) => (
                      <button
                        key={w}
                        type="button"
                        onClick={() => setWeeklyIntervalWeeks(w)}
                        className={`px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                          weeklyIntervalWeeks === w
                            ? 'bg-[#5595F7] text-white border-[#5595F7]'
                            : inputClass
                        }`}
                      >
                        {w === 1 ? 'كل أسبوع' : w === 2 ? 'كل أسبوعين' : `كل ${w} أسابيع`}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Per-day custom times */}
                {weeklyDays.length > 0 && (
                  <div className="space-y-2.5">
                    <label className="block text-xs font-bold">
                      أوقات كل يوم (يمكنك تخصيص وقت مختلف لكل يوم)
                    </label>
                    {ARABIC_DAYS.filter((d) => weeklyDays.includes(d.index)).map((day) => {
                      const times = weeklyPerDayTimes[day.index] || ['21:00'];
                      return (
                        <div
                          key={day.index}
                          className={`p-3 rounded-xl border space-y-2 ${
                            dark ? 'bg-[#12151C] border-[#262B36]' : 'bg-slate-50 border-slate-200'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-extrabold text-[#1565C0] dark:text-[#60A5FA]">
                              يوم {day.full}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setWeeklyPerDayTimes({
                                  ...weeklyPerDayTimes,
                                  [day.index]: [...times, '09:00'],
                                })
                              }
                              className="text-[11px] font-bold text-[#1565C0] dark:text-[#60A5FA] cursor-pointer"
                            >
                              + وقت آخر
                            </button>
                          </div>
                          {times.map((t, idx) => (
                            <div key={idx} className="flex items-center gap-2">
                              <input
                                type="time"
                                value={t}
                                onChange={(e) => {
                                  const updated = [...times];
                                  updated[idx] = e.target.value;
                                  setWeeklyPerDayTimes({
                                    ...weeklyPerDayTimes,
                                    [day.index]: updated,
                                  });
                                }}
                                className={`flex-1 px-3 py-1.5 rounded-lg border text-xs ${inputClass}`}
                              />
                              <span className="text-[11px] text-slate-400 w-14 text-center">
                                {formatTimeArabic(t)}
                              </span>
                              {times.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setWeeklyPerDayTimes({
                                      ...weeklyPerDayTimes,
                                      [day.index]: times.filter((_, i) => i !== idx),
                                    })
                                  }
                                  className="text-rose-500 p-1 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* C. MONTHLY */}
            {scheduleType === 'monthly' && (
              <div className="space-y-4 pt-1">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setIncludeFirstDay(!includeFirstDay)}
                    className={`px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                      includeFirstDay ? 'bg-[#1565C0] text-white border-[#1565C0]' : inputClass
                    }`}
                  >
                    أول يوم من كل شهر
                  </button>
                  <button
                    type="button"
                    onClick={() => setIncludeLastDay(!includeLastDay)}
                    className={`px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                      includeLastDay ? 'bg-[#1565C0] text-white border-[#1565C0]' : inputClass
                    }`}
                  >
                    آخر يوم من كل شهر
                  </button>
                </div>

                <div>
                  <label className="block text-xs font-bold mb-2">
                    أو اختر أياماً محددة من الشهر (1 – 31)
                  </label>
                  <div className="grid grid-cols-7 gap-1.5">
                    {Array.from({ length: 31 }, (_, i) => i + 1).map((dayNum) => {
                      const active = monthlyDays.includes(dayNum);
                      return (
                        <button
                          key={dayNum}
                          type="button"
                          onClick={() => toggleMonthlyDay(dayNum)}
                          className={`py-2 rounded-lg text-xs font-bold border cursor-pointer ${
                            active ? 'bg-[#1565C0] text-white border-[#1565C0]' : inputClass
                          }`}
                        >
                          {dayNum}
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1.5">
                    ملاحظة: في الأشهر التي تقل عن 31 يوماً (مثل فبراير)، يتم ضبط اليوم تلقائياً على آخر يوم متاح في الشهر.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1.5">التكرار الشهري</label>
                  <div className="flex items-center gap-2">
                    {[1, 2, 3, 6].map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setMonthlyIntervalMonths(m)}
                        className={`px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                          monthlyIntervalMonths === m
                            ? 'bg-[#5595F7] text-white border-[#5595F7]'
                            : inputClass
                        }`}
                      >
                        {m === 1 ? 'كل شهر' : m === 2 ? 'كل شهرين' : `كل ${m} أشهر`}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-xs font-bold">أوقات الجرعة في الأيام المختارة</label>
                    <button
                      type="button"
                      onClick={() => setMonthlyTimes([...monthlyTimes, '18:00'])}
                      className="text-xs font-bold text-[#1565C0] dark:text-[#60A5FA] cursor-pointer"
                    >
                      + إضافة وقت
                    </button>
                  </div>
                  <div className="space-y-2">
                    {monthlyTimes.map((t, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <input
                          type="time"
                          value={t}
                          onChange={(e) => {
                            const next = [...monthlyTimes];
                            next[idx] = e.target.value;
                            setMonthlyTimes(next);
                          }}
                          className={`flex-1 px-3 py-2 rounded-xl border text-sm ${inputClass}`}
                        />
                        <span className="text-xs text-slate-400 w-16 text-center">
                          {formatTimeArabic(t)}
                        </span>
                        {monthlyTimes.length > 1 && (
                          <button
                            type="button"
                            onClick={() => setMonthlyTimes(monthlyTimes.filter((_, i) => i !== idx))}
                            className="p-2 text-rose-500 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Optional per-date custom time override */}
                {monthlyDays.length > 1 && (
                  <div className="space-y-2">
                    <label className="block text-xs font-bold">
                      تخصيص وقت مختلف لكل تاريخ (اختياري)
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {monthlyDays.map((d) => {
                        const key = String(d);
                        const customVal = monthlyPerDateTimes[key]?.[0] || monthlyTimes[0] || '10:00';
                        return (
                          <div key={d} className="flex items-center gap-2">
                            <span className="text-xs font-bold w-14">يوم {d}:</span>
                            <input
                              type="time"
                              value={customVal}
                              onChange={(e) =>
                                setMonthlyPerDateTimes({
                                  ...monthlyPerDateTimes,
                                  [key]: [e.target.value],
                                })
                              }
                              className={`flex-1 px-2.5 py-1.5 rounded-lg border text-xs ${inputClass}`}
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* D. EVERY FEW HOURS */}
            {scheduleType === 'interval_hours' && (
              <div className="space-y-4 pt-1">
                <div>
                  <label className="block text-xs font-bold mb-2">الفاصل الزمني بين الجرعات</label>
                  <div className="flex flex-wrap items-center gap-2">
                    {[4, 6, 8, 12].map((h) => (
                      <button
                        key={h}
                        type="button"
                        onClick={() => setIntervalHours(h)}
                        className={`px-3.5 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                          intervalHours === h
                            ? 'bg-[#1565C0] text-white border-[#1565C0]'
                            : inputClass
                        }`}
                      >
                        كل {h} ساعات
                      </button>
                    ))}
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-semibold">مخصص:</span>
                      <input
                        type="number"
                        min={1}
                        max={24}
                        value={intervalHours}
                        onChange={(e) =>
                          setIntervalHours(Math.max(1, Math.min(24, Number(e.target.value) || 1)))
                        }
                        className={`w-16 px-2.5 py-2 rounded-xl border text-xs text-center ${inputClass}`}
                      />
                      <span className="text-xs">ساعة</span>
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1.5">وقت الجرعة الأولى</label>
                  <div className="flex items-center gap-3">
                    <input
                      type="time"
                      value={firstDoseTime}
                      onChange={(e) => setFirstDoseTime(e.target.value)}
                      className={`flex-1 px-4 py-2.5 rounded-xl border text-sm ${inputClass}`}
                    />
                    <span className="text-xs font-bold text-[#1565C0] dark:text-[#60A5FA]">
                      {formatTimeArabic(firstDoseTime)}
                    </span>
                  </div>
                </div>

                {/* Live Calculated Doses Preview */}
                <div
                  className={`p-3.5 rounded-xl border ${
                    dark ? 'bg-[#172133] border-[#26324A]' : 'bg-[#EBF4FF] border-[#BFDBFE]'
                  }`}
                >
                  <p className="text-xs font-extrabold text-[#1565C0] dark:text-[#60A5FA] mb-2">
                    الجرعات المحسوبة تلقائياً ليوم البدء:
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {previewHourlyTimes.map((t) => (
                      <span
                        key={t}
                        className="px-3 py-1 rounded-full bg-[#1565C0] text-white text-xs font-bold"
                      >
                        {formatTimeArabic(t)}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Notes */}
          <div className={`rounded-2xl p-4 border ${cardBg}`}>
            <label className="block text-xs font-bold mb-1.5">ملاحظات إضافية</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="أي ملاحظات من الطبيب أو الصيدلي..."
              className={`w-full px-4 py-2.5 rounded-xl border text-sm outline-none resize-none ${inputClass}`}
            />
          </div>

          {error && (
            <p className="text-sm font-bold text-rose-500 bg-rose-500/10 px-4 py-2.5 rounded-xl">
              {error}
            </p>
          )}

          {/* Save / Cancel Buttons */}
          <div className="flex items-center gap-3 pt-1">
            <button
              type="submit"
              className="flex-1 py-3.5 rounded-2xl bg-[#1565C0] hover:bg-[#0D47A1] text-white font-bold text-sm shadow-md shadow-[#1565C0]/25 transition cursor-pointer"
            >
              {editingMedication ? 'حفظ التعديلات وتحديث التنبيهات' : 'حفظ الدواء وجدولة التنبيهات'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className={`px-5 py-3.5 rounded-2xl border font-bold text-sm cursor-pointer ${cardBg}`}
            >
              إلغاء
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
