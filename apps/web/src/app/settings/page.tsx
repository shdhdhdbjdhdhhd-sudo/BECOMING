'use client';

import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, Download, KeyRound, Save, ShieldCheck, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { calculateBodyMetrics, Sex } from '@myday/types';
import { mydayApi } from '@/lib/api';
import { useLocale, useAuth } from '@/components/providers';
import { Badge, Button, Card } from '@/components/ui';

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export default function SettingsPage() {
  const { locale, setLocale } = useLocale();
  const { logout } = useAuth();
  const queryClient = useQueryClient();

  const { data } = useQuery({
    queryKey: ['profile'],
    queryFn: mydayApi.profile.get,
  });

  const { data: notifMeta } = useQuery({
    queryKey: ['notifications', 'status'],
    queryFn: mydayApi.notifications.status,
  });

  const [heightCm, setHeightCm] = useState(172);
  const [ageYears, setAgeYears] = useState(22);
  const [sex, setSex] = useState<Sex>('MALE');
  const [currentWeightKg, setCurrentWeightKg] = useState(143);
  const [milestoneWeightKg, setMilestoneWeightKg] = useState(125);
  const [targetWeightKg, setTargetWeightKg] = useState(100);
  const [dailyCalorieTarget, setDailyCalorieTarget] = useState(2400);
  const [dailyProteinTarget, setDailyProteinTarget] = useState(165);
  const [dailyWaterTargetMl, setDailyWaterTargetMl] = useState(3000);
  const [dailyStepsTarget, setDailyStepsTarget] = useState(8000);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [notifStatus, setNotifStatus] = useState<string>('default');

  useEffect(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      setNotifStatus(Notification.permission);
    }
  }, []);

  useEffect(() => {
    if (!data?.profile) return;
    const p = data.profile as Record<string, unknown>;
    setHeightCm(Number(p.heightCm ?? 172));
    setAgeYears(Number(p.ageYears ?? 22));
    setSex((p.sex as Sex) ?? 'MALE');
    setCurrentWeightKg(Number(p.currentWeightKg ?? 143));
    setMilestoneWeightKg(Number(p.milestoneWeightKg ?? 125));
    setTargetWeightKg(Number(p.targetWeightKg ?? 100));
    setDailyCalorieTarget(Number(p.dailyCalorieTarget ?? 2400));
    setDailyProteinTarget(Number(p.dailyProteinTarget ?? 165));
    setDailyWaterTargetMl(Number(p.dailyWaterTargetMl ?? 3000));
    setDailyStepsTarget(Number(p.dailyStepsTarget ?? 8000));
  }, [data]);

  const liveMetrics = calculateBodyMetrics({
    weightKg: currentWeightKg,
    heightCm,
    ageYears,
    sex,
  });

  const saveMutation = useMutation({
    mutationFn: () =>
      mydayApi.profile.update({
        heightCm,
        ageYears,
        sex,
        currentWeightKg,
        milestoneWeightKg,
        targetWeightKg,
        dailyCalorieTarget,
        dailyProteinTarget,
        dailyWaterTargetMl,
        dailyStepsTarget,
        locale,
      }),
    onSuccess: () => {
      toast.success(locale === 'ar' ? 'تم حفظ الإعدادات والأهداف' : 'Profile & targets updated');
      queryClient.invalidateQueries({ queryKey: ['profile'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const changePasswordMutation = useMutation({
    mutationFn: () => mydayApi.auth.changePassword(currentPassword, newPassword),
    onSuccess: () => {
      toast.success(locale === 'ar' ? 'تم تغيير كلمة المرور بنجاح' : 'Password updated');
      setCurrentPassword('');
      setNewPassword('');
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : 'Failed to change password'),
  });

  const [pushBusy, setPushBusy] = useState(false);

  const enableBrowserNotifications = async () => {
    if (!('Notification' in window)) {
      toast.error('Notifications not supported in this browser');
      return;
    }
    setPushBusy(true);
    try {
      const perm = await Notification.requestPermission();
      setNotifStatus(perm);
      if (perm !== 'granted') {
        toast.error(
          locale === 'ar'
            ? 'تم رفض صلاحية الإشعارات من المتصفح'
            : 'Notification permission was not granted',
        );
        return;
      }

      if ('serviceWorker' in navigator && 'PushManager' in window && notifMeta?.publicKey) {
        const reg = await navigator.serviceWorker.ready;
        let sub = await reg.pushManager.getSubscription();
        if (!sub) {
          sub = await reg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: urlBase64ToUint8Array(notifMeta.publicKey),
          });
        }
        await mydayApi.notifications.subscribe(sub.toJSON());
        queryClient.invalidateQueries({ queryKey: ['notifications', 'status'] });
        toast.success(
          locale === 'ar'
            ? 'تم ربط إشعارات الخلفية الحقيقية (Web Push) بنجاح!'
            : 'Real background Web Push reminders connected!',
        );
      } else {
        toast.success(
          locale === 'ar'
            ? 'تم تفعيل تنبيهات المتصفح المحلية'
            : 'Browser notifications enabled',
        );
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to enable Web Push');
    } finally {
      setPushBusy(false);
    }
  };

  const disablePushNotifications = async () => {
    setPushBusy(true);
    try {
      let endpoint: string | undefined;
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.getRegistration();
        const sub = await reg?.pushManager.getSubscription();
        if (sub) {
          endpoint = sub.endpoint;
          await sub.unsubscribe().catch(() => undefined);
        }
      }
      await mydayApi.notifications.unsubscribe(endpoint);
      queryClient.invalidateQueries({ queryKey: ['notifications', 'status'] });
      toast.success(locale === 'ar' ? 'تم إيقاف إشعارات الخلفية' : 'Background push disabled');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to disable Web Push');
    } finally {
      setPushBusy(false);
    }
  };

  const testPushMutation = useMutation({
    mutationFn: mydayApi.notifications.sendTest,
    onSuccess: (res) => {
      if (res.sent > 0) {
        toast.success(
          locale === 'ar'
            ? `تم إرسال إشعار الخلفية إلى ${res.sent} جهاز`
            : `Sent background push to ${res.sent} device(s)`,
        );
      } else {
        toast.error(res.reason || 'No active push subscriptions');
      }
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Failed to send test push'),
  });

  const updateNotifPrefMutation = useMutation({
    mutationFn: (payload: { remindersEnabled?: boolean; reminderIntervalM?: number }) =>
      mydayApi.notifications.updatePreferences(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications', 'status'] });
      toast.success(locale === 'ar' ? 'تم تحديث جدول التذكير' : 'Reminder schedule updated');
    },
  });

  const handleExport = async () => {
    const exported = await mydayApi.profile.exportData();
    const blob = new Blob([JSON.stringify(exported, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `becoming-export-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const clearLogsMutation = useMutation({
    mutationFn: mydayApi.profile.clearLogs,
    onSuccess: () => {
      toast.success(locale === 'ar' ? 'تم مسح السجلات بنجاح' : 'Logs cleared');
      queryClient.invalidateQueries();
    },
  });

  const logoutAllMutation = useMutation({
    mutationFn: mydayApi.auth.logoutAll,
    onSuccess: () => {
      toast.success(locale === 'ar' ? 'تم تسجيل الخروج من جميع الأجهزة' : 'All sessions revoked');
      logout();
    },
  });

  const deleteAccountMutation = useMutation({
    mutationFn: () => mydayApi.auth.deleteAccount(deletePassword),
    onSuccess: () => {
      toast.success(locale === 'ar' ? 'تم حذف الحساب نهائياً' : 'Account deleted');
      logout();
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : 'Failed to delete account'),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold sm:text-2xl">
          {locale === 'ar' ? 'الملف الشخصي، الأمان، والحسابات' : 'Profile, Security & Body Metrics'}
        </h1>
        <p className="text-xs text-muted sm:text-sm">
          {locale === 'ar'
            ? 'حسابات Mifflin-St Jeor الدقيقة، تغيير كلمة المرور، التنبيهات، وتصدير بياناتك'
            : 'Mifflin-St Jeor BMR/TDEE calculator, password security, reminders, and data export'}
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="space-y-4 lg:col-span-7">
          <h2 className="text-base font-semibold">
            {locale === 'ar' ? 'بيانات الجسم والأهداف اليومية' : 'Body & Target Configuration'}
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs text-muted">
                {locale === 'ar' ? 'الطول (سم)' : 'Height (cm)'}
              </label>
              <input
                type="number"
                value={heightCm}
                onChange={(e) => setHeightCm(Number(e.target.value))}
                className="w-full rounded-md border border-borderSubtle bg-canvas px-3 py-2 font-en text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-muted">
                {locale === 'ar' ? 'العمر (سنة)' : 'Age (years)'}
              </label>
              <input
                type="number"
                value={ageYears}
                onChange={(e) => setAgeYears(Number(e.target.value))}
                className="w-full rounded-md border border-borderSubtle bg-canvas px-3 py-2 font-en text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-muted">
                {locale === 'ar' ? 'النوع' : 'Sex'}
              </label>
              <select
                value={sex}
                onChange={(e) => setSex(e.target.value as Sex)}
                className="w-full rounded-md border border-borderSubtle bg-canvas px-3 py-2 text-sm"
              >
                <option value="MALE">{locale === 'ar' ? 'ذكر' : 'Male'}</option>
                <option value="FEMALE">{locale === 'ar' ? 'أنثى' : 'Female'}</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-muted">
                {locale === 'ar' ? 'الوزن الحالي (كجم)' : 'Current Weight (kg)'}
              </label>
              <input
                type="number"
                step="0.1"
                value={currentWeightKg}
                onChange={(e) => setCurrentWeightKg(Number(e.target.value))}
                className="w-full rounded-md border border-borderSubtle bg-canvas px-3 py-2 font-en text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-muted">
                {locale === 'ar' ? 'محطة قريبة (كجم)' : 'Milestone (kg)'}
              </label>
              <input
                type="number"
                step="0.5"
                value={milestoneWeightKg}
                onChange={(e) => setMilestoneWeightKg(Number(e.target.value))}
                className="w-full rounded-md border border-borderSubtle bg-canvas px-3 py-2 font-en text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-muted">
                {locale === 'ar' ? 'الوزن المستهدف (كجم)' : 'Final Goal (kg)'}
              </label>
              <input
                type="number"
                step="0.5"
                value={targetWeightKg}
                onChange={(e) => setTargetWeightKg(Number(e.target.value))}
                className="w-full rounded-md border border-borderSubtle bg-canvas px-3 py-2 font-en text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-muted">
                {locale === 'ar' ? 'هدف السعرات' : 'Calories Target (kcal)'}
              </label>
              <input
                type="number"
                value={dailyCalorieTarget}
                onChange={(e) => setDailyCalorieTarget(Number(e.target.value))}
                className="w-full rounded-md border border-borderSubtle bg-canvas px-3 py-2 font-en text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-muted">
                {locale === 'ar' ? 'هدف البروتين (جم)' : 'Protein Target (g)'}
              </label>
              <input
                type="number"
                value={dailyProteinTarget}
                onChange={(e) => setDailyProteinTarget(Number(e.target.value))}
                className="w-full rounded-md border border-borderSubtle bg-canvas px-3 py-2 font-en text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs text-muted">
                {locale === 'ar' ? 'هدف المياه (مل)' : 'Water Target (ml)'}
              </label>
              <input
                type="number"
                value={dailyWaterTargetMl}
                onChange={(e) => setDailyWaterTargetMl(Number(e.target.value))}
                className="w-full rounded-md border border-borderSubtle bg-canvas px-3 py-2 font-en text-sm"
              />
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <Button onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending}>
              <Save className="h-4 w-4" />
              {locale === 'ar' ? 'حفظ التغييرات' : 'Save Settings'}
            </Button>
            <button
              type="button"
              onClick={() => setLocale(locale === 'ar' ? 'en' : 'ar')}
              className="text-xs font-medium text-accent hover:underline"
            >
              {locale === 'ar' ? 'التبديل للإنجليزية (LTR)' : 'Switch to Arabic (RTL)'}
            </button>
          </div>
        </Card>

        <div className="space-y-4 lg:col-span-5">
          <Card className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">
                {locale === 'ar' ? 'حاسبة معدل الحرق (Mifflin-St Jeor)' : 'Mifflin-St Jeor Calculator'}
              </h2>
              <Badge variant="accent">{locale === 'ar' ? 'تحديث مباشر' : 'Live'}</Badge>
            </div>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-muted">BMI</span>
                <span className="font-en font-bold tabular-nums">{liveMetrics.bmi}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted">
                  {locale === 'ar' ? 'معدل الحرق الأساسي (BMR)' : 'BMR'}
                </span>
                <span className="font-en font-bold tabular-nums">
                  {liveMetrics.bmr} {locale === 'ar' ? 'سعرة/يوم' : 'kcal/day'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted">
                  {locale === 'ar' ? 'الاحتياج اليومي التقديري' : 'Estimated TDEE'}
                </span>
                <span className="font-en font-bold tabular-nums">
                  {liveMetrics.tdeeLow}–{liveMetrics.tdeeHigh}{' '}
                  {locale === 'ar' ? 'سعرة' : 'kcal'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted">
                  {locale === 'ar' ? 'السعرات المقترحة لخسارة الدهون' : 'Suggested Fat-Loss Intake'}
                </span>
                <span className="font-en font-bold text-emeraldTech tabular-nums">
                  {liveMetrics.recommendedCalories} {locale === 'ar' ? 'سعرة' : 'kcal'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted">
                  {locale === 'ar' ? 'الحد الأدنى الآمن' : 'Safe Minimum Floor'}
                </span>
                <span className="font-en font-bold text-amberTech tabular-nums">
                  {liveMetrics.minimumSafeCalories} {locale === 'ar' ? 'سعرة' : 'kcal'}
                </span>
              </div>
            </div>
            <Button
              variant="secondary"
              onClick={() => {
                setDailyCalorieTarget(liveMetrics.recommendedCalories);
                setDailyProteinTarget(liveMetrics.macros.proteinGrams);
                setDailyWaterTargetMl(liveMetrics.macros.waterMl);
              }}
              className="w-full text-xs"
            >
              {locale === 'ar' ? 'تطبيق القيم المحسوبة' : 'Apply Recommended Targets'}
            </Button>
          </Card>

          {/* Notifications & Change Password */}
          <Card className="space-y-3">
            <h2 className="flex items-center gap-2 text-sm font-semibold">
              <Bell className="h-4 w-4 text-accent" />
              {locale === 'ar' ? 'إشعارات الخلفية الحقيقية (Web Push)' : 'Real Background Web Push'}
            </h2>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-muted">{locale === 'ar' ? 'صلاحية المتصفح:' : 'Permission:'}</span>
              <div className="flex items-center gap-1.5">
                <Badge variant={notifStatus === 'granted' ? 'emerald' : 'neutral'}>
                  {notifStatus}
                </Badge>
                <Badge variant={(notifMeta?.activeSubscriptions ?? 0) > 0 ? 'emerald' : 'neutral'}>
                  {notifMeta?.activeSubscriptions ?? 0}{' '}
                  {locale === 'ar' ? 'جهاز متصل' : 'device(s)'}
                </Badge>
              </div>
            </div>
            <div className="flex items-center justify-between gap-2 text-xs">
              <label className="text-muted" htmlFor="reminder-interval">
                {locale === 'ar' ? 'تكرار التذكير:' : 'Reminder interval:'}
              </label>
              <select
                id="reminder-interval"
                value={notifMeta?.reminderIntervalM ?? 120}
                onChange={(e) =>
                  updateNotifPrefMutation.mutate({ reminderIntervalM: Number(e.target.value) })
                }
                className="rounded-lg border border-borderSubtle bg-canvas px-2.5 py-1 text-xs outline-none focus:border-accent"
              >
                <option value={60}>{locale === 'ar' ? 'كل ساعة' : 'Every 1 hour'}</option>
                <option value={120}>{locale === 'ar' ? 'كل ساعتين' : 'Every 2 hours'}</option>
                <option value={180}>{locale === 'ar' ? 'كل 3 ساعات' : 'Every 3 hours'}</option>
                <option value={240}>{locale === 'ar' ? 'كل 4 ساعات' : 'Every 4 hours'}</option>
              </select>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button
                variant="secondary"
                disabled={pushBusy}
                onClick={enableBrowserNotifications}
                className="flex-1 text-xs"
              >
                <Bell className="h-3.5 w-3.5" />
                {locale === 'ar' ? 'تفعيل / ربط الإشعارات' : 'Enable / Sync Web Push'}
              </Button>
              {(notifMeta?.activeSubscriptions ?? 0) > 0 && (
                <Button
                  variant="ghost"
                  disabled={testPushMutation.isPending}
                  onClick={() => testPushMutation.mutate()}
                  className="text-xs"
                >
                  {locale === 'ar' ? 'إرسال إشعار تجريبي' : 'Send Test Push'}
                </Button>
              )}
            </div>
            {(notifMeta?.activeSubscriptions ?? 0) > 0 && (
              <button
                type="button"
                disabled={pushBusy}
                onClick={disablePushNotifications}
                className="text-[11px] font-medium text-muted underline hover:text-ink"
              >
                {locale === 'ar' ? 'إيقاف اشتراكات الإشعارات على هذا الجهاز' : 'Disable push on this device'}
              </button>
            )}
          </Card>
        </div>
      </div>

      {/* Password & Privacy Row */}
      <div className="grid gap-6 md:grid-cols-2">
        <Card className="space-y-3">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <KeyRound className="h-4 w-4 text-accent" />
            {locale === 'ar' ? 'تغيير كلمة المرور (أمان الحساب)' : 'Change Account Password'}
          </h2>
          <div className="grid gap-2 sm:grid-cols-2">
            <input
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder={locale === 'ar' ? 'كلمة المرور الحالية' : 'Current password'}
              className="rounded-lg border border-borderSubtle bg-canvas px-3 py-2 text-xs"
            />
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder={locale === 'ar' ? 'كلمة المرور الجديدة (8+ أحرف)' : 'New password (8+ chars)'}
              className="rounded-lg border border-borderSubtle bg-canvas px-3 py-2 text-xs"
            />
          </div>
          <Button
            variant="secondary"
            disabled={!currentPassword || newPassword.length < 8 || changePasswordMutation.isPending}
            onClick={() => changePasswordMutation.mutate()}
            className="text-xs"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            {locale === 'ar' ? 'تحديث كلمة المرور' : 'Update Password'}
          </Button>
        </Card>

        <Card className="space-y-3">
          <h2 className="text-sm font-semibold">
            {locale === 'ar' ? 'الخصوصية وإدارة البيانات والحساب' : 'Privacy, Data & Account Control'}
          </h2>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={handleExport} className="flex-1 text-xs">
              <Download className="h-3.5 w-3.5" />
              {locale === 'ar' ? 'تصدير جميع البيانات (JSON)' : 'Export All Data (JSON)'}
            </Button>
            <Button
              variant="secondary"
              onClick={() => logoutAllMutation.mutate()}
              disabled={logoutAllMutation.isPending}
              className="flex-1 text-xs"
            >
              {locale === 'ar' ? 'إغلاق كل الجلسات' : 'Sign Out All Devices'}
            </Button>
            <Button
              variant="danger"
              onClick={() => clearLogsMutation.mutate()}
              disabled={clearLogsMutation.isPending}
              className="flex-1 text-xs"
            >
              <Trash2 className="h-3.5 w-3.5" />
              {locale === 'ar' ? 'تصفير السجلات' : 'Clear Logs'}
            </Button>
          </div>
          <div className="flex flex-wrap items-center gap-2 border-t border-borderSubtle pt-3">
            <input
              type="password"
              value={deletePassword}
              onChange={(e) => setDeletePassword(e.target.value)}
              placeholder={
                locale === 'ar' ? 'كلمة المرور لحذف الحساب نهائياً' : 'Password to delete account'
              }
              className="flex-1 rounded-lg border border-borderSubtle bg-canvas px-3 py-1.5 text-xs"
            />
            <Button
              variant="danger"
              disabled={!deletePassword || deleteAccountMutation.isPending}
              onClick={() => deleteAccountMutation.mutate()}
              className="py-1.5 text-xs"
            >
              {locale === 'ar' ? 'حذف الحساب نهائياً' : 'Delete Account'}
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
}
