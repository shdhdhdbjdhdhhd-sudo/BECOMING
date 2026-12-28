import type {
  ActivityLogDto,
  AiChatResponseDto,
  BodyMetricsCalculation,
  BucketItemDto,
  DailyDashboardSummary,
  DailyJournalDto,
  FoodDto,
  GoalDto,
  HabitDto,
  MealDto,
  MealTemplateDto,
  MoneySummaryDto,
  MoneyTransactionDto,
  ProgressPhotoDto,
  TaskDto,
  WaterLogDto,
  WeightLogDto,
  WeeklyHabitsResponseDto,
  WorkoutPlanDto,
  WorkoutSessionDto,
} from '@myday/types';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4100/v1';
const OFFLINE_QUEUE_KEY = 'becoming_offline_queue';

// Access token lives strictly in memory (never localStorage) paired with HttpOnly refresh cookie
let inMemoryAccessToken: string | null = null;
let refreshInFlight: Promise<string | null> | null = null;

export function getStoredToken(): string | null {
  return inMemoryAccessToken;
}

export function setStoredToken(token: string | null) {
  inMemoryAccessToken = token;
}

export function normalizeSearchText(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/ـ/g, '')
    .replace(/\s+/g, ' ');
}

interface QueuedRequest {
  path: string;
  method: string;
  body: unknown;
}

export function enqueueOfflineAction(req: QueuedRequest) {
  if (typeof window === 'undefined') return;
  const raw = localStorage.getItem(OFFLINE_QUEUE_KEY);
  const items: QueuedRequest[] = raw ? JSON.parse(raw) : [];
  items.push(req);
  localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(items));
}

export function getOfflineQueueCount(): number {
  if (typeof window === 'undefined') return 0;
  const raw = localStorage.getItem(OFFLINE_QUEUE_KEY);
  if (!raw) return 0;
  try {
    return (JSON.parse(raw) as unknown[]).length;
  } catch {
    return 0;
  }
}

export async function flushOfflineQueue(): Promise<number> {
  if (typeof window === 'undefined' || !navigator.onLine) return 0;
  const raw = localStorage.getItem(OFFLINE_QUEUE_KEY);
  if (!raw) return 0;
  const items: QueuedRequest[] = JSON.parse(raw);
  if (items.length === 0) return 0;

  const remaining: QueuedRequest[] = [];
  let flushed = 0;
  for (const item of items) {
    try {
      await apiFetch(item.path, {
        method: item.method,
        body: JSON.stringify(item.body),
      });
      flushed++;
    } catch {
      remaining.push(item);
    }
  }
  localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(remaining));
  return flushed;
}

export async function trySilentRefresh(): Promise<{
  accessToken: string;
  user: { id: string; email: string; name: string };
} | null> {
  try {
    const res = await fetch(`${API_BASE}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
    });
    if (!res.ok) {
      inMemoryAccessToken = null;
      return null;
    }
    const data = (await res.json()) as {
      accessToken: string;
      user: { id: string; email: string; name: string };
    };
    inMemoryAccessToken = data.accessToken;
    return data;
  } catch {
    return null;
  }
}

async function getRefreshedTokenSingleFlight(): Promise<string | null> {
  if (!refreshInFlight) {
    refreshInFlight = trySilentRefresh()
      .then((res) => res?.accessToken ?? null)
      .finally(() => {
        refreshInFlight = null;
      });
  }
  return refreshInFlight;
}

export async function apiFetch<T>(
  path: string,
  init?: RequestInit,
  allowRetry = true,
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(init?.headers as Record<string, string>),
  };
  if (inMemoryAccessToken) {
    headers.Authorization = `Bearer ${inMemoryAccessToken}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    credentials: 'include',
    headers,
  });

  if (
    res.status === 401 &&
    allowRetry &&
    !path.startsWith('/auth/login') &&
    !path.startsWith('/auth/register') &&
    !path.startsWith('/auth/refresh')
  ) {
    const freshToken = await getRefreshedTokenSingleFlight();
    if (freshToken) {
      return apiFetch<T>(path, init, false);
    }
    inMemoryAccessToken = null;
    throw new Error('Unauthorized');
  }

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody.message || errBody.error || `API Error ${res.status}`);
  }

  return res.json() as Promise<T>;
}

export async function resilientPost<T>(path: string, body: unknown): Promise<T | { queued: true }> {
  if (typeof window !== 'undefined' && !navigator.onLine) {
    enqueueOfflineAction({ path, method: 'POST', body });
    return { queued: true };
  }
  return apiFetch<T>(path, { method: 'POST', body: JSON.stringify(body) });
}

