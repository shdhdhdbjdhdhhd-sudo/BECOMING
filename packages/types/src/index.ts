export type Sex = 'MALE' | 'FEMALE';
export type ThemePreference = 'LIGHT' | 'DARK' | 'SYSTEM';
export type LocalePreference = 'ar' | 'en';
export type DataSource =
  | 'MANUAL'
  | 'HEALTH_CONNECT'
  | 'SAMSUNG_HEALTH'
  | 'AI'
  | 'IMPORT';
export type GoalStatus = 'ACTIVE' | 'COMPLETED' | 'PAUSED' | 'CANCELLED';
export type MealPreparation = 'RAW' | 'COOKED' | 'GRILLED' | 'BOILED' | 'FRIED' | 'BAKED';
export type HabitFrequency = 'DAILY' | 'WEEKLY';

export interface MacroTargets {
  calories: number;
  proteinGrams: number;
  carbsGrams: number;
  fatGrams: number;
  waterMl: number;
  stepsTarget: number;
}

export interface BodyMetricsCalculation {
  bmi: number;
  bmr: number;
  tdeeLow: number;
  tdeeHigh: number;
  recommendedCalories: number;
  minimumSafeCalories: number;
  macros: MacroTargets;
}

/**
 * Computes BMR (Mifflin-St Jeor), TDEE range, BMI, and safe fat-loss macro targets.
 * Kept as pure shared math so backend and UI never diverge.
 */
export function calculateBodyMetrics(params: {
  weightKg: number;
  heightCm: number;
  ageYears: number;
  sex: Sex;
  activityFactor?: number;
  deficitKcal?: number;
}): BodyMetricsCalculation {
  const {
    weightKg,
    heightCm,
    ageYears,
    sex,
    activityFactor = 1.32,
    deficitKcal = 650,
  } = params;

  const heightM = heightCm / 100;
  const bmi = Number((weightKg / (heightM * heightM)).toFixed(1));

  const sexOffset = sex === 'MALE' ? 5 : -161;
  const bmr = Math.round(10 * weightKg + 6.25 * heightCm - 5 * ageYears + sexOffset);

  const tdeeLow = Math.round(bmr * 1.2);
  const tdeeHigh = Math.round(bmr * 1.45);
  const estimatedTdee = Math.round(bmr * activityFactor);

  // Guardrail: never prescribe starvation calories (floor at 1,500 kcal for male, 1,200 female)
  const minimumSafeCalories = sex === 'MALE' ? 1500 : 1200;
  const recommendedCalories = Math.max(minimumSafeCalories, estimatedTdee - deficitKcal);

  const proteinGrams = Math.round(Math.min(Math.max(weightKg * 1.15, 130), 190));
  const fatGrams = Math.round((recommendedCalories * 0.27) / 9);
  const remainingKcal = Math.max(0, recommendedCalories - proteinGrams * 4 - fatGrams * 9);
  const carbsGrams = Math.round(remainingKcal / 4);

  const waterMl = Math.min(4000, Math.max(2500, Math.round((weightKg * 25) / 250) * 250));

  return {
    bmi,
    bmr,
    tdeeLow,
    tdeeHigh,
    recommendedCalories,
    minimumSafeCalories,
    macros: {
      calories: recommendedCalories,
      proteinGrams,
      carbsGrams,
      fatGrams,
      waterMl,
      stepsTarget: 8000,
    },
  };
}

export interface DailyDashboardSummary {
  date: string;
  user: {
    id: string;
    name: string;
    email: string;
  };
  profile: {
    heightCm: number;
    ageYears: number;
    sex: Sex;
    currentWeightKg: number;
    startWeightKg: number;
    targetWeightKg: number;
    milestoneWeightKg: number;
    timezone: string;
    locale: LocalePreference;
  };
  targets: MacroTargets;
  nutrition: {
    calories: number;
    proteinGrams: number;
    carbsGrams: number;
    fatGrams: number;
    mealsCount: number;
    underEatingWarning: boolean;
  };
  hydration: {
    totalMl: number;
    targetMl: number;
    logsCount: number;
  };
  activity: {
    steps: number;
    stepsTarget: number;
    distanceMeters: number;
    activeCalories: number;
    sleepMinutes: number;
  };
  weight: {
    latestKg: number;
    rolling7DayAvgKg: number;
    changeSinceStartKg: number;
  };
  tasks: {
    totalToday: number;
    completedToday: number;
  };
  habits: {
    totalActive: number;
    completedToday: number;
  };
  completionScore: number;
  dailyInsight: string;
  reminders: Array<{ id: string; level: 'info' | 'warning'; title: string; body: string }>;
}

