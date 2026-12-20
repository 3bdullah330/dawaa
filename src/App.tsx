import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CalendarDays, Home, Pill, User } from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { AppTab, DoseLog, Medication, ScheduledDose, UserAccount } from './types';
import {
  DEFAULT_SETTINGS,
  deleteDoseLogsForMedication,
  deleteMedication,
  getDoseLogs,
  getMedications,
  getSessionUserId,
  getUsers,
  saveDoseLog,
  saveMedication,
  saveUsers,
  setSessionUserId,
} from './services/storage';
import {
  formatDateYMD,
  getScheduledDosesForDate,
  getUpcomingDoses,
} from './utils/scheduler';
import {
  fireImmediateReminder,
  registerServiceWorker,
  syncScheduledNotifications,
} from './services/notifications';
import { AuthScreen } from './components/AuthScreen';
import { HomeScreen } from './components/HomeScreen';
import { CalendarScreen } from './components/CalendarScreen';
import { MedicationsScreen } from './components/MedicationsScreen';
import { ProfileSettingsScreen } from './components/ProfileSettingsScreen';
import { AddMedicationModal } from './components/AddMedicationModal';
import { ReminderAlertModal } from './components/ReminderAlertModal';

export const App: React.FC = () => {
  const [user, setUser] = useState<UserAccount | null>(() => {
    const sid = getSessionUserId();
    if (!sid) return null;
    return getUsers().find((u) => u.id === sid) || null;
  });

  const [authThemeDark, setAuthThemeDark] = useState(false);
  const dark = user ? user.settings.theme === 'dark' : authThemeDark;

  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [medsSubTab, setMedsSubTab] = useState<'meds' | 'history'>('meds');
  const [medications, setMedications] = useState<Medication[]>([]);
  const [logsByKey, setLogsByKey] = useState<Record<string, DoseLog>>({});
  const [nowTick, setNowTick] = useState<number>(() => Date.now());

  const [showAddModal, setShowAddModal] = useState(false);
  const [editingMed, setEditingMed] = useState<Medication | null>(null);
  const [activeDoseModal, setActiveDoseModal] = useState<{
    dose: ScheduledDose;
    isLiveAlarm: boolean;
  } | null>(null);
  const [scheduledCount, setScheduledCount] = useState(0);

  // Track already-fired reminders in memory to prevent duplicates
  const firedKeysRef = useRef<Set<string>>(new Set());

  // Load user's medications and logs when logged in
  useEffect(() => {
    if (!user) {
      setMedications([]);
      setLogsByKey({});
      return;
    }
    setMedications(getMedications(user.id));
    setLogsByKey(getDoseLogs(user.id));
  }, [user?.id]);

  // Register Service Worker on mount
  useEffect(() => {
    registerServiceWorker();
  }, []);

  // Compute today's doses and upcoming doses
  const todayYMD = formatDateYMD(new Date(nowTick));
  const todayDoses = useMemo(
    () =>
      getScheduledDosesForDate(
        medications,
        logsByKey,
        todayYMD,
        new Date(nowTick),
        user?.settings.missedGraceMinutes ?? 30
      ),
    [medications, logsByKey, todayYMD, nowTick, user?.settings.missedGraceMinutes]
  );

  const upcomingDoses = useMemo(
    () => getUpcomingDoses(medications, logsByKey, 14, new Date(nowTick)),
    [medications, logsByKey, nowTick]
  );

  // Sync scheduled local notifications whenever medications, logs, or settings change
  useEffect(() => {
    if (!user) return;
    syncScheduledNotifications(upcomingDoses, user.settings).then(setScheduledCount);
  }, [user, upcomingDoses]);

  const handleMarkTaken = useCallback(
    (dose: ScheduledDose) => {
      if (!user) return;
      const nowIso = new Date().toISOString();
      const log: DoseLog = {
        doseKey: dose.doseKey,
        userId: user.id,
        medicationId: dose.medication.id,
        medicationName: dose.medication.name,
        dosage: dose.medication.dosage,
        scheduledDate: dose.scheduledDate,
        scheduledTime: dose.scheduledTime,
        scheduledIso: dose.scheduledIso,
        status: 'taken',
        takenAt: nowIso,
        updatedAt: nowIso,
      };
      saveDoseLog(log);
      setLogsByKey((prev) => ({ ...prev, [log.doseKey]: log }));
    },
    [user]
  );

  const handleMarkMissed = useCallback(
    (dose: ScheduledDose) => {
      if (!user) return;
      const nowIso = new Date().toISOString();
      const log: DoseLog = {
        doseKey: dose.doseKey,
        userId: user.id,
        medicationId: dose.medication.id,
        medicationName: dose.medication.name,
        dosage: dose.medication.dosage,
        scheduledDate: dose.scheduledDate,
        scheduledTime: dose.scheduledTime,
        scheduledIso: dose.scheduledIso,
        status: 'missed',
        updatedAt: nowIso,
      };
      saveDoseLog(log);
      setLogsByKey((prev) => ({ ...prev, [log.doseKey]: log }));
    },
    [user]
  );

  const handleSnooze = useCallback(
    (dose: ScheduledDose) => {
      if (!user) return;
      const mins = user.settings.snoozeMinutes || 10;
      const snoozedUntil = new Date(Date.now() + mins * 60 * 1000).toISOString();
      const nowIso = new Date().toISOString();
      const log: DoseLog = {
        doseKey: dose.doseKey,
        userId: user.id,
        medicationId: dose.medication.id,
        medicationName: dose.medication.name,
        dosage: dose.medication.dosage,
        scheduledDate: dose.scheduledDate,
        scheduledTime: dose.scheduledTime,
        scheduledIso: dose.scheduledIso,
        status: 'snoozed',
        snoozedUntil,
        updatedAt: nowIso,
      };
      // Allow reminder to fire again when snooze expires
      firedKeysRef.current.delete(`${dose.doseKey}__snooze`);
      saveDoseLog(log);
      setLogsByKey((prev) => ({ ...prev, [log.doseKey]: log }));
    },
    [user]
  );

  // Foreground & background-tab reminder checker (runs every 10 seconds)
  useEffect(() => {
    if (!user || !user.settings.remindersEnabled) return;

    const checkDueReminders = () => {
      const now = Date.now();
      setNowTick(now);

      const doses = getScheduledDosesForDate(
        medications,
        logsByKey,
        formatDateYMD(new Date(now)),
        new Date(now),
        user.settings.missedGraceMinutes
      );

      for (const dose of doses) {
        if (dose.status === 'taken' || dose.status === 'missed') continue;

        let targetTs = dose.scheduledDateObj.getTime();
        let fireToken = dose.doseKey;

        if (dose.status === 'snoozed' && dose.log?.snoozedUntil) {
          targetTs = new Date(dose.log.snoozedUntil).getTime();
          fireToken = `${dose.doseKey}__snooze__${dose.log.snoozedUntil}`;
        }

        // Trigger if within [0, 60s] past target time and not yet fired
        const diff = now - targetTs;
        if (diff >= 0 && diff <= 60 * 1000 && !firedKeysRef.current.has(fireToken)) {
          firedKeysRef.current.add(fireToken);
          fireImmediateReminder(
            {
              doseKey: dose.doseKey,
              medicationId: dose.medication.id,
              medicationName: dose.medication.name,
              dosage: dose.medication.dosage,
              quantity: dose.medication.quantity,
              scheduledTime: dose.scheduledTime,
              scheduledIso: dose.scheduledIso,
            },
            user.settings
          );
          setActiveDoseModal({ dose, isLiveAlarm: true });
        }
      }
    };

    const interval = window.setInterval(checkDueReminders, 10000);
    return () => window.clearInterval(interval);
  }, [user, medications, logsByKey]);

  // Listen for Service Worker notification action clicks ("taken" / "snooze")
  useEffect(() => {
    if (!user || typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    const handler = (event: MessageEvent) => {
      if (event.data?.type !== 'DAWAA_NOTIFICATION_ACTION') return;
      const { action, doseKey } = event.data;
      const target = todayDoses.find((d) => d.doseKey === doseKey);
      if (!target) return;
      if (action === 'taken') handleMarkTaken(target);
      else if (action === 'snooze') handleSnooze(target);
      else setActiveDoseModal({ dose: target, isLiveAlarm: false });
    };
    navigator.serviceWorker.addEventListener('message', handler);
    return () => navigator.serviceWorker.removeEventListener('message', handler);
  }, [user, todayDoses, handleMarkTaken, handleSnooze]);

  // Listen for Native Capacitor notification action clicks
  useEffect(() => {
    if (!user || !Capacitor.isNativePlatform()) return;
    const subPromise = LocalNotifications.addListener('localNotificationActionPerformed', (ev) => {
      const doseKey = ev.notification.extra?.doseKey;
      const target = todayDoses.find((d) => d.doseKey === doseKey);
      if (!target) return;
      if (ev.actionId === 'taken') handleMarkTaken(target);
      else if (ev.actionId === 'snooze') handleSnooze(target);
      else setActiveDoseModal({ dose: target, isLiveAlarm: true });
    });
    return () => {
      subPromise.then((h) => h.remove()).catch(() => {});
    };
  }, [user, todayDoses, handleMarkTaken, handleSnooze]);

  const handleSaveMedication = (med: Medication) => {
    saveMedication(med);
    setMedications((prev) => {
      const idx = prev.findIndex((m) => m.id === med.id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = med;
        return copy;
      }
      return [...prev, med];
    });
    setShowAddModal(false);
    setEditingMed(null);
  };

  const handleDeleteMedication = (medId: string) => {
    deleteMedication(medId);
    deleteDoseLogsForMedication(medId);
    setMedications((prev) => prev.filter((m) => m.id !== medId));
    setLogsByKey((prev) => {
      const next = { ...prev };
      for (const k of Object.keys(next)) {
        if (next[k].medicationId === medId) delete next[k];
      }
      return next;
    });
  };

  const handleToggleMedActive = (med: Medication) => {
    const updated = { ...med, active: !med.active, updatedAt: new Date().toISOString() };
    handleSaveMedication(updated);
  };

  const handleUpdateUser = (updated: UserAccount) => {
    const users = getUsers();
    const nextUsers = users.map((u) => (u.id === updated.id ? updated : u));
    saveUsers(nextUsers);
    setUser(updated);
  };

  const handleToggleTheme = () => {
    if (!user) {
      setAuthThemeDark(!authThemeDark);
      return;
    }
    const nextTheme = user.settings.theme === 'dark' ? 'light' : 'dark';
    handleUpdateUser({
      ...user,
      settings: { ...user.settings, theme: nextTheme },
    });
  };

  const handleTestReminder = () => {
    if (!user) return;
    const sampleDose: ScheduledDose = upcomingDoses[0] ||
      todayDoses[0] || {
        doseKey: `test_${Date.now()}`,
        medication: {
          id: 'test',
          userId: user.id,
          name: 'فيتامين د3 (تنبيه تجريبي)',
          dosage: '1000 وحدة دولية',
          quantity: 'كبسولة واحدة',
          instructions: 'بعد الإفطار مع كوب ماء',
          dosesPerDay: 1,
          startDate: todayYMD,
          schedule: { type: 'daily', times: ['08:00'], intervalDays: 1 },
          color: '#1565C0',
          active: true,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
        scheduledDate: todayYMD,
        scheduledTime: new Date().toTimeString().slice(0, 5),
        scheduledDateObj: new Date(),
        scheduledIso: new Date().toISOString(),
        status: 'upcoming',
      };

    fireImmediateReminder(
      {
        doseKey: sampleDose.doseKey,
        medicationId: sampleDose.medication.id,
        medicationName: sampleDose.medication.name,
        dosage: sampleDose.medication.dosage,
        quantity: sampleDose.medication.quantity,
        scheduledTime: sampleDose.scheduledTime,
        scheduledIso: sampleDose.scheduledIso,
      },
      user.settings || DEFAULT_SETTINGS
    );
    setActiveDoseModal({ dose: sampleDose, isLiveAlarm: true });
  };

  const handleLogout = () => {
    setSessionUserId(null);
    setUser(null);
    setActiveTab('home');
  };

  if (!user) {
    return (
      <AuthScreen
        onLogin={(loggedIn) => setUser(loggedIn)}
        dark={authThemeDark}
        onToggleTheme={() => setAuthThemeDark(!authThemeDark)}
      />
    );
  }

  return (
    <div
      className={`min-h-screen transition-colors ${
        dark ? 'bg-[#0F1115] text-white' : 'bg-[#F4F7FA] text-[#102A43]'
      }`}
    >
      {/* Responsive Mobile + Tablet Container */}
      <main className="max-w-2xl mx-auto px-4 sm:px-6 pt-5">
        {activeTab === 'home' && (
          <HomeScreen
            user={user}
            todayDoses={todayDoses}
            upcomingDoses={upcomingDoses}
            onAddMedication={() => {
              setEditingMed(null);
              setShowAddModal(true);
            }}
            onMarkTaken={handleMarkTaken}
            onMarkMissed={handleMarkMissed}
            onSnooze={handleSnooze}
            onSelectDose={(dose) => setActiveDoseModal({ dose, isLiveAlarm: false })}
            onOpenHistory={() => {
              setMedsSubTab('history');
              setActiveTab('medications');
            }}
            onTestReminder={handleTestReminder}
            dark={dark}
            onToggleTheme={handleToggleTheme}
          />
        )}

        {activeTab === 'schedule' && (
          <CalendarScreen
            medications={medications}
            logsByKey={logsByKey}
            onMarkTaken={handleMarkTaken}
            onSnooze={handleSnooze}
            onSelectDose={(dose) => setActiveDoseModal({ dose, isLiveAlarm: false })}
            dark={dark}
          />
        )}

        {activeTab === 'medications' && (
          <MedicationsScreen
            key={medsSubTab}
            medications={medications}
            logsByKey={logsByKey}
            initialSubTab={medsSubTab}
            onAddMedication={() => {
              setEditingMed(null);
              setShowAddModal(true);
            }}
            onEditMedication={(med) => {
              setEditingMed(med);
              setShowAddModal(true);
            }}
            onDeleteMedication={handleDeleteMedication}
            onToggleActive={handleToggleMedActive}
            dark={dark}
          />
        )}

        {activeTab === 'profile' && (
          <ProfileSettingsScreen
            user={user}
            scheduledCount={scheduledCount}
            onUpdateUser={handleUpdateUser}
            onTestReminder={handleTestReminder}
            onLogout={handleLogout}
            dark={dark}
          />
        )}
      </main>

      {/* Fixed Bottom Navigation Bar (4 Main Sections) */}
      <nav
        aria-label="التنقل الرئيسي"
        className={`fixed bottom-0 inset-x-0 z-40 border-t backdrop-blur-lg ${
          dark
            ? 'bg-[#12151C]/95 border-[#262B36]'
            : 'bg-white/95 border-slate-200/90'
        }`}
      >
        <div className="max-w-2xl mx-auto grid grid-cols-4 px-2 py-2">
          {[
            { id: 'home' as AppTab, label: 'الرئيسية', Icon: Home },
            { id: 'schedule' as AppTab, label: 'المواعيد', Icon: CalendarDays },
            { id: 'medications' as AppTab, label: 'الأدوية', Icon: Pill },
            { id: 'profile' as AppTab, label: 'حسابي', Icon: User },
          ].map(({ id, label, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  if (id === 'medications') setMedsSubTab('meds');
                  setActiveTab(id);
                }}
                className={`flex flex-col items-center justify-center py-1.5 rounded-2xl transition cursor-pointer ${
                  active
                    ? 'text-[#1565C0] dark:text-[#5595F7] bg-[#1565C0]/10 font-extrabold'
                    : dark
                    ? 'text-[#8E96A4] hover:text-white'
                    : 'text-[#627D98] hover:text-[#102A43]'
                }`}
              >
                <Icon className={`w-5 h-5 mb-0.5 ${active ? 'stroke-[2.5]' : ''}`} />
                <span className="text-[11px]">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Add / Edit Medication Modal */}
      {showAddModal && (
        <AddMedicationModal
          userId={user.id}
          editingMedication={editingMed}
          onClose={() => {
            setShowAddModal(false);
            setEditingMed(null);
          }}
          onSave={handleSaveMedication}
          dark={dark}
        />
      )}

      {/* Reminder Alert / Dose Details Modal */}
      {activeDoseModal && (
        <ReminderAlertModal
          dose={activeDoseModal.dose}
          isLiveAlarm={activeDoseModal.isLiveAlarm}
          snoozeMinutes={user.settings.snoozeMinutes}
          onMarkTaken={handleMarkTaken}
          onSnooze={handleSnooze}
          onClose={() => setActiveDoseModal(null)}
          dark={dark}
        />
      )}
    </div>
  );
};

export default App;
