'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BookOpen,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Flame,
  Pencil,
  Plus,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { mydayApi } from '@/lib/api';
import { useLocale } from '@/components/providers';
import { Badge, Button, Card, CompletionRing, IconBadge } from '@/components/ui';

const MOOD_OPTIONS = [
  { id: 'GREAT', dotClass: 'bg-emeraldTech', ar: 'ممتاز', en: 'Great' },
  { id: 'GOOD', dotClass: 'bg-accent', ar: 'رايق', en: 'Good' },
  { id: 'OKAY', dotClass: 'bg-muted', ar: 'عادي', en: 'Okay' },
  { id: 'TIRED', dotClass: 'bg-amberTech', ar: 'مجهد', en: 'Tired' },
  { id: 'STRESSED', dotClass: 'bg-red-500', ar: 'مضغوط', en: 'Stressed' },
] as const;

function getSatStartKey(dateStr?: string): string {
  const base = dateStr ? new Date(`${dateStr}T00:00:00.000Z`) : new Date();
  const utcDay = base.getUTCDay(); // 0=Sun..6=Sat
  const diffFromSat = (utcDay + 1) % 7;
  const sat = new Date(
    Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate() - diffFromSat),
  );
  return sat.toISOString().slice(0, 10);
}

function shiftDayKey(dayKey: string, deltaDays: number): string {
  const d = new Date(`${dayKey}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return d.toISOString().slice(0, 10);
}

function formatDayLabel(dayKey: string, locale: 'ar' | 'en') {
  const d = new Date(`${dayKey}T12:00:00Z`);
  const weekday = new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-US', {
    weekday: 'short',
    timeZone: 'UTC',
  }).format(d);
  const shortDate = dayKey.slice(5); // MM-DD
  return { weekday, shortDate };
}

export default function HabitsJournalPage() {
  const { locale } = useLocale();
  const queryClient = useQueryClient();
  const todayKey = new Date().toISOString().slice(0, 10);

  const [weekStart, setWeekStart] = useState<string>(() => getSatStartKey());
  const [selectedDay, setSelectedDay] = useState<string>(todayKey);

  const [newHabitName, setNewHabitName] = useState('');
  const [editingHabitId, setEditingHabitId] = useState<string | null>(null);
  const [editingHabitText, setEditingHabitText] = useState('');

  const [journalMood, setJournalMood] = useState<string | null>(null);
  const [journalNote, setJournalNote] = useState('');

  const { data: weekData, isLoading } = useQuery({
    queryKey: ['habits', 'week', weekStart],
    queryFn: () => mydayApi.planner.habitsWeek(weekStart),
  });

  const activeDay = useMemo(() => {
    if (!weekData?.days.length) return undefined;
    return weekData.days.find((d) => d.dayKey === selectedDay) ?? weekData.days[0];
  }, [weekData, selectedDay]);

  useEffect(() => {
    if (!activeDay) return;
    setSelectedDay(activeDay.dayKey);
    setJournalMood(activeDay.journal.mood ?? null);
    setJournalNote(activeDay.journal.note ?? '');
  }, [activeDay?.dayKey, activeDay?.journal.mood, activeDay?.journal.note]);

  const createHabitMutation = useMutation({
    mutationFn: () =>
      mydayApi.planner.createHabit({
        name: newHabitName.trim(),
        nameAr: newHabitName.trim(),
      }),
    onSuccess: () => {
      setNewHabitName('');
      toast.success(locale === 'ar' ? 'تمت إضافة العادة بنجاح' : 'Habit added');
      queryClient.invalidateQueries({ queryKey: ['habits'] });
      queryClient.invalidateQueries({ queryKey: ['planner', 'habits'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const renameHabitMutation = useMutation({
    mutationFn: ({ id, name }: { id: string; name: string }) =>
      mydayApi.planner.updateHabit(id, { name, nameAr: name }),
    onSuccess: () => {
      setEditingHabitId(null);
      setEditingHabitText('');
      toast.success(locale === 'ar' ? 'تم تعديل العادة' : 'Habit updated');
      queryClient.invalidateQueries({ queryKey: ['habits'] });
      queryClient.invalidateQueries({ queryKey: ['planner', 'habits'] });
    },
  });

  const deleteHabitMutation = useMutation({
    mutationFn: (id: string) => mydayApi.planner.deleteHabit(id),
    onSuccess: () => {
      toast.success(locale === 'ar' ? 'تم حذف العادة' : 'Habit removed');
      queryClient.invalidateQueries({ queryKey: ['habits'] });
      queryClient.invalidateQueries({ queryKey: ['planner', 'habits'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const toggleHabitDayMutation = useMutation({
    mutationFn: ({ id, dayKey }: { id: string; dayKey: string }) =>
      mydayApi.planner.toggleHabit(id, dayKey),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['habits'] });
      queryClient.invalidateQueries({ queryKey: ['planner', 'habits'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const saveJournalMutation = useMutation({
    mutationFn: () =>
      mydayApi.planner.saveJournal(selectedDay, {
        mood: journalMood,
        note: journalNote,
      }),
    onSuccess: () => {
      toast.success(
        locale === 'ar'
          ? `تم حفظ يوميات ومود ${selectedDay}`
          : `Saved journal & mood for ${selectedDay}`,
      );
      queryClient.invalidateQueries({ queryKey: ['habits', 'week'] });
    },
  });

  const habits = weekData?.habits ?? [];
  const days = weekData?.days ?? [];

  const weeklyAvgPct = useMemo(() => {
    if (!days.length) return 0;
    return Math.round(days.reduce((acc, d) => acc + d.percentage, 0) / days.length);
  }, [days]);

  return (
    <div className="space-y-6">
      {/* Header & Week Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <CalendarDays className="h-5 w-5 text-accent" />
          <div>
            <h1 className="text-xl font-bold sm:text-2xl">
              {locale === 'ar'
                ? 'العادات الأسبوعية واليوميات'
                : 'Weekly Habits, Mood & Journal'}
            </h1>
            <p className="text-xs text-muted sm:text-sm">
              {locale === 'ar'
                ? 'تابع نسبة إنجازك لكل يوم في الأسبوع واكتب ملخص يومك ومودك بحرية'
                : 'Track daily completion % across all 7 days with your personal journal & mood'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Badge variant="emerald">
            <span className="font-en tabular-nums">
              {locale === 'ar' ? `متوسط الأسبوع: ${weeklyAvgPct}%` : `Week Avg: ${weeklyAvgPct}%`}
            </span>
          </Badge>
          <div className="flex items-center gap-1 rounded-lg border border-borderSubtle bg-surface px-1.5 py-1">
            <button
              type="button"
              onClick={() => setWeekStart((w) => shiftDayKey(w, -7))}
              className="rounded-lg p-1 text-muted hover:bg-elevated hover:text-ink"
              aria-label="Previous week"
            >
              <ChevronLeft className="h-4 w-4 rtl:rotate-180" />
            </button>
            <button
              type="button"
              onClick={() => {
                const currentSat = getSatStartKey();
                setWeekStart(currentSat);
                setSelectedDay(todayKey);
              }}
              className="rounded-lg px-2.5 py-1 text-xs font-semibold hover:bg-elevated"
            >
              {locale === 'ar' ? 'هذا الأسبوع' : 'This Week'}
            </button>
            <button
              type="button"
              onClick={() => setWeekStart((w) => shiftDayKey(w, 7))}
              className="rounded-lg p-1 text-muted hover:bg-elevated hover:text-ink"
              aria-label="Next week"
            >
              <ChevronRight className="h-4 w-4 rtl:rotate-180" />
            </button>
          </div>
        </div>
      </div>

      {/* 7-Day Week Cards with Center Percentage Rings */}
      {isLoading ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
          {Array.from({ length: 7 }).map((_, i) => (
            <div key={i} className="h-40 animate-pulse rounded-lg border border-borderSubtle bg-surface" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
          {days.map((day) => {
            const { weekday, shortDate } = formatDayLabel(day.dayKey, locale);
            const isSelected = activeDay?.dayKey === day.dayKey;
            const isToday = day.dayKey === todayKey;
            const moodObj = MOOD_OPTIONS.find((m) => m.id === day.journal?.mood);

            return (
              <button
                key={day.dayKey}
                type="button"
                onClick={() => setSelectedDay(day.dayKey)}
                className={`flex flex-col items-center justify-between gap-2 rounded-lg border p-3.5 text-center transition-colors ${
                  isSelected
                    ? 'border-accent bg-elevated'
                    : 'border-borderSubtle bg-surface hover:bg-elevated'
                }`}
              >
                <div className="flex w-full items-center justify-between text-xs">
                  <span className="font-bold text-ink">{weekday}</span>
                  <span className="font-en text-[11px] text-muted tabular-nums">{shortDate}</span>
                </div>

                {/* Center Percentage Ring */}
                <CompletionRing
                  value={day.percentage}
                  size={68}
                  strokeWidth={6}
                  label={`${day.completedCount}/${day.totalHabits}`}
                />

                <div className="flex min-h-[22px] w-full items-center justify-between text-[11px]">
                  {isToday ? (
                    <span className="rounded bg-accent/15 px-1.5 py-0.5 text-[10px] font-bold text-accent">
                      {locale === 'ar' ? 'اليوم' : 'Today'}
                    </span>
                  ) : (
                    <span className="text-[10px] text-muted">
                      {day.journal.note ? (locale === 'ar' ? 'ملاحظة' : 'Note') : '—'}
                    </span>
                  )}
                  {moodObj && (
                    <span className="inline-flex items-center gap-1 text-[10px] text-muted">
                      <span className={`h-2 w-2 rounded-full ${moodObj.dotClass}`} />
                      <span>{locale === 'ar' ? moodObj.ar : moodObj.en}</span>
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Focused Day Checklist + Journal & Mood */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Selected Day Habits Checklist + Manage Habits */}
        <Card className="space-y-4 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 text-base font-semibold">
                <CheckCircle2 className="h-4 w-4 text-emeraldTech" />
                {locale === 'ar'
                  ? `عادات يوم ${activeDay?.dayKey ?? selectedDay}`
                  : `Habits for ${activeDay?.dayKey ?? selectedDay}`}
              </h2>
              <p className="text-xs text-muted">
                {locale === 'ar'
                  ? 'اضغط على أي عادة لتسجيلها، أو أضف وعدّل قائمة عاداتك براحتك'
                  : 'Check habits for this day or customize your habits list freely'}
              </p>
            </div>
            {activeDay && (
              <Badge variant={activeDay.percentage === 100 ? 'emerald' : 'accent'}>
                <span className="font-en tabular-nums">{activeDay.percentage}%</span>
              </Badge>
            )}
          </div>

          {/* Add Custom Habit */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (newHabitName.trim()) createHabitMutation.mutate();
            }}
            className="flex gap-2"
          >
            <input
              value={newHabitName}
              onChange={(e) => setNewHabitName(e.target.value)}
              placeholder={
                locale === 'ar'
                  ? 'أضف عادة جديدة (ذاكرت، قريت كتاب، شربت مياه، مشي...)'
                  : 'Add custom habit (Read 10 pages, Study, Walk, Drink water...)'
              }
              className="min-w-0 flex-1 rounded-lg border border-borderSubtle bg-canvas px-3 py-2 text-sm outline-none focus:border-accent"
            />
            <Button
              type="submit"
              disabled={!newHabitName.trim() || createHabitMutation.isPending}
              className="shrink-0"
            >
              <Plus className="h-4 w-4" />
              {locale === 'ar' ? 'إضافة' : 'Add'}
            </Button>
          </form>

          {/* Habits List for Active Day */}
          <div className="space-y-2">
            {habits.length === 0 ? (
              <div className="rounded-lg border border-dashed border-borderSubtle p-6 text-center text-xs text-muted">
                {locale === 'ar'
                  ? 'مفيش عادات مضافة لسه — اكتب أول عادة فوق واضغط إضافة!'
                  : 'No habits yet — add your first custom habit above!'}
              </div>
            ) : (
              habits.map((habit) => {
                const isDone =
                  activeDay?.completedHabitIds.includes(habit.id) ?? false;
                const isEditing = editingHabitId === habit.id;

                return (
                  <div
                    key={habit.id}
                    className={`flex items-center justify-between gap-2 rounded-md border border-borderSubtle px-3 py-2.5 text-sm transition-colors ${
                      isDone ? 'bg-elevated' : 'bg-canvas'
                    }`}
                  >
                    {isEditing ? (
                      <div className="flex flex-1 items-center gap-2">
                        <input
                          value={editingHabitText}
                          onChange={(e) => setEditingHabitText(e.target.value)}
                          className="flex-1 rounded-lg border border-accent bg-surface px-2.5 py-1 text-sm outline-none"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            editingHabitText.trim() &&
                            renameHabitMutation.mutate({
                              id: habit.id,
                              name: editingHabitText.trim(),
                            })
                          }
                          className="rounded-lg bg-emeraldTech/20 p-1.5 text-emeraldTech"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingHabitId(null)}
                          className="rounded-lg bg-elevated p-1.5 text-muted"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            activeDay &&
                            toggleHabitDayMutation.mutate({
                              id: habit.id,
                              dayKey: activeDay.dayKey,
                            })
                          }
                          className="flex flex-1 items-center gap-2.5 text-start"
                        >
                          <CheckCircle2
                            className={`h-4 w-4 shrink-0 ${
                              isDone ? 'text-emeraldTech' : 'text-muted'
                            }`}
                          />
                          <span className={isDone ? 'font-medium text-ink' : 'text-ink'}>
                            {locale === 'ar' && habit.nameAr ? habit.nameAr : habit.name}
                          </span>
                        </button>
                        <div className="flex items-center gap-1.5">
                          <Badge variant={isDone ? 'emerald' : 'neutral'}>
                            <Flame className="h-3 w-3" />
                            {habit.streakDays}d
                          </Badge>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingHabitId(habit.id);
                              setEditingHabitText(
                                locale === 'ar' && habit.nameAr ? habit.nameAr : habit.name,
                              );
                            }}
                            aria-label="Edit habit"
                            className="rounded p-1 text-muted hover:text-ink"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteHabitMutation.mutate(habit.id)}
                            aria-label="Delete habit"
                            className="rounded p-1 text-muted hover:text-red-500"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </Card>

        {/* Daily Journal & Mood Card */}
        <Card className="space-y-4 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-semibold">
              <BookOpen className="h-4 w-4 text-accent" />
              {locale === 'ar' ? 'يومياتي ومود اليوم' : 'Daily Journal & Mood'}
            </h2>
            <span className="font-en text-xs font-semibold text-muted">
              {activeDay?.dayKey ?? selectedDay}
            </span>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-medium text-muted">
              {locale === 'ar' ? 'المود بتاعك النهارده كان عامل إزاي؟' : 'How was your mood?'}
            </div>
            <div className="flex flex-wrap gap-2">
              {MOOD_OPTIONS.map((m) => {
                const selected = journalMood === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setJournalMood(selected ? null : m.id)}
                    className={`inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors ${
                      selected
                        ? 'border-accent bg-accent/10 text-accent'
                        : 'border-borderSubtle bg-canvas text-muted hover:bg-elevated hover:text-ink'
                    }`}
                  >
                    <span className={`h-2 w-2 rounded-full ${m.dotClass}`} />
                    <span>{locale === 'ar' ? m.ar : m.en}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-medium text-muted" htmlFor="journal-note">
              {locale === 'ar' ? 'ملخص اليوم / ملاحظاتك (Journal)' : 'Daily Summary / Reflection'}
            </label>
            <textarea
              id="journal-note"
              rows={6}
              value={journalNote}
              onChange={(e) => setJournalNote(e.target.value)}
              placeholder={
                locale === 'ar'
                  ? 'اكتب ملخص يومك: إيه اللي أنجزته، أكلت ومشيت إزاي، أو أي فكرة حابب تفتكرها...'
                  : 'Write your daily reflection, wins, lessons, or anything on your mind...'
              }
              className="w-full rounded-lg border border-borderSubtle bg-canvas p-3 text-sm leading-relaxed outline-none focus:border-accent"
            />
          </div>

          <Button
            onClick={() => saveJournalMutation.mutate()}
            disabled={saveJournalMutation.isPending}
            className="w-full"
          >
            <Save className="h-4 w-4" />
            {saveJournalMutation.isPending
              ? locale === 'ar'
                ? 'جاري الحفظ...'
                : 'Saving...'
              : locale === 'ar'
                ? 'حفظ اليوميات والمود'
                : 'Save Journal & Mood'}
          </Button>
        </Card>
      </div>
    </div>
  );
}