export interface FoodDto {
  id: string;
  name: string;
  nameAr: string | null;
  category: string;
  brand: string | null;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  basisGrams: number;
  defaultServingLabel: string | null;
  defaultServingGrams: number;
  isVerified: boolean;
}

export interface MealItemDto {
  id: string;
  foodId: string | null;
  foodName: string;
  quantityGrams: number;
  preparation: MealPreparation;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}

export interface MealDto {
  id: string;
  name: string;
  mealDate: string;
  notes: string | null;
  totalCalories: number;
  totalProtein: number;
  totalCarbs: number;
  totalFat: number;
  items: MealItemDto[];
}

export interface MealTemplateDto {
  id: string;
  name: string;
  isRecipe: boolean;
  servings: number;
  totalCalories: number;
  totalProtein: number;
  totalCarbs: number;
  totalFat: number;
  items: MealItemDto[];
}

export interface WaterLogDto {
  id: string;
  amountMl: number;
  consumedAt: string;
}

export interface WeightLogDto {
  id: string;
  weightKg: number;
  waistCm: number | null;
  measuredAt: string;
  source: DataSource;
  notes: string | null;
}

export interface ProgressPhotoDto {
  id: string;
  imageUrl: string;
  weightKg: number | null;
  caption: string | null;
  takenAt: string;
}

export interface ActivityLogDto {
  id: string;
  steps: number;
  distanceMeters: number;
  activeCalories: number;
  sleepMinutes: number | null;
  recordedAt: string;
  source: DataSource;
  externalRecordId: string | null;
}

export interface WorkoutExerciseDto {
  id: string;
  name: string;
  nameAr: string | null;
  targetSets: number;
  targetReps: string;
  restSeconds: number;
  notes: string | null;
  sortOrder: number;
}

export interface WorkoutPlanDto {
  id: string;
  title: string;
  titleAr: string | null;
  description: string | null;
  level: string;
  daysPerWeek: number;
  isActive: boolean;
  exercises: WorkoutExerciseDto[];
}

export interface WorkoutSessionDto {
  id: string;
  planId: string | null;
  title: string;
  durationMinutes: number;
  exertionRpe: number;
  breathWarning: boolean;
  notes: string | null;
  performedAt: string;
}

export interface TaskDto {
  id: string;
  title: string;
  description: string | null;
  priority: number;
  dueDate: string | null;
  completedAt: string | null;
  category: string | null;
}

export interface HabitDto {
  id: string;
  name: string;
  nameAr: string | null;
  frequency: HabitFrequency;
  targetPerDay: number;
  completedTodayCount: number;
  streakDays: number;
}

export interface GoalMilestoneDto {
  id: string;
  title: string;
  targetValue: number;
  targetDate: string | null;
  isCompleted: boolean;
}

export interface GoalDto {
  id: string;
  title: string;
  category: string;
  startValue: number;
  currentValue: number;
  targetValue: number;
  unit: string;
  startDate: string;
  targetDate: string | null;
  status: GoalStatus;
  percentage?: number;
  milestones: GoalMilestoneDto[];
}

export interface DailyJournalDto {
  dayKey: string;
  mood: string | null;
  note: string;
  updatedAt?: string;
}

export interface HabitWeekDayDto {
  dayKey: string;
  completedCount: number;
  totalHabits: number;
  percentage: number;
  completedHabitIds: string[];
  journal: DailyJournalDto;
}

export interface WeeklyHabitsResponseDto {
  startDate: string;
  endDate: string;
  habits: HabitDto[];
  days: HabitWeekDayDto[];
}

export type TransactionType = 'EXPENSE' | 'INCOME';

export interface MoneyTransactionDto {
  id: string;
  type: TransactionType;
  amount: number;
  category: string;
  note: string | null;
  dayKey: string;
  createdAt: string;
}

export interface MoneySummaryDto {
  todayExpense: number;
  weekExpense: number;
  monthExpense: number;
  monthIncome: number;
  monthlyBudget: number;
  budgetUsedPercent: number;
  byCategory: Array<{ category: string; total: number }>;
  transactions: MoneyTransactionDto[];
}

export interface BucketItemDto {
  id: string;
  listType: string;
  title: string;
  note: string | null;
  priceOrCost: number | null;
  isDone: boolean;
  doneAt: string | null;
  createdAt: string;
}

export interface AiChatResponseDto {
  conversationId: string;
  providerUsed: string;
  reply: string;
  executedTools: Array<{ name: string; summary: string; ok: boolean }>;
  pendingConfirmation?: {
    action: string;
    label: string;
    promptToConfirm: string;
  };
  warning?: string;
}
