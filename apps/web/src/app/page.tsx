'use client';

import React from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  Bot,
  CheckCircle2,
  Droplets,
  Dumbbell,
  Flame,
  Footprints,
  Moon,
  Plus,
  RefreshCw,
  Scale,
} from 'lucide-react';
import { toast } from 'sonner';
import { mydayApi } from '@/lib/api';
import { useLocale, useSelectedDate } from '@/components/providers';
import { Badge, Button, Card, CompletionRing, IconBadge, ProgressBar } from '@/components/ui';

const WeightAreaChart = dynamic(
  () => import('@/components/charts').then((m) => m.WeightAreaChart),
  { ssr: false, loading: () => <div className="h-52 w-full animate-pulse rounded-lg bg-elevated" /> },
);

const StepsBarChart = dynamic(
  () => import('@/components/charts').then((m) => m.StepsBarChart),
  { ssr: false, loading: () => <div className="h-52 w-full animate-pulse rounded-lg bg-elevated" /> },
);

export default function DashboardPage() {
  const { t, locale } = useLocale();
  const { selectedDate, isToday } = useSelectedDate();
  const queryClient = useQueryClient();

  const { data: summary, isLoading } = useQuery({
    queryKey: ['dashboard', selectedDate],
    queryFn: () => mydayApi.dashboard.today(selectedDate),
  });

  const { data: weights } = useQuery({
    queryKey: ['health', 'weights'],
    queryFn: mydayApi.health.weights,
  });

  const { data: activity } = useQuery({
    queryKey: ['health', 'activity', selectedDate],
    queryFn: () => mydayApi.health.activityDaily(selectedDate),
  });

  const { data: nutrition } = useQuery({
    queryKey: ['nutrition', 'daily', selectedDate],
    queryFn: () => mydayApi.nutrition.daily(selectedDate),
  });

  const { data: tasks } = useQuery({
    queryKey: ['planner', 'tasks'],
    queryFn: mydayApi.planner.tasks,
  });

  const { data: habits } = useQuery({
    queryKey: ['planner', 'habits'],
    queryFn: mydayApi.planner.habits,
  });

  const waterMutation = useMutation({
    mutationFn: (ml: number) => mydayApi.hydration.log(ml, isToday ? undefined : selectedDate),
    onSuccess: (_data, ml) => {
      toast.success(`+${ml} ml`);
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['hydration'] });
    },
  });

  const refreshInsightMutation = useMutation({
    mutationFn: mydayApi.ai.generateInsight,
    onSuccess: () => {
      toast.success(locale === 'ar' ? 'تم تحديث التحليل الذكي من بياناتك' : 'Insight updated');
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const toggleTaskMutation = useMutation({
    mutationFn: ({ id, completed }: { id: string; completed: boolean }) =>
      mydayApi.planner.toggleTask(id, completed),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['planner', 'tasks'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const toggleHabitMutation = useMutation({
    mutationFn: (id: string) => mydayApi.planner.toggleHabit(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['planner', 'habits'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  if (isLoading || !summary) {
    return (
      <div className="space-y-5">
        <div className="h-32 animate-pulse rounded-lg bg-elevated" />
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-36 animate-pulse rounded-lg bg-elevated" />
          ))}
        </div>
      </div>
    );
  }

  const remainingCalories = Math.max(0, summary.targets.calories - summary.nutrition.calories);
  const macroSum = Math.max(
    1,
    summary.nutrition.proteinGrams * 4 +
      summary.nutrition.carbsGrams * 4 +
      summary.nutrition.fatGrams * 9,
  );
  const pPct = Math.round(((summary.nutrition.proteinGrams * 4) / macroSum) * 100);
  const cPct = Math.round(((summary.nutrition.carbsGrams * 4) / macroSum) * 100);
  const fPct = Math.max(0, 100 - pPct - cPct);

  const waterPct = Math.min(
    100,
    Math.round((summary.hydration.totalMl / Math.max(1, summary.hydration.targetMl)) * 100),
  );

  const weightChartData = (weights?.logs ?? []).map((w) => ({
    date: w.measuredAt.slice(5, 10),
    weight: w.weightKg,
  }));
  const stepsChartData = (activity?.weeklySeries ?? []).map((d) => ({
    date: d.date.slice(5, 10),
    steps: d.steps,
  }));

  return (
    <div className="space-y-6">
      {/* Daily Briefing Header — 1 primary CTA + clean secondary text links */}
      <Card className="p-4 sm:p-6">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center lg:gap-5">
          <div className="flex items-center gap-3.5 sm:gap-4">
            <CompletionRing
              value={summary.completionScore}
              size={72}
              strokeWidth={6}
              label={locale === 'ar' ? 'إنجاز' : 'score'}
            />
            <div className="min-w-0 space-y-1">
              <p className="font-en text-xs font-semibold text-muted">
                {summary.date}{' '}
                {!isToday && (locale === 'ar' ? '· سجل يوم سابق' : '· Historical view')}
              </p>
              <h1 className="text-xl font-bold sm:text-2xl md:text-3xl">
                {t.greeting} {summary.user.name.split(' ')[0]}
              </h1>
              <p className="text-xs text-muted">{t.dailyOverview}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <Link href="/nutrition" className="text-xs font-semibold text-ink hover:text-accent hover:underline">
              {t.logMeal}
            </Link>
            <Link href="/workouts" className="text-xs font-semibold text-ink hover:text-accent hover:underline">
              {t.nav.workouts}
            </Link>
            <Link href="/ai">
              <Button className="text-xs">
                <Bot className="h-3.5 w-3.5" />
                {t.askAi}
              </Button>
            </Link>
          </div>
        </div>
      </Card>

      {/* Safety Alert */}
      {summary.nutrition.underEatingWarning && (
        <Card className="bg-elevated">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amberTech" />
            <p className="text-sm font-medium text-ink">{t.underEatingAlert}</p>
          </div>
        </Card>
      )}

      {/* Smart Reminders (2-column list instead of 3-card grid) */}
      {summary.reminders && summary.reminders.length > 0 && (
        <div className="grid gap-2.5 sm:grid-cols-2">
          {summary.reminders.map((rem) => (
            <div
              key={rem.id}
              className="flex items-start gap-2.5 rounded-lg border border-borderSubtle bg-surface px-4 py-3 text-xs"
            >
              <Bell className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
              <div>
                <div className="font-semibold text-ink">{rem.title}</div>
                <div className="text-muted">{rem.body}</div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 4 KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* Calories + Stacked Macro Mix Bar */}
        <Card className="flex flex-col justify-between space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted">{t.calories}</span>
            <IconBadge>
              <Flame className="h-4 w-4" />
            </IconBadge>
          </div>
          <div>
            <div className="flex items-baseline gap-1.5">
              <span className="font-en text-2xl font-bold tabular-nums">
                {summary.nutrition.calories.toLocaleString()}
              </span>
              <span className="font-en text-xs text-muted tabular-nums">
                / {summary.targets.calories.toLocaleString()}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-muted tabular-nums">
              {remainingCalories} {locale === 'ar' ? 'سعرة متبقية' : 'kcal remaining'}
            </p>
          </div>
          <div className="space-y-1.5">
            <div className="flex h-2 w-full overflow-hidden rounded bg-elevated">
              {summary.nutrition.calories > 0 ? (
                <>
                  <div className="bg-emeraldTech transition-all" style={{ width: `${pPct}%` }} />
                  <div className="bg-accent transition-all" style={{ width: `${cPct}%` }} />
                  <div className="bg-amberTech transition-all" style={{ width: `${fPct}%` }} />
                </>
              ) : null}
            </div>
            <div className="flex justify-between font-en text-[11px] text-muted tabular-nums">
              <span>P {summary.nutrition.proteinGrams}g</span>
              <span>C {summary.nutrition.carbsGrams}g</span>
              <span>F {summary.nutrition.fatGrams}g</span>
            </div>
          </div>
        </Card>

        {/* Hydration with Subtle Water Tank Fill */}
        <Card className="relative flex flex-col justify-between space-y-3 overflow-hidden">
          <div
            className="pointer-events-none absolute inset-x-0 bottom-0 bg-accent/10 transition-all duration-500"
            style={{ height: `${waterPct}%` }}
          />
          <div className="relative flex items-center justify-between">
            <span className="text-xs font-semibold text-muted">{t.water}</span>
            <IconBadge>
              <Droplets className="h-4 w-4" />
            </IconBadge>
          </div>
          <div className="relative">
            <div className="flex items-baseline gap-1.5">
              <span className="font-en text-2xl font-bold tabular-nums">
                {(summary.hydration.totalMl / 1000).toFixed(2)} L
              </span>
              <span className="font-en text-xs text-muted tabular-nums">
                / {(summary.hydration.targetMl / 1000).toFixed(1)} L
              </span>
            </div>
            <p className="mt-0.5 font-en text-xs text-accent tabular-nums">{waterPct}%</p>
          </div>
          <div className="relative flex gap-1.5">
            <button
              onClick={() => waterMutation.mutate(250)}
              className="flex-1 rounded-md border border-borderSubtle bg-surface py-1.5 text-xs font-semibold transition-colors hover:bg-elevated"
            >
              +250 ml
            </button>
            <button
              onClick={() => waterMutation.mutate(500)}
              className="flex-1 rounded-md border border-borderSubtle bg-surface py-1.5 text-xs font-semibold transition-colors hover:bg-elevated"
            >
              +500 ml
            </button>
          </div>
        </Card>

        {/* Steps & Sleep */}
        <Card className="flex flex-col justify-between space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted">{t.steps}</span>
            <IconBadge>
              <Footprints className="h-4 w-4" />
            </IconBadge>
          </div>
          <div>
            <div className="flex items-baseline gap-1.5">
              <span className="font-en text-2xl font-bold tabular-nums">
                {summary.activity.steps.toLocaleString()}
              </span>
              <span className="font-en text-xs text-muted tabular-nums">
                / {summary.activity.stepsTarget.toLocaleString()}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-muted tabular-nums">
              {summary.activity.activeCalories}{' '}
              {locale === 'ar' ? 'سعرة نشاط' : 'active kcal'}
            </p>
          </div>
          <div className="space-y-1.5">
            <ProgressBar
              value={summary.activity.steps}
              max={summary.activity.stepsTarget}
              colorClass="bg-accent"
            />
            <div className="flex items-center justify-between font-en text-[11px] text-muted tabular-nums">
              <span>{(summary.activity.distanceMeters / 1000).toFixed(1)} km</span>
              <span className="flex items-center gap-1">
                <Moon className="h-3 w-3" />
                {(summary.activity.sleepMinutes / 60).toFixed(1)}h
              </span>
            </div>
          </div>
        </Card>

        {/* Weight & Trajectory */}
        <Card className="flex flex-col justify-between space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted">{t.weight}</span>
            <IconBadge>
              <Scale className="h-4 w-4" />
            </IconBadge>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-en text-2xl font-bold tabular-nums">
              {summary.weight.latestKg} {locale === 'ar' ? 'كجم' : 'kg'}
            </span>
            <Badge variant={summary.weight.changeSinceStartKg <= 0 ? 'emerald' : 'neutral'}>
              <span className="font-en tabular-nums">{summary.weight.changeSinceStartKg} kg</span>
            </Badge>
          </div>
          <div className="space-y-1.5">
            <ProgressBar
              value={Math.max(0, summary.profile.startWeightKg - summary.weight.latestKg)}
              max={Math.max(1, summary.profile.startWeightKg - summary.profile.targetWeightKg)}
              colorClass="bg-accent"
            />
            <div className="flex justify-between text-[11px] text-muted tabular-nums">
              <span>
                {locale === 'ar' ? 'محطة:' : 'Next:'} {summary.profile.milestoneWeightKg}{' '}
                {locale === 'ar' ? 'كجم' : 'kg'}
              </span>
              <span>
                {locale === 'ar' ? 'الهدف:' : 'Goal:'} {summary.profile.targetWeightKg}{' '}
                {locale === 'ar' ? 'كجم' : 'kg'}
              </span>
            </div>
          </div>
        </Card>
      </div>

      {/* Macros (Asymmetric 12-col: 8 + 4, and 4-col internal split with Protein highlighted) */}
      <div className="grid gap-4 lg:grid-cols-12">
        <Card className="space-y-4 lg:col-span-8">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">
              {locale === 'ar' ? 'توزيع الماكروز' : 'Macro Breakdown'}
            </h2>
            <Link href="/nutrition" className="flex items-center gap-1 text-xs font-medium text-accent hover:underline">
              {locale === 'ar' ? 'تفاصيل الأكل' : 'Manage Nutrition'}
              <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
            </Link>
          </div>
          <div className="grid gap-3 sm:grid-cols-4">
            <div className="space-y-2 rounded-md border border-borderSubtle bg-canvas p-3.5 sm:col-span-2">
              <div className="flex justify-between text-xs">
                <span className="font-medium text-muted">{t.protein}</span>
                <span className="font-en font-bold tabular-nums">
                  {summary.nutrition.proteinGrams} / {summary.targets.proteinGrams}g
                </span>
              </div>
              <ProgressBar
                value={summary.nutrition.proteinGrams}
                max={summary.targets.proteinGrams}
                colorClass="bg-emeraldTech"
              />
            </div>
            <div className="space-y-2 rounded-md border border-borderSubtle bg-canvas p-3.5">
              <div className="flex justify-between text-xs">
                <span className="font-medium text-muted">{t.carbs}</span>
                <span className="font-en font-bold tabular-nums">
                  {summary.nutrition.carbsGrams} / {summary.targets.carbsGrams}g
                </span>
              </div>
              <ProgressBar
                value={summary.nutrition.carbsGrams}
                max={summary.targets.carbsGrams}
                colorClass="bg-accent"
              />
            </div>
            <div className="space-y-2 rounded-md border border-borderSubtle bg-canvas p-3.5">
              <div className="flex justify-between text-xs">
                <span className="font-medium text-muted">{t.fat}</span>
                <span className="font-en font-bold tabular-nums">
                  {summary.nutrition.fatGrams} / {summary.targets.fatGrams}g
                </span>
              </div>
              <ProgressBar
                value={summary.nutrition.fatGrams}
                max={summary.targets.fatGrams}
                colorClass="bg-amberTech"
              />
            </div>
          </div>
        </Card>

        <Card className="flex flex-col justify-between space-y-3 bg-elevated lg:col-span-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5 text-ink">
              <img
                src="/avatar/sayed-bitmoji.jpg"
                alt="Sayed AI"
                className="h-8 w-8 rounded-md border border-borderSubtle object-cover"
              />
              <h2 className="text-sm font-semibold">{t.aiInsight}</h2>
            </div>
            <button
              onClick={() => refreshInsightMutation.mutate()}
              disabled={refreshInsightMutation.isPending}
              className="rounded-md p-1 text-accent transition-colors hover:bg-surface"
              title={locale === 'ar' ? 'تحديث الملخص من بياناتك' : 'Generate fresh insight'}
              aria-label="Refresh AI insight"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${refreshInsightMutation.isPending ? 'animate-spin' : ''}`}
              />
            </button>
          </div>
          <p className="text-xs leading-relaxed text-ink">{summary.dailyInsight}</p>
          <Link href="/ai" className="text-xs font-semibold text-accent hover:underline">
            {locale === 'ar' ? 'افتح المساعد الشخصي' : 'Open AI Assistant'}
          </Link>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="space-y-3">
          <h2 className="text-sm font-semibold">{t.weightTrend}</h2>
          <WeightAreaChart data={weightChartData} />
        </Card>

        <Card className="space-y-3">
          <h2 className="text-sm font-semibold">{t.stepsTrend}</h2>
          <StepsBarChart data={stepsChartData} />
        </Card>
      </div>

      {/* Bottom Operational Lists (Asymmetric 5 + 4 + 3 instead of equal 3-cards) */}
      <div className="grid gap-4 lg:grid-cols-12">
        <Card className="space-y-3 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">{t.todaysMeals}</h2>
            <Link href="/nutrition" className="text-xs font-medium text-accent hover:underline">
              + {t.logMeal}
            </Link>
          </div>
          <div className="space-y-2">
            {(nutrition?.meals ?? []).length === 0 ? (
              <p className="text-xs text-muted">
                {locale === 'ar' ? 'لم تُسجل وجبات لهذا اليوم.' : 'No meals logged for this date.'}
              </p>
            ) : (
              nutrition?.meals.map((meal) => (
                <div
                  key={meal.id}
                  className="flex items-center justify-between rounded-md border border-borderSubtle bg-canvas px-3 py-2 text-xs"
                >
                  <div>
                    <div className="font-semibold">{meal.name}</div>
                    <div className="text-muted">
                      {meal.items.map((i) => `${i.foodName} (${i.quantityGrams}g)`).join(' · ')}
                    </div>
                  </div>
                  <span className="font-en font-semibold tabular-nums">
                    {meal.totalCalories} {locale === 'ar' ? 'سعرة' : 'kcal'}
                  </span>
                </div>
              ))
            )}
          </div>
        </Card>

        <Card className="space-y-3 lg:col-span-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">{t.todaysTasks}</h2>
            <Link href="/planner" className="text-xs font-medium text-accent hover:underline">
              {locale === 'ar' ? 'الكل' : 'View all'}
            </Link>
          </div>
          <div className="space-y-2">
            {(tasks ?? []).slice(0, 5).map((task) => {
              const done = task.completedAt !== null;
              return (
                <button
                  key={task.id}
                  onClick={() => toggleTaskMutation.mutate({ id: task.id, completed: !done })}
                  className="flex w-full items-center gap-2.5 rounded-md border border-borderSubtle bg-canvas px-3 py-2 text-start text-xs transition-colors hover:bg-elevated"
                >
                  <CheckCircle2
                    className={`h-4 w-4 shrink-0 ${done ? 'text-accent' : 'text-muted'}`}
                  />
                  <span className={done ? 'line-through text-muted' : ''}>{task.title}</span>
                </button>
              );
            })}
          </div>
        </Card>

        <Card className="space-y-3 lg:col-span-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">{t.dailyHabits}</h2>
            <Link href="/habits" className="text-xs font-medium text-accent hover:underline">
              {locale === 'ar' ? 'الأسبوع' : 'Week'}
            </Link>
          </div>
          <div className="space-y-2">
            {(habits ?? []).map((habit) => {
              const done = habit.completedTodayCount >= habit.targetPerDay;
              return (
                <button
                  key={habit.id}
                  onClick={() => toggleHabitMutation.mutate(habit.id)}
                  className="flex w-full items-center justify-between rounded-md border border-borderSubtle bg-canvas px-3 py-2 text-start text-xs transition-colors hover:bg-elevated"
                >
                  <span className="flex items-center gap-2">
                    <CheckCircle2
                      className={`h-4 w-4 ${done ? 'text-accent' : 'text-muted'}`}
                    />
                    <span>{locale === 'ar' && habit.nameAr ? habit.nameAr : habit.name}</span>
                  </span>
                  <Badge variant={done ? 'emerald' : 'neutral'}>{habit.streakDays}d</Badge>
                </button>
              );
            })}
          </div>
        </Card>
      </div>
    </div>
  );
}
