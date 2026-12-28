'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CalendarDays,
  CheckCircle2,
  ListChecks,
  MapPin,
  Plus,
  ShoppingBag,
  Target,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { mydayApi } from '@/lib/api';
import { useLocale } from '@/components/providers';
import {
  Badge,
  Button,
  Card,
  CompletionRing,
  ProgressBar,
  SegmentedControl,
} from '@/components/ui';

const PRESET_LISTS = [
  { id: 'PLACES', ar: 'أماكن أروحها', en: 'Places to Visit', icon: MapPin },
  { id: 'BUY', ar: 'حاجات أشتريها', en: 'To Buy', icon: ShoppingBag },
  { id: 'DO', ar: 'حاجات أعملها', en: 'To Do / Bucket', icon: ListChecks },
];

const GOAL_CATEGORIES = [
  { id: 'Fitness', ar: 'لياقة وصحة', en: 'Fitness' },
  { id: 'Study', ar: 'مذاكرة وتعلّم', en: 'Study' },
  { id: 'Career', ar: 'شغل ومشاريع', en: 'Career' },
  { id: 'Finance', ar: 'مالية', en: 'Finance' },
  { id: 'Personal', ar: 'شخصي', en: 'Personal' },
];

function calcGoalPercent(g: {
  startValue: number;
  currentValue: number;
  targetValue: number;
  percentage?: number;
  milestones: Array<{ isCompleted: boolean }>;
}): number {
  if (typeof g.percentage === 'number') return g.percentage;
  const span = g.targetValue - g.startValue;
  if (Math.abs(span) > 0.0001) {
    return Math.min(100, Math.max(0, Math.round(((g.currentValue - g.startValue) / span) * 100)));
  }
  if (g.milestones.length > 0) {
    const done = g.milestones.filter((m) => m.isCompleted).length;
    return Math.round((done / g.milestones.length) * 100);
  }
  return 0;
}

