'use client';

import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, Clock, Dumbbell, HeartPulse, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { mydayApi } from '@/lib/api';
import { useLocale } from '@/components/providers';
import { Badge, Button, Card } from '@/components/ui';

export default function WorkoutsPage() {
  const { locale } = useLocale();
  const queryClient = useQueryClient();

  const [completedExercises, setCompletedExercises] = useState<Record<string, boolean>>({});
  const [sessionTitle, setSessionTitle] = useState(
    locale === 'ar' ? 'تمرين مقاومة منزلي خفيف' : 'Home Strength Session',
  );
  const [durationMinutes, setDurationMinutes] = useState(20);
  const [exertionRpe, setExertionRpe] = useState(5);
  const [breathWarning, setBreathWarning] = useState(false);
  const [notes, setNotes] = useState('');

  const { data: plans = [] } = useQuery({
    queryKey: ['workouts', 'plans'],
    queryFn: mydayApi.workouts.plans,
  });

  const { data: sessions = [] } = useQuery({
    queryKey: ['workouts', 'sessions'],
    queryFn: mydayApi.workouts.sessions,
  });

  const activePlan = plans[0];

  const logSessionMutation = useMutation({
    mutationFn: () =>
      mydayApi.workouts.logSession({
        planId: activePlan?.id,
        title: sessionTitle,
        durationMinutes,
        exertionRpe,
        breathWarning,
        notes: notes.trim() || undefined,
      }),
    onSuccess: () => {
      toast.success(locale === 'ar' ? 'تم تسجيل جلسة التمرين' : 'Workout session logged');
      setCompletedExercises({});
      setNotes('');
      queryClient.invalidateQueries({ queryKey: ['workouts', 'sessions'] });
    },
  });

  const deleteSessionMutation = useMutation({
    mutationFn: (id: string) => mydayApi.workouts.deleteSession(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['workouts', 'sessions'] }),
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold sm:text-2xl">
            <Dumbbell className="h-5 w-5 shrink-0 text-accent sm:h-6 sm:w-6" />
            {locale === 'ar' ? 'مخطط التمارين المنزلية' : 'Home Workout Planner'}
          </h1>
          <p className="text-xs text-muted sm:text-sm">
            {locale === 'ar'
              ? 'برنامج متدرج بدون أدوات، مصمم لحماية النفس والمفاصل وبناء القوة تدريجياً'
              : 'Progressive no-equipment home strength routine designed for safety & stamina'}
          </p>
        </div>
        <Badge variant="emerald">
          <HeartPulse className="h-3.5 w-3.5" />
          {locale === 'ar' ? 'تدرج آمن للمنزل' : 'Low-Impact Safe'}
        </Badge>
      </div>

      {/* Safety Disclaimer */}
      {breathWarning && (
        <Card className="bg-elevated">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amberTech" />
            <p className="text-sm font-medium">
              {locale === 'ar'
                ? 'تنبيه مهم: لو حسيت بنهجان شديد أو دوخة أو ألم في الصدر أثناء التمرين، وقف فوراً، ارتاح، واستشر طبيب لتقييم المجهود والضغط.'
                : 'Safety cue: Stop exercising immediately if experiencing excessive shortness of breath, dizziness, or chest discomfort, and seek medical evaluation.'}
            </p>
          </div>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-5">
        {/* Active Plan & Checklist */}
        <Card className="space-y-4 lg:col-span-3">
          {activePlan ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold">
                    {locale === 'ar' && activePlan.titleAr
                      ? activePlan.titleAr
                      : activePlan.title}
                  </h2>
                  {activePlan.description && (
                    <p className="mt-0.5 text-xs text-muted">{activePlan.description}</p>
                  )}
                </div>
                <Badge variant="accent">
                  {activePlan.daysPerWeek} {locale === 'ar' ? 'أيام/أسبوع' : 'days/week'}
                </Badge>
              </div>

              <div className="space-y-2.5">
                {activePlan.exercises.map((ex) => {
                  const checked = Boolean(completedExercises[ex.id]);
                  return (
                    <button
                      key={ex.id}
                      onClick={() =>
                        setCompletedExercises((prev) => ({ ...prev, [ex.id]: !checked }))
                      }
                      className={`flex w-full items-start justify-between gap-3 rounded-md border border-borderSubtle p-3.5 text-start transition-colors ${
                        checked ? 'bg-elevated' : 'bg-canvas hover:bg-elevated'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <CheckCircle2
                          className={`mt-0.5 h-5 w-5 shrink-0 ${
                            checked ? 'text-emeraldTech' : 'text-muted'
                          }`}
                        />
                        <div>
                          <div className={`text-sm font-semibold ${checked ? 'line-through text-muted' : ''}`}>
                            {locale === 'ar' && ex.nameAr ? ex.nameAr : ex.name}
                          </div>
                          {ex.notes && <div className="mt-0.5 text-xs text-muted">{ex.notes}</div>}
                        </div>
                      </div>
                      <div className="shrink-0 text-end font-en text-xs">
                        <div className="font-semibold text-accent tabular-nums">
                          {ex.targetSets} × {ex.targetReps}
                        </div>
                        <div className="text-[11px] text-muted tabular-nums">
                          {locale === 'ar' ? `راحة ${ex.restSeconds} ث` : `Rest ${ex.restSeconds}s`}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            <div className="h-40 animate-pulse rounded-lg bg-elevated" />
          )}
        </Card>

        {/* Log Session & History */}
        <div className="space-y-4 lg:col-span-2">
          <Card className="space-y-4">
            <h2 className="text-base font-semibold">
              {locale === 'ar' ? 'تسجيل جلسة تمرين' : 'Log Workout Session'}
            </h2>
            <div>
              <label className="mb-1 block text-xs text-muted">
                {locale === 'ar' ? 'اسم التمرين' : 'Session Title'}
              </label>
              <input
                value={sessionTitle}
                onChange={(e) => setSessionTitle(e.target.value)}
                className="w-full rounded-lg border border-borderSubtle bg-canvas px-3 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 flex items-center gap-1 text-xs text-muted">
                  <Clock className="h-3 w-3" /> {locale === 'ar' ? 'المدة (دقيقة)' : 'Minutes'}
                </label>
                <input
                  type="number"
                  min={5}
                  max={180}
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(Number(e.target.value) || 15)}
                  className="w-full rounded-lg border border-borderSubtle bg-canvas px-3 py-2 text-sm font-en"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-muted">
                  {locale === 'ar' ? `المجهود (${exertionRpe}/10)` : `Exertion RPE (${exertionRpe}/10)`}
                </label>
                <input
                  type="range"
                  min={1}
                  max={10}
                  value={exertionRpe}
                  onChange={(e) => setExertionRpe(Number(e.target.value))}
                  className="mt-2 w-full accent-accent"
                />
              </div>
            </div>

            <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-borderSubtle bg-canvas px-3 py-2.5 text-xs">
              <input
                type="checkbox"
                checked={breathWarning}
                onChange={(e) => setBreathWarning(e.target.checked)}
                className="h-4 w-4 accent-amberTech"
              />
              <span>
                {locale === 'ar'
                  ? 'شعرت بنهجان شديد أو تعب غير معتاد'
                  : 'Experienced unusual breathlessness / strain'}
              </span>
            </label>

            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={locale === 'ar' ? 'ملاحظات (اختياري)...' : 'Notes (optional)...'}
              className="w-full rounded-lg border border-borderSubtle bg-canvas px-3 py-2 text-xs"
            />

            <Button
              onClick={() => logSessionMutation.mutate()}
              disabled={logSessionMutation.isPending}
              className="w-full"
            >
              <Plus className="h-4 w-4" />
              {locale === 'ar' ? 'حفظ جلسة التمرين' : 'Save Workout Session'}
            </Button>
          </Card>

          <Card className="space-y-3">
            <h2 className="text-sm font-semibold">
              {locale === 'ar' ? 'سجل التمارين الأخيرة' : 'Recent Sessions'}
            </h2>
            <div className="space-y-2">
              {sessions.length === 0 ? (
                <p className="text-xs text-muted">
                  {locale === 'ar' ? 'ابدأ بتسجيل أول جلسة تمرين لك!' : 'Log your first session above!'}
                </p>
              ) : (
                sessions.map((s) => (
                  <div
                    key={s.id}
                    className="flex items-center justify-between rounded-lg bg-elevated/60 px-3 py-2 text-xs"
                  >
                    <div>
                      <div className="font-semibold">{s.title}</div>
                      <div className="font-en text-muted tabular-nums">
                        {s.performedAt.slice(0, 10)} · {s.durationMinutes} min · RPE {s.exertionRpe}/10
                      </div>
                    </div>
                    <button
                      onClick={() => deleteSessionMutation.mutate(s.id)}
                      className="text-muted hover:text-red-500"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

