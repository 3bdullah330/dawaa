import React, { useState } from 'react';
import { Eye, EyeOff, Lock, Mail, Moon, Sun, User, Sparkles, CheckCircle2 } from 'lucide-react';
import { UserAccount } from '../types';
import {
  DEFAULT_SETTINGS,
  createSampleMedications,
  getUsers,
  hashPassword,
  saveUsers,
  setSessionUserId,
} from '../services/storage';
import { DawaaLogo } from './DawaaLogo';

interface AuthScreenProps {
  onLogin: (user: UserAccount) => void;
  dark: boolean;
  onToggleTheme: () => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({ onLogin, dark, onToggleTheme }) => {
  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>('login');
  const [username, setUsername] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  const surface = dark
    ? 'bg-[#1A1D24] border-[#262B36] text-white'
    : 'bg-white border-slate-200/80 text-[#102A43]';
  const inputBg = dark
    ? 'bg-[#1A1D24] border-[#2A303C] text-white placeholder-[#7D838E] focus:border-[#5595F7]'
    : 'bg-[#F8FAFC] border-slate-200 text-[#102A43] placeholder-slate-400 focus:border-[#1565C0] focus:bg-white';
  const labelColor = dark ? 'text-[#A0A6B1]' : 'text-[#486581]';

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    const identifier = username.trim().toLowerCase();
    if (!identifier || !password) {
      setError('يرجى إدخال اسم المستخدم (أو البريد الإلكتروني) وكلمة المرور');
      return;
    }
    setLoading(true);
    try {
      const users = getUsers();
      const found = users.find(
        (u) => u.username.toLowerCase() === identifier || u.email.toLowerCase() === identifier
      );
      if (!found) {
        setError('الحساب غير موجود. يمكنك إنشاء حساب جديد أو استخدام الدخول التجريبي.');
        return;
      }
      const hash = await hashPassword(password);
      if (found.passwordHash !== hash) {
        setError('كلمة المرور غير صحيحة. حاول مرة أخرى.');
        return;
      }
      setSessionUserId(found.id);
      onLogin(found);
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    if (!fullName.trim() || !username.trim() || !password) {
      setError('يرجى تعبئة الاسم الكامل، اسم المستخدم، وكلمة المرور');
      return;
    }
    if (password.length < 4) {
      setError('كلمة المرور يجب أن تكون 4 أحرف على الأقل');
      return;
    }
    setLoading(true);
    try {
      const users = getUsers();
      const uname = username.trim().toLowerCase();
      const mail = email.trim().toLowerCase() || `${uname}@dawaa.local`;
      if (users.some((u) => u.username.toLowerCase() === uname || u.email.toLowerCase() === mail)) {
        setError('اسم المستخدم أو البريد الإلكتروني مسجل مسبقاً');
        return;
      }
      const passwordHash = await hashPassword(password);
      const newUser: UserAccount = {
        id: `usr_${Date.now()}`,
        username: username.trim(),
        fullName: fullName.trim(),
        email: mail,
        phone: '',
        age: '',
        passwordHash,
        createdAt: new Date().toISOString(),
        settings: { ...DEFAULT_SETTINGS, theme: dark ? 'dark' : 'light' },
      };
      saveUsers([...users, newUser]);
      setSessionUserId(newUser.id);
      onLogin(newUser);
    } finally {
      setLoading(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    const identifier = username.trim().toLowerCase();
    if (!identifier) {
      setError('اكتب اسم المستخدم أو بريدك أولاً لاستعادة الحساب');
      return;
    }
    const users = getUsers();
    const idx = users.findIndex(
      (u) => u.username.toLowerCase() === identifier || u.email.toLowerCase() === identifier
    );
    if (idx < 0) {
      setError('لم يتم العثور على حساب بهذا الاسم أو البريد الإلكتروني');
      return;
    }
    if (!newPassword || newPassword.length < 4) {
      setError('أدخل كلمة مرور جديدة (4 أحرف على الأقل)');
      return;
    }
    users[idx].passwordHash = await hashPassword(newPassword);
    saveUsers(users);
    setSuccess('تم تحديث كلمة المرور بنجاح! يمكنك تسجيل الدخول الآن.');
    setPassword('');
    setNewPassword('');
    setTimeout(() => setMode('login'), 1200);
  };

  const handleQuickDemo = async () => {
    setError('');
    setLoading(true);
    try {
      const users = getUsers();
      let demo = users.find((u) => u.username === 'demo');
      if (!demo) {
        const hash = await hashPassword('1234');
        demo = {
          id: 'usr_demo_dawaa',
          username: 'demo',
          fullName: 'أحمد العتيبي',
          email: 'ahmed@dawaa.app',
          phone: '0551234567',
          age: '32',
          passwordHash: hash,
          createdAt: new Date().toISOString(),
          settings: { ...DEFAULT_SETTINGS, theme: dark ? 'dark' : 'light' },
        };
        saveUsers([...users, demo]);
        createSampleMedications(demo.id);
      }
      setSessionUserId(demo.id);
      onLogin(demo);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className={`min-h-screen flex flex-col items-center justify-center px-5 py-8 transition-colors ${
        dark ? 'bg-[#0F1115] text-white' : 'bg-[#F4F7FA] text-[#102A43]'
      }`}
    >
      <div className="w-full max-w-md animate-fade-up">
        {/* Top Row: Screen Title + Theme Toggle */}
        <div className="flex items-center justify-between mb-5">
          <h1 className="text-2xl font-extrabold">
            {mode === 'login'
              ? 'تسجيل الدخول'
              : mode === 'register'
              ? 'حساب جديد'
              : 'استعادة كلمة المرور'}
          </h1>
          <button
            type="button"
            onClick={onToggleTheme}
            className={`p-2.5 rounded-xl border transition ${surface}`}
            title={dark ? 'الوضع الفاتح' : 'الوضع الداكن'}
            aria-label="تبديل المظهر"
          >
            {dark ? <Sun className="w-5 h-5 text-amber-400" /> : <Moon className="w-5 h-5 text-[#1565C0]" />}
          </button>
        </div>

        {/* Brand Lockup */}
        <div className="mb-6">
          <DawaaLogo size="lg" showTagline dark={dark} />
        </div>

        {/* Hero Visual Card (Inspired by FlutterFlow pill-organizer visual) */}
        <div
          className={`relative overflow-hidden rounded-3xl p-5 mb-6 border ${
            dark
              ? 'bg-gradient-to-bl from-[#1B2538] via-[#171E2E] to-[#131720] border-[#26324A]'
              : 'bg-gradient-to-bl from-[#1976D2] via-[#1565C0] to-[#0D47A1] border-transparent text-white'
          } shadow-lg shadow-[#1565C0]/15`}
        >
          <div className="flex items-center justify-between gap-4">
            <div className="space-y-1.5">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-full bg-white/15 text-white backdrop-blur-sm">
                <Sparkles className="w-3.5 h-3.5" />
                جدولة ذكية وتنبيهات صوتية
              </span>
              <h2 className="text-lg font-bold text-white leading-snug">
                لا تفوّت جرعة دواء بعد اليوم
              </h2>
              <p className="text-xs text-blue-100/90 leading-relaxed">
                جدول يومي، أسبوعي، شهري، وكل عدة ساعات مع سجل كامل للجرعات.
              </p>
            </div>
            {/* Decorative Weekly Pill Organizer Graphic */}
            <div className="shrink-0 w-20 h-20 rounded-full border-4 border-white/30 bg-white/10 backdrop-blur-md flex items-center justify-center relative">
              <div className="w-12 h-12 rounded-full bg-white/95 flex items-center justify-center shadow-inner">
                <svg width="28" height="28" viewBox="0 0 36 36" fill="none">
                  <g transform="rotate(-40 18 18)">
                    <rect x="4" y="10" width="28" height="16" rx="8" fill="#1565C0" />
                    <path d="M18 10 H24 A8 8 0 0 1 24 26 H18 Z" fill="#64B5F6" />
                  </g>
                </svg>
              </div>
            </div>
          </div>
        </div>

        {/* Form Card */}
        <form
          onSubmit={mode === 'login' ? handleLogin : mode === 'register' ? handleRegister : handleForgot}
          className="space-y-4"
        >
          {mode === 'register' && (
            <div>
              <label className={`block text-sm font-semibold mb-1.5 ${labelColor}`}>
                الاسم الكامل
              </label>
              <div className="relative">
                <User className="w-4 h-4 absolute right-4 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="مثال: سارة أحمد"
                  className={`w-full pr-11 pl-4 py-3.5 rounded-2xl border text-sm outline-none transition ${inputBg}`}
                />
              </div>
            </div>
          )}

          <div>
            <label className={`block text-sm font-semibold mb-1.5 ${labelColor}`}>
              {mode === 'login' ? 'اسم المستخدم أو البريد الإلكتروني' : 'اسم المستخدم'}
            </label>
            <div className="relative">
              <User className="w-4 h-4 absolute right-4 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder={mode === 'login' ? 'name@example.com أو username' : 'مثال: sara_ahmed'}
                className={`w-full pr-11 pl-4 py-3.5 rounded-2xl border text-sm outline-none transition ${inputBg}`}
              />
            </div>
          </div>

          {mode === 'register' && (
            <div>
              <label className={`block text-sm font-semibold mb-1.5 ${labelColor}`}>
                البريد الإلكتروني (اختياري)
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 absolute right-4 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  dir="ltr"
                  className={`w-full pr-11 pl-4 py-3.5 rounded-2xl border text-sm text-right outline-none transition ${inputBg}`}
                />
              </div>
            </div>
          )}

          {mode !== 'forgot' ? (
            <div>
              <label className={`block text-sm font-semibold mb-1.5 ${labelColor}`}>
                كلمة المرور
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 absolute right-4 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type={showPass ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className={`w-full pr-11 pl-12 py-3.5 rounded-2xl border text-sm outline-none transition ${inputBg}`}
                />
                <button
                  type="button"
                  onClick={() => setShowPass(!showPass)}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#1565C0]"
                  aria-label="إظهار كلمة المرور"
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          ) : (
            <div>
              <label className={`block text-sm font-semibold mb-1.5 ${labelColor}`}>
                كلمة المرور الجديدة
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 absolute right-4 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type={showPass ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="أدخل كلمة المرور الجديدة"
                  className={`w-full pr-11 pl-12 py-3.5 rounded-2xl border text-sm outline-none transition ${inputBg}`}
                />
              </div>
            </div>
          )}

          {error && (
            <p className="text-sm font-medium text-[#E53935] bg-red-500/10 px-4 py-2.5 rounded-xl">
              {error}
            </p>
          )}

          {success && (
            <p className="text-sm font-medium text-emerald-600 bg-emerald-500/10 px-4 py-2.5 rounded-xl flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              {success}
            </p>
          )}

          {/* Primary Action Button */}
          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 rounded-2xl font-bold text-base bg-[#5595F7] hover:bg-[#3B82F6] active:scale-[0.99] text-white shadow-md shadow-[#1565C0]/25 transition disabled:opacity-60 cursor-pointer"
          >
            {mode === 'login'
              ? 'دخول'
              : mode === 'register'
              ? 'إنشاء الحساب'
              : 'تعيين كلمة المرور'}
          </button>

          {/* Secondary Action Button */}
          {mode === 'login' ? (
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
                setSuccess('');
              }}
              className={`w-full py-3.5 rounded-2xl font-bold text-sm border transition cursor-pointer ${
                dark
                  ? 'bg-[#1A1D24] border-[#262B36] text-white hover:bg-[#232732]'
                  : 'bg-white border-slate-200 text-[#102A43] hover:bg-slate-50'
              }`}
            >
              إنشاء حساب جديد
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
                setSuccess('');
              }}
              className={`w-full py-3.5 rounded-2xl font-bold text-sm border transition cursor-pointer ${
                dark
                  ? 'bg-[#1A1D24] border-[#262B36] text-white hover:bg-[#232732]'
                  : 'bg-white border-slate-200 text-[#102A43] hover:bg-slate-50'
              }`}
            >
              لديّ حساب، سجّل الدخول
            </button>
          )}

          {/* Forgot Password & Quick Demo Row */}
          <div className="flex items-center justify-between pt-1">
            {mode === 'login' ? (
              <button
                type="button"
                onClick={() => {
                  setMode('forgot');
                  setError('');
                  setSuccess('');
                }}
                className="text-sm font-semibold text-[#5595F7] hover:underline cursor-pointer"
              >
                نسيت كلمة المرور؟
              </button>
            ) : (
              <span />
            )}

            <button
              type="button"
              onClick={handleQuickDemo}
              className="text-sm font-semibold text-[#1565C0] dark:text-[#60A5FA] hover:underline cursor-pointer"
            >
              دخول تجريبي سريع ←
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