export default function PlannerPage() {
  const { locale } = useLocale();
  const queryClient = useQueryClient();

  // Tasks
  const [taskTitle, setTaskTitle] = useState('');
  const [taskPriority, setTaskPriority] = useState(2);

  // Goals
  const [goalTitle, setGoalTitle] = useState('');
  const [goalCategory, setGoalCategory] = useState('Personal');
  const [goalStart, setGoalStart] = useState('0');
  const [goalTarget, setGoalTarget] = useState('100');
  const [goalUnit, setGoalUnit] = useState('%');
  const [goalProgressDraft, setGoalProgressDraft] = useState<Record<string, string>>({});

  // Bucket Checklists
  const [activeList, setActiveList] = useState<string>('PLACES');
  const [customListInput, setCustomListInput] = useState('');
  const [itemTitle, setItemTitle] = useState('');
  const [itemNote, setItemNote] = useState('');
  const [itemCost, setItemCost] = useState('');
  const [listFilter, setListFilter] = useState<'ALL' | 'OPEN' | 'DONE'>('ALL');

  const { data: tasks = [] } = useQuery({
    queryKey: ['planner', 'tasks'],
    queryFn: mydayApi.planner.tasks,
  });

  const { data: goals = [] } = useQuery({
    queryKey: ['planner', 'goals'],
    queryFn: mydayApi.planner.goals,
  });

  const { data: allBucketItems = [] } = useQuery({
    queryKey: ['planner', 'lists'],
    queryFn: () => mydayApi.planner.listBucketItems(),
  });

  const createTaskMutation = useMutation({
    mutationFn: () => mydayApi.planner.createTask({ title: taskTitle, priority: taskPriority }),
    onSuccess: () => {
      setTaskTitle('');
      queryClient.invalidateQueries({ queryKey: ['planner', 'tasks'] });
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

  const deleteTaskMutation = useMutation({
    mutationFn: (id: string) => mydayApi.planner.deleteTask(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['planner', 'tasks'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const createGoalMutation = useMutation({
    mutationFn: () => {
      const start = Number(goalStart) || 0;
      const target = Number(goalTarget) || 100;
      return mydayApi.planner.createGoal({
        title: goalTitle.trim(),
        category: goalCategory,
        startValue: start,
        currentValue: start,
        targetValue: target,
        unit: goalUnit.trim() || '%',
      });
    },
    onSuccess: () => {
      toast.success(locale === 'ar' ? 'تمت إضافة الهدف بنجاح' : 'Goal added');
      setGoalTitle('');
      queryClient.invalidateQueries({ queryKey: ['planner', 'goals'] });
    },
  });

  const updateGoalProgressMutation = useMutation({
    mutationFn: ({ id, currentValue }: { id: string; currentValue: number }) =>
      mydayApi.planner.updateGoal(id, { currentValue }),
    onSuccess: () => {
      toast.success(locale === 'ar' ? 'تم تحديث نسبة إنجاز الهدف' : 'Goal progress updated');
      queryClient.invalidateQueries({ queryKey: ['planner', 'goals'] });
    },
  });

  const deleteGoalMutation = useMutation({
    mutationFn: (id: string) => mydayApi.planner.deleteGoal(id),
    onSuccess: () => {
      toast.success(locale === 'ar' ? 'تم حذف الهدف' : 'Goal deleted');
      queryClient.invalidateQueries({ queryKey: ['planner', 'goals'] });
    },
  });

  const toggleMilestoneMutation = useMutation({
    mutationFn: (id: string) => mydayApi.planner.toggleMilestone(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['planner', 'goals'] }),
  });

  const createBucketMutation = useMutation({
    mutationFn: () =>
      mydayApi.planner.createBucketItem({
        listType: activeList,
        title: itemTitle.trim(),
        note: itemNote.trim() || undefined,
        priceOrCost: itemCost ? Number(itemCost) : undefined,
      }),
    onSuccess: () => {
      toast.success(locale === 'ar' ? 'تمت الإضافة للقائمة' : 'Added to list');
      setItemTitle('');
      setItemNote('');
      setItemCost('');
      queryClient.invalidateQueries({ queryKey: ['planner', 'lists'] });
    },
  });

  const toggleBucketMutation = useMutation({
    mutationFn: ({ id, isDone }: { id: string; isDone: boolean }) =>
      mydayApi.planner.updateBucketItem(id, { isDone }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['planner', 'lists'] }),
  });

  const deleteBucketMutation = useMutation({
    mutationFn: (id: string) => mydayApi.planner.deleteBucketItem(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['planner', 'lists'] }),
  });

  const customLists = useMemo(() => {
    const presetIds = new Set(PRESET_LISTS.map((p) => p.id));
    const extras = new Set<string>();
    for (const item of allBucketItems) {
      if (!presetIds.has(item.listType)) extras.add(item.listType);
    }
    if (customListInput.trim() && !presetIds.has(customListInput.trim())) {
      // only added after submit or selection
    }
    return Array.from(extras);
  }, [allBucketItems, customListInput]);

  const activeItems = useMemo(() => {
    return allBucketItems.filter((i) => i.listType === activeList);
  }, [allBucketItems, activeList]);

  const filteredItems = useMemo(() => {
    if (listFilter === 'OPEN') return activeItems.filter((i) => !i.isDone);
    if (listFilter === 'DONE') return activeItems.filter((i) => i.isDone);
    return activeItems;
  }, [activeItems, listFilter]);

  const listDoneCount = activeItems.filter((i) => i.isDone).length;
  const listPct =
    activeItems.length > 0 ? Math.round((listDoneCount / activeItems.length) * 100) : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold sm:text-2xl">
            {locale === 'ar'
              ? 'الأهداف، القوائم، والمهام'
              : 'Goals, Checklists & Daily Tasks'}
          </h1>
          <p className="text-xs text-muted sm:text-sm">
            {locale === 'ar'
              ? 'تابع نسبة تحقيق أهدافك، قوائم الأماكن والمشتريات، ومهامك اليومية'
              : 'Track goal completion percentages, places/buy/do checklists, and daily tasks'}
          </p>
        </div>
        <Link
          href="/habits"
          className="inline-flex items-center gap-2 rounded-md border border-borderSubtle bg-elevated px-3.5 py-2 text-xs font-semibold text-accent transition-colors hover:bg-surface"
        >
          <CalendarDays className="h-4 w-4" />
          {locale === 'ar' ? 'افتح العادات الأسبوعية واليوميات' : 'Open Weekly Habits & Journal'}
        </Link>
      </div>

      {/* Goals & Automatic Percentage Section */}
      <Card className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-base font-semibold">
            <Target className="h-4 w-4 text-accent" />
            {locale === 'ar' ? 'أهدافي ونسب الإنجاز' : 'My Goals & Progress %'}
          </h2>
          <Badge variant="accent">
            <span className="font-en tabular-nums">
              {goals.length} {locale === 'ar' ? 'أهداف' : 'goals'}
            </span>
          </Badge>
        </div>

        {/* Add New Goal */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (goalTitle.trim()) createGoalMutation.mutate();
          }}
          className="grid gap-2 rounded-lg border border-borderSubtle bg-canvas/50 p-3 sm:grid-cols-12"
        >
          <input
            value={goalTitle}
            onChange={(e) => setGoalTitle(e.target.value)}
            placeholder={
              locale === 'ar'
                ? 'أضف هدف جديد (مثلاً: قراءة 12 كتاب، تجميع مبلغ، الوصول لـ 120 كجم)'
                : 'New goal (e.g. Read 12 books, Save 20k, Reach 120 kg)'
            }
            className="min-w-0 w-full rounded-lg border border-borderSubtle bg-surface px-3 py-2 text-sm outline-none focus:border-accent sm:col-span-5"
          />
          <select
            value={goalCategory}
            onChange={(e) => setGoalCategory(e.target.value)}
            className="min-w-0 w-full rounded-lg border border-borderSubtle bg-surface px-2.5 py-2 text-xs sm:col-span-2"
          >
            {GOAL_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {locale === 'ar' ? c.ar : c.en}
              </option>
            ))}
          </select>
          <input
            type="number"
            step="any"
            value={goalStart}
            onChange={(e) => setGoalStart(e.target.value)}
            placeholder={locale === 'ar' ? 'البداية' : 'Start'}
            className="min-w-0 w-full rounded-lg border border-borderSubtle bg-surface px-2.5 py-2 font-en text-xs sm:col-span-1"
          />
          <input
            type="number"
            step="any"
            value={goalTarget}
            onChange={(e) => setGoalTarget(e.target.value)}
            placeholder={locale === 'ar' ? 'الهدف' : 'Target'}
            className="min-w-0 w-full rounded-lg border border-borderSubtle bg-surface px-2.5 py-2 font-en text-xs sm:col-span-1"
          />
          <input
            value={goalUnit}
            onChange={(e) => setGoalUnit(e.target.value)}
            placeholder={locale === 'ar' ? 'الوحدة' : 'Unit'}
            className="min-w-0 w-full rounded-lg border border-borderSubtle bg-surface px-2.5 py-2 text-xs sm:col-span-1"
          />
          <Button
            type="submit"
            disabled={!goalTitle.trim() || createGoalMutation.isPending}
            className="w-full text-xs sm:col-span-2"
          >
            <Plus className="h-4 w-4" />
            {locale === 'ar' ? 'إضافة هدف' : 'Add Goal'}
          </Button>
        </form>

        <div className="grid gap-4 md:grid-cols-2">
          {goals.map((goal) => {
            const pct = calcGoalPercent(goal);
            const draftVal = goalProgressDraft[goal.id] ?? String(goal.currentValue);
            const stepDelta = goal.targetValue >= goal.startValue ? 1 : -1;

            return (
              <div key={goal.id} className="space-y-3 rounded-lg border border-borderSubtle bg-canvas p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-ink">{goal.title}</span>
                      <Badge variant={pct >= 100 ? 'emerald' : 'neutral'}>{goal.category}</Badge>
                    </div>
                    <div className="font-en text-xs text-muted tabular-nums">
                      {goal.startValue} → <strong>{goal.currentValue}</strong> / {goal.targetValue}{' '}
                      {goal.unit}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <CompletionRing value={pct} size={58} strokeWidth={5} />
                    <button
                      type="button"
                      onClick={() => deleteGoalMutation.mutate(goal.id)}
                      aria-label="Delete goal"
                      className="rounded p-1 text-muted hover:text-red-500"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <ProgressBar
                  value={pct}
                  max={100}
                  colorClass={pct >= 100 ? 'bg-emeraldTech' : 'bg-accent'}
                />

                {/* Direct Progress Updater */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <Button
                    variant="secondary"
                    onClick={() =>
                      updateGoalProgressMutation.mutate({
                        id: goal.id,
                        currentValue: Number((goal.currentValue + stepDelta).toFixed(2)),
                      })
                    }
                    className="px-2.5 py-1 font-en text-xs"
                  >
                    {stepDelta > 0 ? '+1' : '-1'} {goal.unit}
                  </Button>
                  <input
                    type="number"
                    step="any"
                    value={draftVal}
                    onChange={(e) =>
                      setGoalProgressDraft((prev) => ({ ...prev, [goal.id]: e.target.value }))
                    }
                    className="w-24 rounded-lg border border-borderSubtle bg-surface px-2.5 py-1 font-en text-xs outline-none focus:border-accent"
                  />
                  <Button
                    variant="ghost"
                    disabled={updateGoalProgressMutation.isPending}
                    onClick={() =>
                      updateGoalProgressMutation.mutate({
                        id: goal.id,
                        currentValue: Number(draftVal),
                      })
                    }
                    className="px-2.5 py-1 text-xs"
                  >
                    {locale === 'ar' ? 'تحديث' : 'Update'}
                  </Button>
                </div>

                {goal.milestones.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    {goal.milestones.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => toggleMilestoneMutation.mutate(m.id)}
                        className="flex w-full items-center justify-between rounded-lg bg-elevated/60 px-2.5 py-1.5 text-xs"
                      >
                        <span className="flex items-center gap-2">
                          <CheckCircle2
                            className={`h-3.5 w-3.5 ${
                              m.isCompleted ? 'text-emeraldTech' : 'text-muted'
                            }`}
                          />
                          <span className={m.isCompleted ? 'line-through text-muted' : ''}>
                            {m.title}
                          </span>
                        </span>
                        <span className="font-en text-muted">{m.targetValue}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Bucket Checklists: Places, To Buy, To Do + Custom Lists */}
        <Card className="space-y-4 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-semibold">
              <ListChecks className="h-4 w-4 text-cyanTech" />
              {locale === 'ar'
                ? 'قوائمي (أماكن، مشتريات، وأشياء أعملها)'
                : 'My Checklists (Places, To Buy, Bucket)'}
            </h2>
            <Badge variant={listPct === 100 && activeItems.length > 0 ? 'emerald' : 'neutral'}>
              <span className="font-en tabular-nums">
                {listDoneCount}/{activeItems.length} ({listPct}%)
              </span>
            </Badge>
          </div>

          {/* Preset + Custom List Switcher */}
          <div className="flex flex-wrap items-center gap-2">
            {PRESET_LISTS.map((preset) => {
              const Icon = preset.icon;
              const selected = activeList === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setActiveList(preset.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                    selected
                      ? 'border-accent bg-accent/15 text-accent'
                      : 'border-borderSubtle bg-canvas text-muted hover:text-ink'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{locale === 'ar' ? preset.ar : preset.en}</span>
                </button>
              );
            })}
            {customLists.map((listName) => (
              <button
                key={listName}
                type="button"
                onClick={() => setActiveList(listName)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                  activeList === listName
                    ? 'border-accent bg-accent/15 text-accent'
                    : 'border-borderSubtle bg-canvas text-muted hover:text-ink'
                }`}
              >
                <span>{listName}</span>
              </button>
            ))}
            <div className="flex items-center gap-1">
              <input
                value={customListInput}
                onChange={(e) => setCustomListInput(e.target.value)}
                placeholder={locale === 'ar' ? '+ قائمة جديدة' : '+ Custom list'}
                className="w-28 rounded-lg border border-borderSubtle bg-canvas px-2.5 py-1 text-xs outline-none focus:border-accent"
              />
              {customListInput.trim() && (
                <Button
                  variant="secondary"
                  onClick={() => {
                    setActiveList(customListInput.trim());
                    setCustomListInput('');
                  }}
                  className="px-2 py-1 text-xs"
                >
                  {locale === 'ar' ? 'فتح' : 'Go'}
                </Button>
              )}
            </div>
          </div>

          {/* Add Checklist Item */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (itemTitle.trim()) createBucketMutation.mutate();
            }}
            className="grid gap-2 sm:grid-cols-12"
          >
            <input
              value={itemTitle}
              onChange={(e) => setItemTitle(e.target.value)}
              placeholder={
                activeList === 'PLACES'
                  ? locale === 'ar'
                    ? 'اسم المكان اللي عاوز تروحه...'
                    : 'Place you want to visit...'
                  : activeList === 'BUY'
                    ? locale === 'ar'
                      ? 'الحاجة اللي عاوز تشتريها...'
                      : 'Item you want to buy...'
                    : locale === 'ar'
                      ? 'أضف عنصر جديد للقائمة...'
                      : 'Add item to checklist...'
              }
              className="min-w-0 w-full rounded-lg border border-borderSubtle bg-canvas px-3 py-2 text-sm outline-none focus:border-accent sm:col-span-5"
            />
            <input
              value={itemNote}
              onChange={(e) => setItemNote(e.target.value)}
              placeholder={locale === 'ar' ? 'ملاحظة / عنوان' : 'Note / location'}
              className="min-w-0 w-full rounded-lg border border-borderSubtle bg-canvas px-3 py-2 text-xs outline-none focus:border-accent sm:col-span-3"
            />
            <input
              type="number"
              min={0}
              value={itemCost}
              onChange={(e) => setItemCost(e.target.value)}
              placeholder={locale === 'ar' ? 'التكلفة ج.م' : 'Cost'}
              className="min-w-0 w-full rounded-lg border border-borderSubtle bg-canvas px-2.5 py-2 font-en text-xs outline-none focus:border-accent sm:col-span-2"
            />
            <Button
              type="submit"
              disabled={!itemTitle.trim() || createBucketMutation.isPending}
              className="w-full text-xs sm:col-span-2"
            >
              <Plus className="h-4 w-4" />
              {locale === 'ar' ? 'إضافة' : 'Add'}
            </Button>
          </form>

          <div className="w-full max-w-[16rem]">
            <SegmentedControl
              layoutId="bucket-filter"
              value={listFilter}
              onChange={setListFilter}
              options={[
                { value: 'ALL', label: locale === 'ar' ? 'الكل' : 'All' },
                { value: 'OPEN', label: locale === 'ar' ? 'متبقي' : 'Open' },
                { value: 'DONE', label: locale === 'ar' ? 'تم' : 'Done' },
              ]}
            />
          </div>

          <div className="space-y-2">
            {filteredItems.length === 0 ? (
              <div className="rounded-lg border border-dashed border-borderSubtle p-6 text-center text-xs text-muted">
                {locale === 'ar'
                  ? 'القائمة دي فاضية حالياً — أضف أول عنصر فوق!'
                  : 'This checklist is empty — add your first item above!'}
              </div>
            ) : (
              filteredItems.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2 rounded-lg bg-elevated/60 px-3 py-2.5 text-sm"
                >
                  <button
                    type="button"
                    onClick={() =>
                      toggleBucketMutation.mutate({ id: item.id, isDone: !item.isDone })
                    }
                    className="flex flex-1 items-start gap-2.5 text-start"
                  >
                    <CheckCircle2
                      className={`mt-0.5 h-4 w-4 shrink-0 ${
                        item.isDone ? 'text-emeraldTech' : 'text-muted'
                      }`}
                    />
                    <div className="min-w-0">
                      <div className={item.isDone ? 'line-through text-muted' : 'font-medium'}>
                        {item.title}
                      </div>
                      {item.note && <div className="text-[11px] text-muted">{item.note}</div>}
                    </div>
                  </button>
                  <div className="flex items-center gap-2">
                    {item.priceOrCost !== null && item.priceOrCost > 0 && (
                      <Badge variant="neutral">
                        <span className="font-en tabular-nums">
                          {item.priceOrCost.toLocaleString()} {locale === 'ar' ? 'ج.م' : 'EGP'}
                        </span>
                      </Badge>
                    )}
                    <button
                      type="button"
                      onClick={() => deleteBucketMutation.mutate(item.id)}
                      aria-label="Delete item"
                      className="text-muted hover:text-red-500"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>

        {/* Daily To-Do List */}
        <Card className="space-y-4 lg:col-span-5">
          <h2 className="text-base font-semibold">
            {locale === 'ar' ? 'قائمة المهام (To-Do List)' : 'To-Do List'}
          </h2>
          <div className="flex gap-2">
            <input
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              placeholder={locale === 'ar' ? 'أضف مهمة جديدة...' : 'Add a task...'}
              className="min-w-0 flex-1 rounded-lg border border-borderSubtle bg-canvas px-3 py-2 text-sm outline-none focus:border-accent"
            />
            <select
              value={taskPriority}
              onChange={(e) => setTaskPriority(Number(e.target.value))}
              className="shrink-0 rounded-lg border border-borderSubtle bg-canvas px-2.5 py-2 text-xs"
            >
              <option value={1}>P1</option>
              <option value={2}>P2</option>
              <option value={3}>P3</option>
            </select>
            <Button
              disabled={!taskTitle.trim()}
              onClick={() => createTaskMutation.mutate()}
              className="shrink-0 px-3"
            >
              <Plus className="h-4 w-4" />
            </Button>
          </div>
          <div className="space-y-2">
            {tasks.map((task) => {
              const done = task.completedAt !== null;
              return (
                <div
                  key={task.id}
                  className="flex items-center justify-between rounded-lg bg-elevated/60 px-3 py-2.5 text-sm"
                >
                  <button
                    type="button"
                    onClick={() => toggleTaskMutation.mutate({ id: task.id, completed: !done })}
                    className="flex flex-1 items-center gap-2.5 text-start"
                  >
                    <CheckCircle2
                      className={`h-4 w-4 shrink-0 ${done ? 'text-emeraldTech' : 'text-muted'}`}
                    />
                    <span className={done ? 'line-through text-muted' : ''}>{task.title}</span>
                  </button>
                  <div className="flex items-center gap-2">
                    <Badge variant={task.priority === 1 ? 'amber' : 'neutral'}>P{task.priority}</Badge>
                    <button
                      type="button"
                      onClick={() => deleteTaskMutation.mutate(task.id)}
                      className="text-muted hover:text-red-500"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      </div>
    </div>
  );
}
