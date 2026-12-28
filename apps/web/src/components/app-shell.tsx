'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useTheme } from 'next-themes';
import {
  Activity,
  Bot,
  Calendar,
  CalendarDays,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Command,
  Droplets,
  Dumbbell,
  Eye,
  EyeOff,
  Globe,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Search,
  Settings,
  Sun,
  Utensils,
  Wallet,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { motion } from 'framer-motion';
import { getOfflineQueueCount, mydayApi, normalizeSearchText } from '@/lib/api';
import { BeComingCompanion } from './becoming-companion';
import { useAuth, useLocale, useSelectedDate } from './providers';
import { Badge, BeComingMark, Button, Card, PortalModal } from './ui';

function AuthGate() {
  const { setSession } = useAuth();
  const { t, locale, setLocale } = useLocale();
  const [mode, setMode] = useState<'login' | 'register' | 'forgot' | 'reset'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [devResetHint, setDevResetHint] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [name, setName] = useState('');
  const [heightCm, setHeightCm] = useState('172');
  const [currentWeightKg, setCurrentWeightKg] = useState('90');
  const [targetWeightKg, setTargetWeightKg] = useState('78');
  const [ageYears, setAgeYears] = useState('24');
  const [sex, setSex] = useState<'MALE' | 'FEMALE'>('MALE');
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const tokenFromUrl = new URLSearchParams(window.location.search).get('resetToken');
    if (tokenFromUrl) {
      setResetToken(tokenFromUrl);
      setMode('reset');
    }
  }, []);

  const { data: authConfig } = useQuery({
    queryKey: ['auth', 'config'],
    queryFn: mydayApi.auth.config,
  });

  const handleDemo = async () => {
    setSubmitting(true);
    setErrorMsg('');
    try {
      const res = await mydayApi.auth.demoLogin();
      setSession(res.accessToken, res.user);
      toast.success(locale === 'ar' ? 'تم تسجيل الدخول بنجاح' : 'Signed in');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to connect to API');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg('');
    try {
      if (mode === 'forgot') {
        const res = await mydayApi.auth.forgotPassword(email);
        if (res.devResetToken) {
          setResetToken(res.devResetToken);
          setDevResetHint(res.devResetToken);
        } else {
          setDevResetHint('');
        }
        setMode('reset');
        toast.success(
          locale === 'ar'
            ? 'لو الإيميل مسجل، تم تجهيز كود إعادة التعيين (راجع بريدك أو أدخل الكود).'
            : 'If registered, a reset link/token has been issued.',
        );
        return;
      }

      if (mode === 'reset') {
        const res = await mydayApi.auth.resetPassword(resetToken, password);
        if (typeof window !== 'undefined' && window.location.search.includes('resetToken=')) {
          window.history.replaceState({}, '', window.location.pathname);
        }
        setSession(res.accessToken, res.user);
        toast.success(
          locale === 'ar'
            ? 'تم تعيين كلمة المرور الجديدة وتسجيل الدخول!'
            : 'Password reset and signed in!',
        );
        return;
      }

      const res =
        mode === 'login'
          ? await mydayApi.auth.login(email, password)
          : await mydayApi.auth.register({
              email,
              password,
              name,
              heightCm: Number(heightCm) || 175,
              currentWeightKg: Number(currentWeightKg) || 85,
              targetWeightKg: Number(targetWeightKg) || 75,
              ageYears: Number(ageYears) || 25,
              sex,
            });
      setSession(res.accessToken, res.user);
      toast.success(
        mode === 'login'
          ? locale === 'ar'
            ? 'أهلاً بعودتك!'
            : 'Welcome back!'
          : locale === 'ar'
            ? 'تم إنشاء حسابك وحساب أهدافك بنجاح!'
            : 'Account created and personalized!',
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Authentication error';
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const demoEnabled = authConfig?.demoEnabled === true;

  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas p-4">
      <Card className="w-full max-w-md space-y-5 p-7">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-md border border-borderSubtle bg-elevated text-accent">
              <BeComingMark className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-en text-xl font-bold">Be Coming</h1>
              <p className="text-xs text-muted">
                {locale === 'ar' ? 'نظامك اليومي الشخصي' : 'Personal Daily System'}
              </p>
            </div>
          </div>
          <Button
            variant="ghost"
            onClick={() => setLocale(locale === 'ar' ? 'en' : 'ar')}
            className="px-2.5 py-1.5 text-xs"
            aria-label="Toggle language"
          >
            <Globe className="h-4 w-4" />
            {locale === 'ar' ? 'EN' : 'AR'}
          </Button>
        </div>

        <div className="grid grid-cols-2 gap-1 rounded-md border border-borderSubtle bg-elevated p-1">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setErrorMsg('');
            }}
            className={`rounded py-2 text-xs font-semibold transition-colors ${
              mode === 'login' ? 'border border-borderSubtle bg-surface text-ink' : 'text-muted hover:text-ink'
            }`}
          >
            {t.signIn}
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setErrorMsg('');
            }}
            className={`rounded py-2 text-xs font-semibold transition-colors ${
              mode === 'register' ? 'border border-borderSubtle bg-surface text-ink' : 'text-muted hover:text-ink'
            }`}
          >
            {t.register}
          </button>
        </div>

        <div className="space-y-1">
          <h2 className="text-lg font-semibold">
            {mode === 'login'
              ? t.loginTitle
              : mode === 'register'
                ? locale === 'ar'
                  ? 'أنشئ حسابك الشخصي'
                  : 'Create your account'
                : mode === 'forgot'
                  ? locale === 'ar'
                    ? 'استرجاع كلمة المرور'
                    : 'Forgot your password?'
                  : locale === 'ar'
                    ? 'تعيين كلمة مرور جديدة'
                    : 'Reset your password'}
          </h2>
          <p className="text-xs text-muted">
            {mode === 'forgot'
              ? locale === 'ar'
                ? 'أدخل بريدك الإلكتروني لإصدار كود إعادة التعيين'
                : 'Enter your email to generate a reset token'
              : mode === 'reset'
                ? locale === 'ar'
                  ? 'أدخل كود التعيين وكلمة المرور الجديدة (8 أحرف على الأقل)'
                  : 'Enter your reset token and new password'
                : t.loginSubtitle}
          </p>
        </div>

        {errorMsg && (
          <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-400">
            {errorMsg}
          </div>
        )}

        {devResetHint && mode === 'reset' && (
          <div className="rounded-lg border border-accent/30 bg-accent/10 px-3 py-2 text-[11px] text-ink">
            {locale === 'ar'
              ? 'وضع التطوير المحلي: تم تعبئة كود إعادة التعيين تلقائياً.'
              : 'Local dev mode: reset token auto-filled.'}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          {mode === 'register' && (
            <div>
              <label className="mb-1 block text-xs font-medium text-muted">{t.name}</label>
              <input
                type="text"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={locale === 'ar' ? 'الاسم الكامل' : 'Your name'}
                className="w-full rounded-lg border border-borderSubtle bg-canvas px-3.5 py-2.5 text-sm outline-none focus:border-accent"
              />
            </div>
          )}

          {(mode === 'login' || mode === 'register' || mode === 'forgot') && (
            <div>
              <label className="mb-1 block text-xs font-medium text-muted">{t.email}</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-lg border border-borderSubtle bg-canvas px-3.5 py-2.5 font-en text-sm outline-none focus:border-accent"
              />
            </div>
          )}

          {mode === 'reset' && (
            <div>
              <label className="mb-1 block text-xs font-medium text-muted">
                {locale === 'ar' ? 'كود إعادة التعيين' : 'Reset Token'}
              </label>
              <input
                type="text"
                required
                minLength={16}
                value={resetToken}
                onChange={(e) => setResetToken(e.target.value)}
                placeholder="Paste reset token"
                className="w-full rounded-lg border border-borderSubtle bg-canvas px-3.5 py-2.5 font-en text-xs outline-none focus:border-accent"
              />
            </div>
          )}

          {(mode === 'login' || mode === 'register' || mode === 'reset') && (
            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="block text-xs font-medium text-muted">
                  {mode === 'reset'
                    ? locale === 'ar'
                      ? 'كلمة المرور الجديدة'
                      : 'New Password'
                    : t.password}
                </label>
                {mode === 'login' && (
                  <button
                    type="button"
                    onClick={() => {
                      setMode('forgot');
                      setErrorMsg('');
                    }}
                    className="text-[11px] font-medium text-accent hover:underline"
                  >
                    {locale === 'ar' ? 'نسيت كلمة المرور؟' : 'Forgot password?'}
                  </button>
                )}
              </div>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={locale === 'ar' ? '8 أحرف على الأقل' : 'At least 8 characters'}
                  className="w-full rounded-lg border border-borderSubtle bg-canvas px-3.5 py-2.5 pe-10 text-sm outline-none focus:border-accent"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label="Toggle password visibility"
                  className="absolute end-3 top-2.5 text-muted hover:text-ink"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
          )}

          {mode === 'register' && (
            <div className="space-y-2 rounded-lg border border-borderSubtle bg-canvas/50 p-3">
              <div className="text-[11px] font-semibold text-accent">
                {locale === 'ar'
                  ? 'بيانات جسمك المبدئية (لحساب سعراتك وأهدافك تلقائياً)'
                  : 'Body baseline (auto-calculates your calories & goals)'}
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-3">
                <div>
                  <label className="text-[10px] text-muted">{locale === 'ar' ? 'الوزن (كجم)' : 'Weight (kg)'}</label>
                  <input
                    type="number"
                    step="0.5"
                    min={30}
                    max={400}
                    value={currentWeightKg}
                    onChange={(e) => setCurrentWeightKg(e.target.value)}
                    className="w-full rounded-lg border border-borderSubtle bg-surface px-2 py-1.5 font-en"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-muted">{locale === 'ar' ? 'الهدف (كجم)' : 'Target (kg)'}</label>
                  <input
                    type="number"
                    step="0.5"
                    min={35}
                    max={300}
                    value={targetWeightKg}
                    onChange={(e) => setTargetWeightKg(e.target.value)}
                    className="w-full rounded-lg border border-borderSubtle bg-surface px-2 py-1.5 font-en"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-muted">{locale === 'ar' ? 'الطول (سم)' : 'Height (cm)'}</label>
                  <input
                    type="number"
                    min={100}
                    max={250}
                    value={heightCm}
                    onChange={(e) => setHeightCm(e.target.value)}
                    className="w-full rounded-lg border border-borderSubtle bg-surface px-2 py-1.5 font-en"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-muted">{locale === 'ar' ? 'العمر' : 'Age'}</label>
                  <input
                    type="number"
                    min={14}
                    max={100}
                    value={ageYears}
                    onChange={(e) => setAgeYears(e.target.value)}
                    className="w-full rounded-lg border border-borderSubtle bg-surface px-2 py-1.5 font-en"
                  />
                </div>
                <div className="col-span-2">
                  <label className="text-[10px] text-muted">{locale === 'ar' ? 'النوع' : 'Sex'}</label>
                  <select
                    value={sex}
                    onChange={(e) => setSex(e.target.value as 'MALE' | 'FEMALE')}
                    className="w-full rounded-lg border border-borderSubtle bg-surface px-2 py-1.5"
                  >
                    <option value="MALE">{locale === 'ar' ? 'ذكر' : 'Male'}</option>
                    <option value="FEMALE">{locale === 'ar' ? 'أنثى' : 'Female'}</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          <Button type="submit" disabled={submitting} className="w-full py-2.5">
            {submitting
              ? locale === 'ar'
                ? 'جاري المعالجة...'
                : 'Processing...'
              : mode === 'login'
                ? t.signIn
                : mode === 'register'
                  ? t.register
                  : mode === 'forgot'
                    ? locale === 'ar'
                      ? 'إرسال كود التعيين'
                      : 'Send Reset Token'
                    : locale === 'ar'
                      ? 'حفظ كلمة المرور والدخول'
                      : 'Reset Password & Sign In'}
          </Button>
        </form>

        {(mode === 'forgot' || mode === 'reset') && (
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setErrorMsg('');
            }}
            className="w-full text-center text-xs font-medium text-muted hover:text-ink"
          >
            {locale === 'ar' ? 'العودة لتسجيل الدخول' : 'Back to Sign In'}
          </button>
        )}

        {demoEnabled && mode === 'login' && (
          <Button variant="secondary" onClick={handleDemo} disabled={submitting} className="w-full py-2 text-xs">
            {t.demoLogin}
          </Button>
        )}

        <div className="border-t border-borderSubtle pt-3 text-center text-[11px] text-muted">
          <Link href="/privacy" className="hover:text-ink hover:underline">
            {locale === 'ar' ? 'سياسة الخصوصية وحماية البيانات' : 'Privacy Policy'}
          </Link>
        </div>
      </Card>
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, loading, logout } = useAuth();
  const { t, locale, setLocale } = useLocale();
  const { selectedDate, setSelectedDate, todayStr, isToday, shiftDate } = useSelectedDate();
  const { resolvedTheme, setTheme } = useTheme();
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();

  const [online, setOnline] = useState(true);
  const [queuedCount, setQueuedCount] = useState(0);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    setOnline(navigator.onLine);
    setQueuedCount(getOfflineQueueCount());
    const up = () => {
      setOnline(true);
      setQueuedCount(getOfflineQueueCount());
    };
    const down = () => setOnline(false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => {
      window.removeEventListener('online', up);
      window.removeEventListener('offline', down);
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((v) => !v);
        setCmdQuery('');
      }
      if (e.key === 'Escape') {
        setDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  const navItems = useMemo(
    () => [
      { href: '/', label: t.nav.overview, shortLabel: locale === 'ar' ? 'اليوم' : 'Today', keywords: 'overview home dashboard اليوم الرئيسية ملخص', icon: LayoutDashboard },
      { href: '/nutrition', label: t.nav.nutrition, shortLabel: locale === 'ar' ? 'التغذية' : 'Food', keywords: 'nutrition food meals calories macros التغذية وجبات سعرات اكل', icon: Utensils },
      { href: '/workouts', label: t.nav.workouts, shortLabel: locale === 'ar' ? 'التمارين' : 'Train', keywords: 'workouts training fitness gym التمارين رياضة حديد مقاومة', icon: Dumbbell },
      { href: '/health', label: t.nav.health, shortLabel: locale === 'ar' ? 'الصحة' : 'Health', keywords: 'health weight steps sleep samsung الصحة وزن خطوات نوم صور', icon: Activity },
      { href: '/habits', label: t.nav.habits, shortLabel: locale === 'ar' ? 'العادات' : 'Habits', keywords: 'habits journal mood week العادات يوميات مود اسبوع', icon: CalendarDays },
      { href: '/money', label: t.nav.money, shortLabel: locale === 'ar' ? 'المصاريف' : 'Money', keywords: 'money expenses budget spending مصاريف فلوس ميزانية دخل', icon: Wallet },
      { href: '/planner', label: t.nav.planner, shortLabel: locale === 'ar' ? 'الأهداف' : 'Goals', keywords: 'planner tasks goals checklist places buy المهام اهداف قوائم اماكن مشتريات', icon: CheckSquare },
      { href: '/ai', label: t.nav.ai, shortLabel: locale === 'ar' ? 'المساعد' : 'AI', keywords: 'ai assistant chat coach المساعد الذكي تحليل', icon: Bot },
      { href: '/settings', label: t.nav.settings, shortLabel: locale === 'ar' ? 'الإعدادات' : 'Settings', keywords: 'settings profile security password الاعدادات حساب امان', icon: Settings },
    ],
    [t, locale],
  );

  const filteredNav = useMemo(() => {
    const q = normalizeSearchText(cmdQuery);
    if (!q) return navItems;
    return navItems.filter((item) =>
      normalizeSearchText(`${item.label} ${item.keywords}`).includes(q),
    );
  }, [cmdQuery, navItems]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-accent border-t-transparent" />
      </div>
    );
  }

  if (!user) {
    const knownRoutes = new Set([
      '/',
      '/nutrition',
      '/workouts',
      '/health',
      '/habits',
      '/money',
      '/planner',
      '/ai',
      '/settings',
      '/privacy',
    ]);
    if (pathname === '/privacy' || !knownRoutes.has(pathname)) {
      return (
        <div className="min-h-screen bg-canvas p-4 md:p-8">
          <div className="mx-auto max-w-3xl space-y-6">
            {children}
            <footer className="border-t border-borderSubtle pt-4 text-center text-xs text-muted">
              <span className="font-en">© {new Date().getFullYear()} Be Coming</span>
            </footer>
          </div>
        </div>
      );
    }
    return <AuthGate />;
  }

  const handleQuickWater = async (ml: number) => {
    const res = await mydayApi.hydration.log(ml, isToday ? undefined : selectedDate);
    if ('queued' in res) {
      setQueuedCount(getOfflineQueueCount());
      toast.info(locale === 'ar' ? `حُفظت ${ml} مل للمزامنة عند عودة الإنترنت` : `Queued +${ml} ml offline`);
      return;
    }
    toast.success(`+${ml} ml`);
    queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    queryClient.invalidateQueries({ queryKey: ['hydration'] });
  };

  return (
    <div className="min-h-screen bg-canvas pb-20 md:flex md:pb-0">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col justify-between border-e border-borderSubtle bg-surface p-4 md:flex">
        <div className="space-y-6">
          <div className="flex items-center justify-between px-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-md border border-borderSubtle bg-elevated text-accent">
                <BeComingMark className="h-5 w-5" />
              </div>
              <div>
                <div className="font-en text-base font-bold">Be Coming</div>
                <div className="text-[11px] text-muted">
                  {locale === 'ar' ? 'نظامك اليومي' : 'Daily System'}
                </div>
              </div>
            </div>
            <Badge variant={online ? 'emerald' : 'amber'}>
              {online ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
              {queuedCount > 0 && <span className="font-en">{queuedCount}</span>}
            </Badge>
          </div>

          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`relative flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors ${
                    active ? 'text-accent' : 'text-muted hover:bg-elevated hover:text-ink'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="desktop-sidebar-pill"
                      transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                      className="absolute inset-0 rounded-md border border-borderSubtle bg-elevated"
                    />
                  )}
                  <Icon className="relative z-10 h-4 w-4 shrink-0" />
                  <span className="relative z-10">{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="space-y-3 border-t border-borderSubtle pt-4">
          <div className="rounded-md bg-elevated p-3">
            <div className="text-xs font-semibold text-ink">{user.name}</div>
            <div className="truncate font-en text-[11px] text-muted">{user.email}</div>
          </div>
          <Button variant="ghost" onClick={logout} className="w-full justify-start text-xs">
            <LogOut className="h-4 w-4" />
            {t.logout}
          </Button>
        </div>
      </aside>

      {/* Mobile Sliding Drawer (overlay: subtle shadow permitted) */}
      {drawerOpen && (
        <>
          <div
            onClick={() => setDrawerOpen(false)}
            className="fixed inset-0 z-[55] bg-black/50 md:hidden"
          />
          <aside className="fixed inset-y-0 start-0 z-[60] flex w-72 flex-col justify-between border-e border-borderSubtle bg-surface p-4 shadow-xl md:hidden">
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="flex h-9 w-9 items-center justify-center rounded-md border border-borderSubtle bg-elevated text-accent">
                    <BeComingMark className="h-5 w-5" />
                  </div>
                  <span className="font-en text-base font-bold">Be Coming</span>
                </div>
                <button
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close menu"
                  className="rounded-md p-1.5 text-muted hover:bg-elevated"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <nav className="space-y-1">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const active = pathname === item.href;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors ${
                        active ? 'bg-elevated text-accent' : 'text-muted hover:bg-elevated hover:text-ink'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </nav>
            </div>
            <div className="space-y-3 border-t border-borderSubtle pt-4">
              <div className="rounded-md bg-elevated p-3">
                <div className="text-xs font-semibold text-ink">{user.name}</div>
                <div className="truncate font-en text-[11px] text-muted">{user.email}</div>
              </div>
              <Button variant="ghost" onClick={logout} className="w-full justify-start text-xs">
                <LogOut className="h-4 w-4" />
                {t.logout}
              </Button>
            </div>
          </aside>
        </>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Sticky Header */}
        <header className="sticky top-0 z-50 flex items-center justify-between gap-1.5 border-b border-borderSubtle bg-surface px-2.5 py-2 sm:gap-2 sm:px-5 md:px-7 md:py-2.5">
          <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
            <button
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation menu"
              className="shrink-0 rounded-md border border-borderSubtle bg-canvas p-1.5 text-ink md:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>

            {/* Global Date Switcher */}
            <div className="flex min-w-0 items-center gap-0.5 rounded-md border border-borderSubtle bg-canvas px-1 py-1 sm:gap-1 sm:px-1.5">
              <button
                onClick={() => shiftDate(-1)}
                className="shrink-0 rounded p-0.5 text-muted hover:bg-elevated hover:text-ink sm:p-1"
                aria-label={locale === 'ar' ? 'اليوم السابق' : 'Previous day'}
              >
                {locale === 'ar' ? (
                  <ChevronRight className="h-3.5 w-3.5" />
                ) : (
                  <ChevronLeft className="h-3.5 w-3.5" />
                )}
              </button>
              <div className="relative flex shrink-0 items-center gap-1 px-0.5 sm:px-1">
                <Calendar className="hidden h-3.5 w-3.5 shrink-0 text-accent sm:block" />
                <span className="pointer-events-none whitespace-nowrap font-en text-[11px] font-semibold tabular-nums text-ink sm:hidden">
                  {selectedDate.slice(5)}
                </span>
                <input
                  type="date"
                  value={selectedDate}
                  max={todayStr}
                  aria-label={locale === 'ar' ? 'اختر التاريخ' : 'Select date'}
                  onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
                  className="absolute inset-0 cursor-pointer opacity-0 sm:static sm:w-auto sm:cursor-auto sm:bg-transparent sm:font-en sm:text-xs sm:font-medium sm:opacity-100 sm:outline-none"
                />
              </div>
              <button
                onClick={() => shiftDate(1)}
                disabled={isToday}
                className="shrink-0 rounded p-0.5 text-muted hover:bg-elevated hover:text-ink disabled:opacity-30 sm:p-1"
                aria-label={locale === 'ar' ? 'اليوم التالي' : 'Next day'}
              >
                {locale === 'ar' ? (
                  <ChevronLeft className="h-3.5 w-3.5" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5" />
                )}
              </button>
              {!isToday && (
                <button
                  onClick={() => setSelectedDate(todayStr)}
                  className="shrink-0 rounded bg-elevated px-1.5 py-0.5 text-[10px] font-semibold text-accent sm:px-2 sm:text-[11px]"
                >
                  {locale === 'ar' ? 'اليوم' : 'Today'}
                </button>
              )}
            </div>

            <button
              onClick={() => {
                setCmdQuery('');
                setCmdOpen(true);
              }}
              className="hidden items-center gap-2 rounded-md border border-borderSubtle bg-canvas px-3 py-1.5 text-xs text-muted hover:text-ink lg:flex"
            >
              <Command className="h-3.5 w-3.5" />
              <span className="font-en">Ctrl+K</span>
            </button>
          </div>

          <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
            <Button
              variant="secondary"
              onClick={() => handleQuickWater(250)}
              className="px-2 py-1 text-[11px] sm:px-2.5 sm:py-1.5 sm:text-xs"
            >
              <Droplets className="h-3.5 w-3.5 shrink-0 text-accent" />
              <span className="whitespace-nowrap sm:hidden">+250مل</span>
              <span className="hidden whitespace-nowrap sm:inline">{t.addWater250}</span>
            </Button>
            <Button
              variant="ghost"
              onClick={() => setLocale(locale === 'ar' ? 'en' : 'ar')}
              className="px-1.5 py-1.5 text-[11px] sm:px-2 sm:text-xs"
              aria-label="Toggle language"
            >
              <Globe className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              {locale === 'ar' ? 'EN' : 'AR'}
            </Button>
            <Button
              variant="ghost"
              onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
              className="px-1.5 py-1.5 sm:px-2"
              aria-label="Toggle theme"
            >
              {resolvedTheme === 'dark' ? <Sun className="h-3.5 w-3.5 sm:h-4 sm:w-4" /> : <Moon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />}
            </Button>
          </div>
        </header>

        <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-3.5 py-4 pb-28 sm:px-6 md:p-7 md:pb-32">
          <div className="min-w-0 flex-1">{children}</div>
          <footer className="mt-10 flex flex-wrap items-center justify-between gap-2 border-t border-borderSubtle pt-4 text-xs text-muted">
            <span className="font-en">© {new Date().getFullYear()} Be Coming</span>
            <div className="flex items-center gap-4">
              <Link href="/privacy" className="hover:text-ink hover:underline">
                {locale === 'ar' ? 'سياسة الخصوصية' : 'Privacy Policy'}
              </Link>
              <Link href="/settings" className="hover:text-ink hover:underline">
                {locale === 'ar' ? 'إعدادات البيانات' : 'Data Controls'}
              </Link>
            </div>
          </footer>
        </main>
      </div>

      {/* Animated Full-Body Bitmoji Companion across all pages */}
      <BeComingCompanion />

      {/* Mobile Bottom Navigation */}
      <nav className="pb-safe fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-borderSubtle bg-surface px-1 pt-1.5 md:hidden">
        {navItems.slice(0, 5).map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`relative flex min-w-0 flex-col items-center justify-center gap-0.5 rounded-md px-1 py-1 text-[10px] font-medium transition-colors ${
                active ? 'text-accent' : 'text-muted'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="mobile-dock-pill"
                  transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                  className="absolute inset-0 rounded-md bg-elevated"
                />
              )}
              <Icon className="relative z-10 h-4 w-4 shrink-0" />
              <span className="relative z-10 max-w-full truncate leading-tight">
                {item.shortLabel}
              </span>
            </Link>
          );
        })}
      </nav>

      {/* Portal Command Palette Modal (z-[99999]) */}
      <PortalModal isOpen={cmdOpen} onClose={() => setCmdOpen(false)}>
        <div className="space-y-3">
          <div className="flex items-center gap-2 border-b border-borderSubtle pb-3">
            <Search className="h-4 w-4 text-muted" />
            <input
              autoFocus
              value={cmdQuery}
              onChange={(e) => setCmdQuery(e.target.value)}
              placeholder={t.cmdPlaceholder}
              className="flex-1 bg-transparent text-sm outline-none"
            />
            <button onClick={() => setCmdOpen(false)} className="text-xs text-muted">
              ESC
            </button>
          </div>

          <div className="grid grid-cols-1 gap-1.5">
            {filteredNav.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.href}
                  onClick={() => {
                    router.push(item.href);
                    setCmdOpen(false);
                  }}
                  className="flex items-center gap-3 rounded-lg px-3 py-2 text-start text-sm hover:bg-elevated"
                >
                  <Icon className="h-4 w-4 text-accent" />
                  <span>{item.label}</span>
                </button>
              );
            })}
            <button
              onClick={() => {
                handleQuickWater(500);
                setCmdOpen(false);
              }}
              className="flex items-center gap-3 rounded-lg px-3 py-2 text-start text-sm hover:bg-elevated"
            >
              <Droplets className="h-4 w-4 text-cyanTech" />
              <span>{locale === 'ar' ? 'تسجيل +500 مل مياه فوراً' : 'Quick Log +500 ml Water'}</span>
            </button>
          </div>
        </div>
      </PortalModal>
    </div>
  );
}