export const mydayApi = {
  auth: {
    config: () => apiFetch<{ demoEnabled: boolean; environment: string }>('/auth/config'),
    demoLogin: () =>
      apiFetch<{ accessToken: string; user: { id: string; email: string; name: string } }>(
        '/auth/demo',
        { method: 'POST' },
      ),
    login: (email: string, password: string) =>
      apiFetch<{ accessToken: string; user: { id: string; email: string; name: string } }>(
        '/auth/login',
        { method: 'POST', body: JSON.stringify({ email, password }) },
      ),
    register: (payload: {
      email: string;
      password: string;
      name: string;
      heightCm?: number;
      ageYears?: number;
      sex?: 'MALE' | 'FEMALE';
      currentWeightKg?: number;
      targetWeightKg?: number;
    }) =>
      apiFetch<{ accessToken: string; user: { id: string; email: string; name: string } }>(
        '/auth/register',
        { method: 'POST', body: JSON.stringify(payload) },
      ),
    logout: () => apiFetch<{ loggedOut: boolean }>('/auth/logout', { method: 'POST' }),
    changePassword: async (currentPassword: string, newPassword: string) => {
      const res = await apiFetch<{ updated: boolean; accessToken: string }>(
        '/auth/change-password',
        {
          method: 'POST',
          body: JSON.stringify({ currentPassword, newPassword }),
        },
      );
      if (res.accessToken) setStoredToken(res.accessToken);
      return res;
    },
    forgotPassword: (email: string) =>
      apiFetch<{ ok: boolean; delivery: string; devResetToken?: string }>(
        '/auth/forgot-password',
        { method: 'POST', body: JSON.stringify({ email }) },
      ),
    resetPassword: (token: string, newPassword: string) =>
      apiFetch<{
        reset: boolean;
        accessToken: string;
        user: { id: string; email: string; name: string };
      }>('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ token, newPassword }),
      }),
    logoutAll: () => apiFetch<{ revoked: boolean }>('/auth/logout-all', { method: 'POST' }),
    deleteAccount: (password: string) =>
      apiFetch<{ deleted: boolean }>('/auth/account', {
        method: 'DELETE',
        body: JSON.stringify({ password }),
      }),
    me: () => apiFetch<{ id: string; email: string; name: string }>('/auth/me'),
  },
  dashboard: {
    today: (date?: string) =>
      apiFetch<DailyDashboardSummary>(
        `/dashboard/today${date ? `?date=${encodeURIComponent(date)}` : ''}`,
      ),
  },
  profile: {
    get: () =>
      apiFetch<{
        user: { id: string; email: string; name: string };
        profile: Record<string, unknown>;
        metrics: BodyMetricsCalculation;
      }>('/profile'),
    update: (payload: Record<string, unknown>) =>
      apiFetch<{ profile: Record<string, unknown>; metrics: BodyMetricsCalculation }>('/profile', {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }),
    exportData: () => apiFetch<Record<string, unknown>>('/profile/export'),
    clearLogs: () => apiFetch<{ cleared: boolean }>('/profile/logs', { method: 'DELETE' }),
  },
  nutrition: {
    searchFoods: (q = '') => apiFetch<FoodDto[]>(`/foods/search?q=${encodeURIComponent(q)}`),
    createFood: (payload: Record<string, unknown>) =>
      apiFetch<FoodDto>('/foods', { method: 'POST', body: JSON.stringify(payload) }),
    daily: (date?: string) =>
      apiFetch<{
        date: string;
        totals: { calories: number; protein: number; carbs: number; fat: number };
        meals: MealDto[];
      }>(`/nutrition/daily${date ? `?date=${encodeURIComponent(date)}` : ''}`),
    logMeal: (payload: Record<string, unknown>) => resilientPost('/meals', payload),
    deleteMeal: (id: string) => apiFetch(`/meals/${id}`, { method: 'DELETE' }),
    listTemplates: () => apiFetch<MealTemplateDto[]>('/meal-templates'),
    createTemplate: (payload: Record<string, unknown>) =>
      apiFetch('/meal-templates', { method: 'POST', body: JSON.stringify(payload) }),
    logTemplate: (id: string, date?: string) =>
      apiFetch(`/meal-templates/${id}/log${date ? `?date=${encodeURIComponent(date)}` : ''}`, {
        method: 'POST',
      }),
    deleteTemplate: (id: string) => apiFetch(`/meal-templates/${id}`, { method: 'DELETE' }),
  },
  hydration: {
    daily: (date?: string) =>
      apiFetch<{ date: string; totalMl: number; targetMl: number; logs: WaterLogDto[] }>(
        `/water-logs${date ? `?date=${encodeURIComponent(date)}` : ''}`,
      ),
    log: (amountMl: number, date?: string) =>
      resilientPost<WaterLogDto>('/water-logs', {
        amountMl,
        ...(date ? { consumedAt: `${date}T12:00:00.000Z` } : {}),
      }),
    delete: (id: string) => apiFetch(`/water-logs/${id}`, { method: 'DELETE' }),
  },
  health: {
    weights: () =>
      apiFetch<{ rolling7DayAvgKg: number; logs: WeightLogDto[] }>('/weight-logs?limit=30'),
    logWeight: (payload: { weightKg: number; waistCm?: number; notes?: string }) =>
      resilientPost<WeightLogDto>('/weight-logs', payload),
    deleteWeight: (id: string) => apiFetch(`/weight-logs/${id}`, { method: 'DELETE' }),
    photos: () => apiFetch<ProgressPhotoDto[]>('/progress-photos'),
    addPhoto: (payload: { imageUrl: string; weightKg?: number; caption?: string }) =>
      apiFetch<ProgressPhotoDto>('/progress-photos', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    deletePhoto: (id: string) => apiFetch(`/progress-photos/${id}`, { method: 'DELETE' }),
    activityDaily: (date?: string) =>
      apiFetch<{
        date: string;
        totals: { steps: number; distanceMeters: number; activeCalories: number; sleepMinutes: number };
        todayLogs: ActivityLogDto[];
        weeklySeries: Array<{ date: string; steps: number; activeCalories: number; sleepMinutes: number }>;
      }>(`/activity/daily${date ? `?date=${encodeURIComponent(date)}` : ''}`),
    logActivity: (payload: {
      steps: number;
      sleepMinutes?: number;
      activeCalories?: number;
      recordedAt?: string;
    }) => resilientPost('/activity-logs', payload),
    syncHealthConnect: (payload: Record<string, unknown>) =>
      apiFetch<{
        status: string;
        recordsReceived: number;
        recordsInserted: number;
        recordsSkipped: number;
        syncedAt: string;
      }>('/integrations/health-connect/sync', { method: 'POST', body: JSON.stringify(payload) }),
  },
  workouts: {
    plans: () => apiFetch<WorkoutPlanDto[]>('/workouts/plans'),
    createPlan: (payload: Record<string, unknown>) =>
      apiFetch<WorkoutPlanDto>('/workouts/plans', { method: 'POST', body: JSON.stringify(payload) }),
    sessions: () => apiFetch<WorkoutSessionDto[]>('/workouts/sessions'),
    logSession: (payload: {
      planId?: string;
      title: string;
      durationMinutes: number;
      exertionRpe: number;
      breathWarning: boolean;
      notes?: string;
    }) =>
      apiFetch<WorkoutSessionDto>('/workouts/sessions', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    deleteSession: (id: string) => apiFetch(`/workouts/sessions/${id}`, { method: 'DELETE' }),
  },
  planner: {
    tasks: () => apiFetch<TaskDto[]>('/tasks'),
    createTask: (payload: { title: string; priority?: number; category?: string }) =>
      resilientPost<TaskDto>('/tasks', payload),
    toggleTask: (id: string, completed: boolean) =>
      apiFetch<TaskDto>(`/tasks/${id}`, { method: 'PATCH', body: JSON.stringify({ completed }) }),
    deleteTask: (id: string) => apiFetch(`/tasks/${id}`, { method: 'DELETE' }),
    habits: () => apiFetch<HabitDto[]>('/habits'),
    habitsWeek: (startDate?: string) =>
      apiFetch<WeeklyHabitsResponseDto>(
        `/habits/week${startDate ? `?startDate=${encodeURIComponent(startDate)}` : ''}`,
      ),
    createHabit: (payload: { name: string; nameAr?: string }) =>
      apiFetch('/habits', { method: 'POST', body: JSON.stringify(payload) }),
    updateHabit: (id: string, payload: { name?: string; nameAr?: string; isActive?: boolean }) =>
      apiFetch(`/habits/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
    toggleHabit: (id: string, dayKey?: string) =>
      apiFetch(`/habits/${id}/toggle`, {
        method: 'POST',
        body: JSON.stringify(dayKey ? { dayKey } : {}),
      }),
    deleteHabit: (id: string) => apiFetch(`/habits/${id}`, { method: 'DELETE' }),
    saveJournal: (dayKey: string, payload: { mood?: string | null; note: string }) =>
      apiFetch<DailyJournalDto>(`/journal/${encodeURIComponent(dayKey)}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      }),
    goals: () => apiFetch<GoalDto[]>('/goals'),
    createGoal: (payload: Record<string, unknown>) =>
      apiFetch<GoalDto>('/goals', { method: 'POST', body: JSON.stringify(payload) }),
    updateGoal: (
      id: string,
      payload: {
        title?: string;
        category?: string;
        currentValue?: number;
        targetValue?: number;
        status?: string;
      },
    ) =>
      apiFetch<GoalDto>(`/goals/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
    deleteGoal: (id: string) => apiFetch(`/goals/${id}`, { method: 'DELETE' }),
    toggleMilestone: (milestoneId: string) =>
      apiFetch(`/goals/milestones/${milestoneId}/toggle`, { method: 'PATCH' }),
    listBucketItems: (listType?: string) =>
      apiFetch<BucketItemDto[]>(
        `/lists${listType ? `?listType=${encodeURIComponent(listType)}` : ''}`,
      ),
    createBucketItem: (payload: {
      listType: string;
      title: string;
      note?: string;
      priceOrCost?: number;
    }) =>
      apiFetch<BucketItemDto>('/lists', { method: 'POST', body: JSON.stringify(payload) }),
    updateBucketItem: (
      id: string,
      payload: { title?: string; note?: string | null; priceOrCost?: number | null; isDone?: boolean },
    ) =>
      apiFetch<BucketItemDto>(`/lists/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
    deleteBucketItem: (id: string) => apiFetch(`/lists/${id}`, { method: 'DELETE' }),
  },
  money: {
    summary: (range: 'day' | 'week' | 'month' = 'month', date?: string) =>
      apiFetch<MoneySummaryDto>(
        `/money?range=${range}${date ? `&date=${encodeURIComponent(date)}` : ''}`,
      ),
    create: (payload: {
      type: 'EXPENSE' | 'INCOME';
      amount: number;
      category: string;
      note?: string;
      dayKey?: string;
    }) =>
      apiFetch<MoneyTransactionDto>('/money', { method: 'POST', body: JSON.stringify(payload) }),
    updateBudget: (monthlyBudget: number) =>
      apiFetch<{ monthlyBudget: number }>('/money/budget', {
        method: 'PATCH',
        body: JSON.stringify({ monthlyBudget }),
      }),
    delete: (id: string) => apiFetch(`/money/${id}`, { method: 'DELETE' }),
  },
  ai: {
    chat: (payload: {
      message: string;
      conversationId?: string;
      locale?: 'ar' | 'en';
      confirmAction?: boolean;
    }) => apiFetch<AiChatResponseDto>('/ai/chat', { method: 'POST', body: JSON.stringify(payload) }),
    generateInsight: () =>
      apiFetch<{ id: string; summary: string }>('/ai/insights/generate', { method: 'POST' }),
    conversations: () =>
      apiFetch<
        Array<{
          id: string;
          title: string;
          messages: Array<{
            id: string;
            role: 'USER' | 'ASSISTANT' | 'TOOL';
            content: string;
            toolCallsJson?: Array<{ name: string; summary: string; ok: boolean }>;
            createdAt: string;
          }>;
        }>
      >('/ai/conversations'),
  },
  notifications: {
    status: () =>
      apiFetch<{
        vapidConfigured: boolean;
        publicKey: string | null;
        activeSubscriptions: number;
        remindersEnabled: boolean;
        reminderIntervalM: number;
        lastRemindedAt: string | null;
      }>('/notifications/status'),
    subscribe: (subscription: PushSubscriptionJSON) =>
      apiFetch<{ subscribed: boolean }>('/notifications/subscribe', {
        method: 'POST',
        body: JSON.stringify({
          endpoint: subscription.endpoint,
          keys: subscription.keys,
        }),
      }),
    unsubscribe: (endpoint?: string) =>
      apiFetch<{ subscribed: boolean; activeSubscriptions: number }>('/notifications/subscribe', {
        method: 'DELETE',
        body: JSON.stringify(endpoint ? { endpoint } : {}),
      }),
    updatePreferences: (payload: { remindersEnabled?: boolean; reminderIntervalM?: number }) =>
      apiFetch<{ remindersEnabled: boolean; reminderIntervalM: number }>(
        '/notifications/preferences',
        { method: 'PATCH', body: JSON.stringify(payload) },
      ),
    sendTest: () =>
      apiFetch<{ sent: number; failed: number; cleaned: number; reason?: string }>(
        '/notifications/test',
        { method: 'POST' },
      ),
  },
};
