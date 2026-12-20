import React, { useEffect, useState } from 'react';
import {
  Bell,
  BellRing,
  CheckCircle2,
  Download,
  Info,
  LogOut,
  Moon,
  Save,
  ShieldAlert,
  Sun,
  User,
  Volume2,
} from 'lucide-react';
import { NotificationSoundId, UserAccount, UserSettings } from '../types';
import { NOTIFICATION_SOUNDS, playReminderSound } from '../services/sound';
import {
  NotificationPlatformInfo,
  getNotificationPlatformInfo,
  requestNotificationPermission,
} from '../services/notifications';
import { exportUserBackup } from '../services/storage';

interface ProfileSettingsScreenProps {
  user: UserAccount;
  scheduledCount: number;
  onUpdateUser: (updated: UserAccount) => void;
  onTestReminder: () => void;
  onLogout: () => void;
  dark: boolean;
}

export const ProfileSettingsScreen: React.FC<ProfileSettingsScreenProps> = ({
  user,
  scheduledCount,
  onUpdateUser,
  onTestReminder,
  onLogout,
  dark,
}) => {
  const [fullName, setFullName] = useState(user.fullName);
  const [age, setAge] = useState(user.age);
  const [phone, setPhone] = useState(user.phone);
  const [email, setEmail] = useState(user.email);
  const [settings, setSettings] = useState<UserSettings>(user.settings);
  const [savedMsg, setSavedMsg] = useState('');
  const [platformInfo, setPlatformInfo] = useState<NotificationPlatformInfo | null>(null);

  useEffect(() => {
    getNotificationPlatformInfo().then(setPlatformInfo);
  }, []);

  const cardClass = dark
    ? 'bg-[#1A1D24] border-[#262B36] text-white'
    : 'bg-white border-slate-200/80 text-[#102A43]';
  const mutedText = dark ? 'text-[#8E96A4]' : 'text-[#627D98]';
  const inputClass = dark
    ? 'bg-[#12151C] border-[#2A303C] text-white focus:border-[#5595F7]'
    : 'bg-slate-50 border-slate-200 text-[#102A43] focus:border-[#1565C0] focus:bg-white';

  const persistChanges = (nextSettings: UserSettings = settings) => {
    const updated: UserAccount = {
      ...user,
      fullName: fullName.trim() || user.username,
      age: age.trim(),
      phone: phone.trim(),
      email: email.trim(),
      settings: nextSettings,
    };
    onUpdateUser(updated);
    setSavedMsg('تم حفظ التغييرات بنجاح');
    setTimeout(() => setSavedMsg(''), 2200);
  };

  const updateSetting = <K extends keyof UserSettings>(key: K, val: UserSettings[K]) => {
    const next = { ...settings, [key]: val };
    setSettings(next);
    persistChanges(next);
  };

  const handleRequestPerm = async () => {
    await requestNotificationPermission();
    const info = await getNotificationPlatformInfo();
    setPlatformInfo(info);
  };

  const handleExportBackup = () => {
    const json = exportUserBackup(user.id);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dawaa-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5 pb-28 animate-fade-up">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-extrabold">حسابي والإعدادات</h1>
        {savedMsg && (
          <span className="text-xs font-bold text-emerald-600 bg-emerald-500/12 px-3 py-1.5 rounded-full flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5" /> {savedMsg}
          </span>
        )}
      </div>

      {/* User Profile Card */}
      <div className={`rounded-2xl p-4 border space-y-4 ${cardClass}`}>
        <div className="flex items-center gap-3 pb-3 border-b border-slate-200/60 dark:border-[#262B36]">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#5595F7] to-[#1565C0] text-white flex items-center justify-center text-xl font-extrabold shadow-md">
            {(fullName || user.username).charAt(0).toUpperCase()}
          </div>
          <div>
            <h2 className="font-extrabold text-base">{fullName || user.username}</h2>
            <p className={`text-xs ${mutedText}`}>@{user.username}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold mb-1">الاسم الكامل</label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className={`w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none ${inputClass}`}
            />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">العمر</label>
            <input
              type="number"
              min={1}
              max={120}
              value={age}
              onChange={(e) => setAge(e.target.value)}
              placeholder="مثال: 32"
              className={`w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none ${inputClass}`}
            />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">رقم الهاتف</label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="05XXXXXXXX"
              className={`w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none ${inputClass}`}
            />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">البريد الإلكتروني</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={`w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none ${inputClass}`}
            />
          </div>
        </div>

        <button
          type="button"
          onClick={() => persistChanges()}
          className="w-full py-2.5 rounded-xl bg-[#1565C0] hover:bg-[#0D47A1] text-white text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
        >
          <Save className="w-4 h-4" /> حفظ بيانات الملف الشخصي
        </button>
      </div>

      {/* Audible Notifications & Reminders Settings */}
      <div className={`rounded-2xl p-4 border space-y-4 ${cardClass}`}>
        <div className="flex items-center justify-between">
          <h3 className="font-extrabold text-sm flex items-center gap-2 text-[#1565C0] dark:text-[#60A5FA]">
            <BellRing className="w-4 h-4" />
            التنبيهات الصوتية والإشعارات
          </h3>
          <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-blue-500/12 text-[#1565C0] dark:text-[#60A5FA]">
            {scheduledCount} تنبيه مجدول
          </span>
        </div>

        {/* Enable/Disable Toggle */}
        <div className="flex items-center justify-between">
          <div>
            <div className="text-sm font-bold">تفعيل تذكيرات الأدوية</div>
            <div className={`text-xs ${mutedText}`}>إرسال إشعار وصوت تنبيه عند كل جرعة</div>
          </div>
          <button
            type="button"
            onClick={() => updateSetting('remindersEnabled', !settings.remindersEnabled)}
            className={`w-12 h-7 rounded-full transition relative cursor-pointer ${
              settings.remindersEnabled ? 'bg-[#1565C0]' : 'bg-slate-400'
            }`}
            aria-label="تفعيل التذكيرات"
          >
            <span
              className={`absolute top-1 w-5 h-5 rounded-full bg-white transition-all ${
                settings.remindersEnabled ? 'left-1' : 'right-1'
              }`}
            />
          </button>
        </div>

        {/* Permission Status & Request */}
        <div
          className={`p-3.5 rounded-xl border space-y-2.5 ${
            dark ? 'bg-[#12151C] border-[#262B36]' : 'bg-slate-50 border-slate-200'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold">حالة إذن الإشعارات:</span>
            <span
              className={`text-xs font-extrabold px-2.5 py-0.5 rounded-full ${
                platformInfo?.permission === 'granted'
                  ? 'bg-emerald-500/15 text-emerald-600'
                  : platformInfo?.permission === 'denied'
                  ? 'bg-rose-500/15 text-rose-500'
                  : 'bg-amber-500/15 text-amber-600'
              }`}
            >
              {platformInfo?.permission === 'granted'
                ? 'مُفعّل ✓'
                : platformInfo?.permission === 'denied'
                ? 'مرفوض (فعّله من إعدادات الجهاز)'
                : platformInfo?.permission === 'unsupported'
                ? 'غير مدعوم في هذا المتصفح'
                : 'بانتظار التفعيل'}
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {platformInfo?.permission !== 'granted' && (
              <button
                type="button"
                onClick={handleRequestPerm}
                className="px-3.5 py-2 rounded-xl bg-[#1565C0] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Bell className="w-3.5 h-3.5" /> منح إذن الإشعارات
              </button>
            )}
            <button
              type="button"
              onClick={onTestReminder}
              className="px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Volume2 className="w-3.5 h-3.5" /> اختبار التنبيه الصوتي الآن
            </button>
          </div>
        </div>

        {/* Notification Sound Picker */}
        <div>
          <label className="block text-xs font-bold mb-2">نغمة التنبيه الصوتي</label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {NOTIFICATION_SOUNDS.map((s) => {
              const selected = settings.soundId === s.id;
              return (
                <div
                  key={s.id}
                  onClick={() => {
                    updateSetting('soundId', s.id as NotificationSoundId);
                    playReminderSound(s.id, settings.volume);
                  }}
                  className={`p-3 rounded-xl border flex items-center justify-between cursor-pointer transition ${
                    selected
                      ? 'border-[#1565C0] bg-[#1565C0]/10'
                      : dark
                      ? 'border-[#262B36] bg-[#12151C]'
                      : 'border-slate-200 bg-slate-50'
                  }`}
                >
                  <div>
                    <div className="text-xs font-extrabold">{s.label}</div>
                    <div className={`text-[11px] ${mutedText}`}>{s.description}</div>
                  </div>
                  <Volume2
                    className={`w-4 h-4 shrink-0 ${
                      selected ? 'text-[#1565C0] dark:text-[#60A5FA]' : 'text-slate-400'
                    }`}
                  />
                </div>
              );
            })}
          </div>
        </div>

        {/* Volume Slider */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-bold">مستوى صوت التنبيه</label>
            <span className="text-xs font-extrabold text-[#1565C0] dark:text-[#60A5FA]">
              {Math.round(settings.volume * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0.1}
            max={1}
            step={0.05}
            value={settings.volume}
            onChange={(e) => {
              const v = Number(e.target.value);
              updateSetting('volume', v);
            }}
            onMouseUp={() => playReminderSound(settings.soundId, settings.volume)}
            onTouchEnd={() => playReminderSound(settings.soundId, settings.volume)}
            className="w-full accent-[#1565C0] cursor-pointer"
          />
        </div>

        {/* Snooze Duration */}
        <div>
          <label className="block text-xs font-bold mb-2">مدة الغفوة (Snooze)</label>
          <div className="grid grid-cols-4 gap-2">
            {[5, 10, 15, 30].map((mins) => (
              <button
                key={mins}
                type="button"
                onClick={() => updateSetting('snoozeMinutes', mins)}
                className={`py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                  settings.snoozeMinutes === mins
                    ? 'bg-[#1565C0] text-white border-[#1565C0]'
                    : inputClass
                }`}
              >
                {mins} دقائق
              </button>
            ))}
          </div>
        </div>

        {/* Platform & Battery Optimization Honest Notice */}
        <div
          className={`p-3.5 rounded-xl border text-xs leading-relaxed flex items-start gap-2.5 ${
            dark
              ? 'bg-amber-500/10 border-amber-500/30 text-amber-200'
              : 'bg-amber-50 border-amber-200 text-amber-900'
          }`}
        >
          {platformInfo?.isNative ? (
            <Info className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
          ) : (
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
          )}
          <div>
            <p className="font-extrabold mb-1">
              {platformInfo?.isNative
                ? 'وضع التطبيق الأصلي (Android / iOS) مُفعّل'
                : 'ملاحظة هامة حول التنبيهات عند إغلاق المتصفح'}
            </p>
            <p>
              {platformInfo?.isNative
                ? 'يستخدم التطبيق نظام الإشعارات المحلية الأصلي للجهاز للعمل في الخلفية وعلى شاشة القفل. لضمان عدم تأخر التنبيه، استثنِ تطبيق دواء من تحسين البطارية (Battery Optimization) في إعدادات الهاتف.'
                : 'في متصفح الويب تعمل التنبيهات الصوتية وإشعارات النظام أثناء فتح التطبيق أو تشغيله في الخلفية. لضمان وصول التنبيهات عند إغلاق التطبيق بالكامل أو إعادة تشغيل الهاتف، قم بتصدير التطبيق كنسخة أصلية لـ Android/iOS عبر Capacitor (المُعدّ مسبقاً في المشروع).'}
            </p>
          </div>
        </div>
      </div>

      {/* Appearance, Backup & Account Actions */}
      <div className={`rounded-2xl p-4 border space-y-3 ${cardClass}`}>
        <h3 className="font-extrabold text-sm flex items-center gap-2 text-[#1565C0] dark:text-[#60A5FA]">
          <User className="w-4 h-4" />
          المظهر والنسخ الاحتياطي والحساب
        </h3>

        <div className="flex items-center justify-between py-1">
          <span className="text-sm font-bold">مظهر التطبيق</span>
          <button
            type="button"
            onClick={() => updateSetting('theme', dark ? 'light' : 'dark')}
            className={`px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer ${inputClass}`}
          >
            {dark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-[#1565C0]" />}
            {dark ? 'الوضع الداكن' : 'الوضع الفاتح'}
          </button>
        </div>

        <button
          type="button"
          onClick={handleExportBackup}
          className={`w-full py-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 cursor-pointer ${inputClass}`}
        >
          <Download className="w-4 h-4 text-[#1565C0]" />
          تصدير نسخة احتياطية لبياناتي (JSON)
        </button>

        <button
          type="button"
          onClick={onLogout}
          className="w-full py-3 rounded-xl bg-rose-500/12 hover:bg-rose-500/20 text-rose-500 text-sm font-bold flex items-center justify-center gap-2 transition cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          تسجيل الخروج
        </button>
      </div>
    </div>
  );
};
