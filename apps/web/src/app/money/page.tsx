'use client';

import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowDownCircle,
  ArrowUpCircle,
  Plus,
  Trash2,
  Wallet,
} from 'lucide-react';
import { toast } from 'sonner';
import { mydayApi } from '@/lib/api';
import { useLocale, useSelectedDate } from '@/components/providers';
import {
  Badge,
  Button,
  Card,
  ProgressBar,
  SegmentedControl,
} from '@/components/ui';

const CATEGORIES = [
  { id: 'Food', ar: 'أكل ومشروبات', en: 'Food & Coffee' },
  { id: 'Health', ar: 'جيم وصحة', en: 'Gym & Health' },
  { id: 'Transport', ar: 'مواصلات', en: 'Transport' },
  { id: 'Shopping', ar: 'مشتريات', en: 'Shopping' },
  { id: 'Bills', ar: 'فواتير واشتراكات', en: 'Bills' },
  { id: 'Outing', ar: 'خروجات', en: 'Outing' },
  { id: 'General', ar: 'أخرى', en: 'Other' },
];

export default function MoneyPage() {
  const { locale } = useLocale();
  const { selectedDate } = useSelectedDate();
  const queryClient = useQueryClient();

  const [range, setRange] = useState<'day' | 'week' | 'month'>('month');
  const [txType, setTxType] = useState<'EXPENSE' | 'INCOME'>('EXPENSE');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('Food');
  const [note, setNote] = useState('');
  const [txDate, setTxDate] = useState(selectedDate);
  const [budgetInput, setBudgetInput] = useState('');

  const { data: summary } = useQuery({
    queryKey: ['money', range, selectedDate],
    queryFn: () => mydayApi.money.summary(range, selectedDate),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      mydayApi.money.create({
        type: txType,
        amount: Number(amount),
        category,
        note: note.trim() || undefined,
        dayKey: txDate,
      }),
    onSuccess: () => {
      toast.success(locale === 'ar' ? 'تم تسجيل العملية المالية' : 'Transaction logged');
      setAmount('');
      setNote('');
      queryClient.invalidateQueries({ queryKey: ['money'] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : 'Failed to log transaction'),
  });

  const updateBudgetMutation = useMutation({
    mutationFn: () => mydayApi.money.updateBudget(Number(budgetInput) || 0),
    onSuccess: () => {
      toast.success(locale === 'ar' ? 'تم تحديث الميزانية الشهرية' : 'Monthly budget updated');
      setBudgetInput('');
      queryClient.invalidateQueries({ queryKey: ['money'] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => mydayApi.money.delete(id),
    onSuccess: () => {
      toast.success(locale === 'ar' ? 'تم حذف العملية' : 'Deleted');
      queryClient.invalidateQueries({ queryKey: ['money'] });
    },
  });

  const groupedByDay = useMemo(() => {
    const txs = summary?.transactions ?? [];
    const groups = new Map<string, typeof txs>();
    for (const tx of txs) {
      const list = groups.get(tx.dayKey) ?? [];
      list.push(tx);
      groups.set(tx.dayKey, list);
    }
    return Array.from(groups.entries());
  }, [summary?.transactions]);

  const currency = locale === 'ar' ? 'ج.م' : 'EGP';
  const maxCat = Math.max(1, ...(summary?.byCategory.map((c) => c.total) ?? [1]));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Wallet className="h-5 w-5 text-accent" />
          <div>
            <h1 className="text-xl font-bold sm:text-2xl">
              {locale === 'ar' ? 'إدارة المصاريف' : 'Money & Daily Expenses'}
            </h1>
            <p className="text-xs text-muted sm:text-sm">
              {locale === 'ar'
                ? 'سجّل مصاريفك ودخلك يوم بيوم، واعرف بتصرف فلوسك في إيه بوضوح'
                : 'Track daily spending, income, categories, and monthly budget'}
            </p>
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <Card className="space-y-1">
          <div className="text-xs text-muted">{locale === 'ar' ? 'مصروف اليوم' : 'Today'}</div>
          <div className="font-en text-lg font-bold text-ink tabular-nums sm:text-2xl">
            {(summary?.todayExpense ?? 0).toLocaleString()} {currency}
          </div>
        </Card>
        <Card className="space-y-1">
          <div className="text-xs text-muted">{locale === 'ar' ? 'آخر 7 أيام' : 'Last 7 Days'}</div>
          <div className="font-en text-lg font-bold text-ink tabular-nums sm:text-2xl">
            {(summary?.weekExpense ?? 0).toLocaleString()} {currency}
          </div>
        </Card>
        <Card className="col-span-2 space-y-1 sm:col-span-1">
          <div className="text-xs text-muted">{locale === 'ar' ? 'مصروف الشهر' : 'This Month'}</div>
          <div className="font-en text-xl font-bold text-amberTech tabular-nums sm:text-2xl">
            {(summary?.monthExpense ?? 0).toLocaleString()} {currency}
          </div>
          {(summary?.monthIncome ?? 0) > 0 && (
            <div className="font-en text-xs text-emeraldTech">
              +{summary?.monthIncome.toLocaleString()} {currency}{' '}
              {locale === 'ar' ? 'دخل' : 'income'}
            </div>
          )}
        </Card>
        <Card className="col-span-2 space-y-2 sm:col-span-1">
          <div className="flex items-center justify-between text-xs">
            <span className="text-muted">
              {locale === 'ar' ? 'الميزانية الشهرية' : 'Monthly Budget'}
            </span>
            <Badge variant={(summary?.budgetUsedPercent ?? 0) >= 90 ? 'amber' : 'emerald'}>
              <span className="font-en tabular-nums">{summary?.budgetUsedPercent ?? 0}%</span>
            </Badge>
          </div>
          <ProgressBar
            value={summary?.monthExpense ?? 0}
            max={summary?.monthlyBudget || 1}
            colorClass={
              (summary?.budgetUsedPercent ?? 0) >= 90 ? 'bg-amberTech' : 'bg-emeraldTech'
            }
          />
          <div className="flex gap-1.5 pt-1">
            <input
              type="number"
              min={0}
              value={budgetInput}
              onChange={(e) => setBudgetInput(e.target.value)}
              placeholder={
                summary?.monthlyBudget
                  ? String(summary.monthlyBudget)
                  : locale === 'ar'
                    ? 'حدد ميزانية'
                    : 'Set budget'
              }
              className="w-full rounded-lg border border-borderSubtle bg-canvas px-2 py-1 font-en text-xs outline-none focus:border-accent"
            />
            <Button
              variant="secondary"
              disabled={!budgetInput}
              onClick={() => updateBudgetMutation.mutate()}
              className="px-2.5 py-1 text-xs"
            >
              {locale === 'ar' ? 'حفظ' : 'Set'}
            </Button>
          </div>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Log New Transaction */}
        <Card className="space-y-4 lg:col-span-5">
          <h2 className="text-base font-semibold">
            {locale === 'ar' ? 'إضافة عملية جديدة' : 'Add Transaction'}
          </h2>

          <SegmentedControl
            layoutId="money-type"
            value={txType}
            onChange={setTxType}
            options={[
              {
                value: 'EXPENSE',
                label: locale === 'ar' ? 'مصروف' : 'Expense',
                icon: <ArrowUpCircle className="h-3.5 w-3.5 text-amberTech" />,
              },
              {
                value: 'INCOME',
                label: locale === 'ar' ? 'دخل / ميزانية' : 'Income',
                icon: <ArrowDownCircle className="h-3.5 w-3.5 text-emeraldTech" />,
              },
            ]}
          />

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (Number(amount) > 0) createMutation.mutate();
            }}
            className="space-y-3"
          >
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs text-muted">
                  {locale === 'ar' ? `المبلغ (${currency})` : `Amount (${currency})`}
                </label>
                <input
                  type="number"
                  step="0.5"
                  min={0.5}
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="150"
                  className="w-full rounded-lg border border-borderSubtle bg-canvas px-3 py-2 font-en text-sm outline-none focus:border-accent"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-muted">
                  {locale === 'ar' ? 'التاريخ' : 'Date'}
                </label>
                <input
                  type="date"
                  value={txDate}
                  onChange={(e) => setTxDate(e.target.value)}
                  className="w-full rounded-lg border border-borderSubtle bg-canvas px-3 py-2 font-en text-sm outline-none focus:border-accent"
                />
              </div>
            </div>

            <div>
              <div className="mb-1.5 text-xs text-muted">
                {locale === 'ar' ? 'التصنيف' : 'Category'}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {CATEGORIES.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setCategory(c.id)}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                      category === c.id
                        ? 'border-accent bg-accent/15 text-accent'
                        : 'border-borderSubtle bg-canvas text-muted hover:text-ink'
                    }`}
                  >
                    {locale === 'ar' ? c.ar : c.en}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs text-muted">
                {locale === 'ar' ? 'تفاصيل (اختياري)' : 'Note (optional)'}
              </label>
              <input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={
                  locale === 'ar' ? 'مثلاً: صدور فراخ، مواصلات، قهوة...' : 'e.g. Chicken breast, Uber...'
                }
                className="w-full rounded-lg border border-borderSubtle bg-canvas px-3 py-2 text-sm outline-none focus:border-accent"
              />
            </div>

            <Button
              type="submit"
              disabled={!amount || Number(amount) <= 0 || createMutation.isPending}
              className="w-full"
            >
              <Plus className="h-4 w-4" />
              {locale === 'ar' ? 'تسجيل العملية' : 'Save Transaction'}
            </Button>
          </form>

          {/* Category Breakdown */}
          {(summary?.byCategory.length ?? 0) > 0 && (
            <div className="space-y-2 border-t border-borderSubtle pt-3">
              <div className="text-xs font-semibold text-muted">
                {locale === 'ar' ? 'توزيع المصاريف' : 'Spending Breakdown'}
              </div>
              {summary?.byCategory.map((c) => {
                const catInfo = CATEGORIES.find((x) => x.id === c.category);
                return (
                  <div key={c.category} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span>{catInfo ? (locale === 'ar' ? catInfo.ar : catInfo.en) : c.category}</span>
                      <span className="font-en font-semibold tabular-nums">
                        {c.total.toLocaleString()} {currency}
                      </span>
                    </div>
                    <ProgressBar value={c.total} max={maxCat} colorClass="bg-cyanTech" />
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        {/* Daily History List */}
        <Card className="space-y-4 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold">
              {locale === 'ar' ? 'سجل الأيام والمصاريف' : 'Daily Ledger'}
            </h2>
            <div className="w-60">
              <SegmentedControl
                layoutId="money-range"
                value={range}
                onChange={setRange}
                options={[
                  { value: 'day', label: locale === 'ar' ? 'اليوم' : 'Day' },
                  { value: 'week', label: locale === 'ar' ? 'أسبوع' : 'Week' },
                  { value: 'month', label: locale === 'ar' ? 'الشهر' : 'Month' },
                ]}
              />
            </div>
          </div>

          {groupedByDay.length === 0 ? (
            <div className="rounded-lg border border-dashed border-borderSubtle p-8 text-center text-xs text-muted">
              {locale === 'ar'
                ? 'مفيش عمليات مسجلة في الفترة دي — سجل أول عملية من اليمين!'
                : 'No transactions in this period yet.'}
            </div>
          ) : (
            <div className="space-y-4">
              {groupedByDay.map(([day, items]) => {
                const daySpent = items
                  .filter((i) => i.type === 'EXPENSE')
                  .reduce((acc, i) => acc + i.amount, 0);

                return (
                  <div key={day} className="space-y-2 rounded-lg border border-borderSubtle/80 bg-canvas/50 p-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-en font-bold text-ink">{day}</span>
                      <Badge variant="neutral">
                        <span className="font-en tabular-nums">
                          -{daySpent.toLocaleString()} {currency}
                        </span>
                      </Badge>
                    </div>
                    <div className="space-y-1.5">
                      {items.map((item) => {
                        const catInfo = CATEGORIES.find((x) => x.id === item.category);
                        return (
                          <div
                            key={item.id}
                            className="flex items-center justify-between rounded-lg bg-surface px-3 py-2 text-sm"
                          >
                            <div className="min-w-0">
                              <div className="font-medium text-ink">
                                {item.note ||
                                  (catInfo
                                    ? locale === 'ar'
                                      ? catInfo.ar
                                      : catInfo.en
                                    : item.category)}
                              </div>
                              <div className="text-[11px] text-muted">
                                {catInfo ? (locale === 'ar' ? catInfo.ar : catInfo.en) : item.category}
                              </div>
                            </div>
                            <div className="flex items-center gap-3">
                              <span
                                className={`font-en font-bold tabular-nums ${
                                  item.type === 'INCOME' ? 'text-emeraldTech' : 'text-ink'
                                }`}
                              >
                                {item.type === 'INCOME' ? '+' : '-'}
                                {item.amount.toLocaleString()} {currency}
                              </span>
                              <button
                                type="button"
                                onClick={() => deleteMutation.mutate(item.id)}
                                aria-label="Delete transaction"
                                className="text-muted hover:text-red-500"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

