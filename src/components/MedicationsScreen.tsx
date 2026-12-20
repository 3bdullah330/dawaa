import React, { useMemo, useState } from 'react';
import {
  CalendarPlus,
  CheckCircle2,
  Edit3,
  History,
  PauseCircle,
  Pill,
  PlayCircle,
  Plus,
  Search,
  Trash2,
  XCircle,
} from 'lucide-react';
import { DoseLog, Medication } from '../types';
import { downloadMedicationsICS } from '../utils/calendarExport';
import {
  addDays,
  describeScheduleArabic,
  formatDateYMD,
  formatTimeArabic,
  getScheduledDosesForDate,
} from '../utils/scheduler';

interface MedicationsScreenProps {
  medications: Medication[];
  logsByKey: Record<string, DoseLog>;
  initialSubTab?: 'meds' | 'history';
  onAddMedication: () => void;
  onEditMedication: (med: Medication) => void;
  onDeleteMedication: (medId: string) => void;
  onToggleActive: (med: Medication) => void;
  dark: boolean;
}

export const MedicationsScreen: React.FC<MedicationsScreenProps> = ({
  medications,
  logsByKey,
  initialSubTab = 'meds',
  onAddMedication,
  onEditMedication,
  onDeleteMedication,
  onToggleActive,
  dark,
}) => {
  const [subTab, setSubTab] = useState<'meds' | 'history'>(initialSubTab);
  const [periodFilter, setPeriodFilter] = useState<'day' | 'week' | 'month' | 'all'>('week');
  const [medNameFilter, setMedNameFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const todayYMD = formatDateYMD(new Date());
  const cardClass = dark
    ? 'bg-[#1A1D24] border-[#262B36] text-white'
    : 'bg-white border-slate-200/80 text-[#102A43]';
  const mutedText = dark ? 'text-[#8E96A4]' : 'text-[#627D98]';
  const inputClass = dark
    ? 'bg-[#12151C] border-[#2A303C] text-white'
    : 'bg-slate-50 border-slate-200 text-[#102A43]';

  const currentMeds = medications.filter((m) => m.active && (!m.endDate || m.endDate >= todayYMD));
  const previousMeds = medications.filter((m) => !m.active || (m.endDate && m.endDate < todayYMD));

  // Build history records combining explicit logs + past missed doses over the selected period
  const historyRecords = useMemo(() => {
    const now = new Date();
    const daysBack =
      periodFilter === 'day' ? 1 : periodFilter === 'week' ? 7 : periodFilter === 'month' ? 30 : 90;

    const map = new Map<
      string,
      {
        doseKey: string;
        medicationId: string;
        medicationName: string;
        dosage: string;
        scheduledDate: string;
        scheduledTime: string;
        status: 'taken' | 'missed';
        takenAt?: string;
      }
    >();

    // Add generated doses in window that are taken or missed
    for (let i = 0; i < daysBack; i++) {
      const ymd = formatDateYMD(addDays(now, -i));
      const doses = getScheduledDosesForDate(medications, logsByKey, ymd, now);
      for (const d of doses) {
        if (d.status === 'taken' || d.status === 'missed') {
          map.set(d.doseKey, {
            doseKey: d.doseKey,
            medicationId: d.medication.id,
            medicationName: d.medication.name,
            dosage: d.medication.dosage,
            scheduledDate: d.scheduledDate,
            scheduledTime: d.scheduledTime,
            status: d.status,
            takenAt: d.log?.takenAt,
          });
        }
      }
    }

    // Also include any saved logs (e.g. from previous medications)
    const minDate = formatDateYMD(addDays(now, -(daysBack - 1)));
    for (const log of Object.values(logsByKey)) {
      if (log.status !== 'taken' && log.status !== 'missed') continue;
      if (periodFilter !== 'all' && log.scheduledDate < minDate) continue;
      if (!map.has(log.doseKey)) {
        map.set(log.doseKey, {
          doseKey: log.doseKey,
          medicationId: log.medicationId,
          medicationName: log.medicationName,
          dosage: log.dosage,
          scheduledDate: log.scheduledDate,
          scheduledTime: log.scheduledTime,
          status: log.status,
          takenAt: log.takenAt,
        });
      }
    }

    let list = Array.from(map.values());
    if (medNameFilter !== 'all') {
      list = list.filter((r) => r.medicationName === medNameFilter);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      list = list.filter((r) => r.medicationName.toLowerCase().includes(q));
    }

    return list.sort((a, b) =>
      `${b.scheduledDate} ${b.scheduledTime}`.localeCompare(`${a.scheduledDate} ${a.scheduledTime}`)
    );
  }, [medications, logsByKey, periodFilter, medNameFilter, searchQuery]);

  const takenCount = historyRecords.filter((r) => r.status === 'taken').length;
  const missedCount = historyRecords.filter((r) => r.status === 'missed').length;

  const uniqueMedNames = useMemo(() => {
    const set = new Set<string>();
    medications.forEach((m) => set.add(m.name));
    Object.values(logsByKey).forEach((l) => set.add(l.medicationName));
    return Array.from(set);
  }, [medications, logsByKey]);

  const renderMedCard = (med: Medication) => (
    <div key={med.id} className={`rounded-2xl p-4 border space-y-3 ${cardClass}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div
            className="w-12 h-12 rounded-2xl flex items-center justify-center text-white shrink-0 overflow-hidden"
            style={{ backgroundColor: med.color || '#1565C0' }}
          >
            {med.imageDataUrl ? (
              <img src={med.imageDataUrl} alt={med.name} className="w-full h-full object-cover" />
            ) : (
              <Pill className="w-5 h-5" />
            )}
          </div>
          <div className="min-w-0">
            <h3 className="font-extrabold text-base truncate">{med.name}</h3>
            <p className={`text-xs mt-0.5 ${mutedText}`}>
              {med.dosage} • {med.quantity}
            </p>
            <p className="text-xs font-bold text-[#1565C0] dark:text-[#60A5FA] mt-1">
              {describeScheduleArabic(med)}
            </p>
            <p className={`text-[11px] mt-1 ${mutedText}`}>
              البدء: {med.startDate} {med.endDate ? `• الانتهاء: ${med.endDate}` : '• مستمر'}
            </p>
          </div>
        </div>
      </div>

      {med.instructions && (
        <p className={`text-xs px-3 py-2 rounded-xl ${dark ? 'bg-[#12151C]' : 'bg-slate-50'} ${mutedText}`}>
          التعليمات: {med.instructions}
        </p>
      )}

      <div className="flex items-center gap-2 pt-2 border-t border-slate-200/60 dark:border-[#262B36]">
        <button
          type="button"
          onClick={() => onEditMedication(med)}
          className="flex-1 py-2 rounded-xl text-xs font-bold bg-[#1565C0]/12 text-[#1565C0] dark:text-[#60A5FA] flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Edit3 className="w-3.5 h-3.5" /> تعديل
        </button>
        <button
          type="button"
          onClick={() => onToggleActive(med)}
          className={`flex-1 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
            med.active
              ? 'bg-amber-500/12 text-amber-600'
              : 'bg-emerald-500/12 text-emerald-600'
          }`}
        >
          {med.active ? (
            <>
              <PauseCircle className="w-3.5 h-3.5" /> إيقاف مؤقت
            </>
          ) : (
            <>
              <PlayCircle className="w-3.5 h-3.5" /> تفعيل
            </>
          )}
        </button>
        <button
          type="button"
          onClick={() => downloadMedicationsICS([med], `dawaa-${med.id}.ics`)}
          className="px-3 py-2 rounded-xl text-xs font-bold bg-indigo-500/12 text-indigo-600 dark:text-indigo-400 flex items-center justify-center gap-1 cursor-pointer"
          title="إضافة لتقويم الهاتف (يرن حتى والهاتف مغلق)"
        >
          <CalendarPlus className="w-3.5 h-3.5" /> للتقويم
        </button>
        <button
          type="button"
          onClick={() => {
            if (window.confirm(`هل تريد حذف الدواء "${med.name}" نهائياً؟`)) {
              onDeleteMedication(med.id);
            }
          }}
          className="px-3 py-2 rounded-xl text-xs font-bold bg-rose-500/12 text-rose-500 flex items-center justify-center cursor-pointer"
          aria-label="حذف الدواء"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
    </div>
  );

  return (
    <div className="space-y-4 pb-28 animate-fade-up">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-extrabold">الأدوية والسجل</h1>
        <button
          type="button"
          onClick={onAddMedication}
          className="px-3.5 py-2 rounded-xl bg-[#1565C0] text-white text-xs font-bold flex items-center gap-1.5 shadow-sm cursor-pointer"
        >
          <Plus className="w-4 h-4" /> إضافة دواء
        </button>
      </div>

      {/* Sub-tab Switcher */}
      <div className={`grid grid-cols-2 p-1.5 rounded-2xl border ${cardClass}`}>
        <button
          type="button"
          onClick={() => setSubTab('meds')}
          className={`py-2.5 rounded-xl text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
            subTab === 'meds' ? 'bg-[#1565C0] text-white' : mutedText
          }`}
        >
          <Pill className="w-4 h-4" /> أدويتي ({medications.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('history')}
          className={`py-2.5 rounded-xl text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
            subTab === 'history' ? 'bg-[#1565C0] text-white' : mutedText
          }`}
        >
          <History className="w-4 h-4" /> سجل الجرعات
        </button>
      </div>

      {/* MEDS LIST TAB */}
      {subTab === 'meds' && (
        <div className="space-y-5">
          {currentMeds.length > 0 && (
            <button
              type="button"
              onClick={() => downloadMedicationsICS(currentMeds, 'dawaa-all-reminders.ics')}
              className={`w-full p-3.5 rounded-2xl border flex items-center justify-between gap-3 text-right transition cursor-pointer ${
                dark
                  ? 'bg-[#172133] border-[#26324A] text-white hover:bg-[#1E2B42]'
                  : 'bg-[#EBF4FF] border-[#BFDBFE] text-[#102A43] hover:bg-[#DBEAFE]'
              }`}
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#1565C0] text-white flex items-center justify-center shrink-0">
                  <CalendarPlus className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-xs sm:text-sm font-extrabold text-[#1565C0] dark:text-[#60A5FA]">
                    مزامنة كل الأدوية مع تقويم الهاتف (.ics)
                  </div>
                  <div className={`text-[11px] ${mutedText}`}>
                    لتشغيل التنبيهات الصوتية على iPhone و Android حتى عند إغلاق التطبيق أو قفل الشاشة
                  </div>
                </div>
              </div>
            </button>
          )}

          <div>
            <h2 className="text-sm font-extrabold mb-2.5">الأدوية الحالية ({currentMeds.length})</h2>
            {currentMeds.length === 0 ? (
              <div className={`rounded-2xl p-7 border text-center ${cardClass}`}>
                <Pill className="w-9 h-9 mx-auto mb-2 text-slate-300" />
                <p className="text-sm font-bold">لا توجد أدوية حالية</p>
              </div>
            ) : (
              <div className="space-y-3">{currentMeds.map(renderMedCard)}</div>
            )}
          </div>

          {previousMeds.length > 0 && (
            <div>
              <h2 className="text-sm font-extrabold mb-2.5">الأدوية السابقة / المتوقفة ({previousMeds.length})</h2>
              <div className="space-y-3 opacity-80">{previousMeds.map(renderMedCard)}</div>
            </div>
          )}
        </div>
      )}

      {/* HISTORY TAB */}
      {subTab === 'history' && (
        <div className="space-y-4">
          {/* Summary */}
          <div className="grid grid-cols-2 gap-3">
            <div className={`rounded-2xl p-3.5 border flex items-center gap-3 ${cardClass}`}>
              <div className="w-10 h-10 rounded-xl bg-emerald-500/12 text-emerald-600 flex items-center justify-center">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xl font-extrabold text-emerald-600">{takenCount}</div>
                <div className={`text-xs font-semibold ${mutedText}`}>جرعات مكتملة</div>
              </div>
            </div>
            <div className={`rounded-2xl p-3.5 border flex items-center gap-3 ${cardClass}`}>
              <div className="w-10 h-10 rounded-xl bg-rose-500/12 text-rose-500 flex items-center justify-center">
                <XCircle className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xl font-extrabold text-rose-500">{missedCount}</div>
                <div className={`text-xs font-semibold ${mutedText}`}>جرعات فائتة</div>
              </div>
            </div>
          </div>

          {/* Filters */}
          <div className={`rounded-2xl p-3.5 border space-y-3 ${cardClass}`}>
            <div className="grid grid-cols-4 gap-1.5">
              {[
                { id: 'day' as const, label: 'اليوم' },
                { id: 'week' as const, label: 'أسبوع' },
                { id: 'month' as const, label: 'شهر' },
                { id: 'all' as const, label: 'الكل' },
              ].map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPeriodFilter(p.id)}
                  className={`py-2 rounded-xl text-xs font-bold cursor-pointer ${
                    periodFilter === p.id ? 'bg-[#1565C0] text-white' : inputClass
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div className="relative">
                <Search className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="بحث باسم الدواء..."
                  className={`w-full pr-9 pl-3 py-2 rounded-xl border text-xs outline-none ${inputClass}`}
                />
              </div>
              <select
                value={medNameFilter}
                onChange={(e) => setMedNameFilter(e.target.value)}
                className={`w-full px-3 py-2 rounded-xl border text-xs outline-none ${inputClass}`}
              >
                <option value="all">جميع الأدوية</option>
                {uniqueMedNames.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* History List */}
          {historyRecords.length === 0 ? (
            <div className={`rounded-2xl p-8 border text-center ${cardClass}`}>
              <History className="w-9 h-9 mx-auto mb-2 text-slate-300" />
              <p className="text-sm font-bold">لا توجد سجلات جرعات في هذه الفترة</p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {historyRecords.map((rec) => (
                <div
                  key={rec.doseKey}
                  className={`rounded-2xl p-3.5 border flex items-center justify-between gap-3 ${cardClass}`}
                >
                  <div>
                    <h4 className="font-bold text-sm">{rec.medicationName}</h4>
                    <p className={`text-xs ${mutedText}`}>
                      {rec.dosage} • {rec.scheduledDate} — {formatTimeArabic(rec.scheduledTime)}
                    </p>
                    {rec.status === 'taken' && rec.takenAt && (
                      <p className="text-[11px] text-emerald-600 font-semibold mt-0.5">
                        تم التناول في:{' '}
                        {new Date(rec.takenAt).toLocaleString('ar-SA', {
                          hour: '2-digit',
                          minute: '2-digit',
                          day: 'numeric',
                          month: 'short',
                        })}
                      </p>
                    )}
                  </div>
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-bold shrink-0 ${
                      rec.status === 'taken'
                        ? 'bg-emerald-500/15 text-emerald-600'
                        : 'bg-rose-500/15 text-rose-500'
                    }`}
                  >
                    {rec.status === 'taken' ? 'مكتملة ✓' : 'فائتة ✕'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
