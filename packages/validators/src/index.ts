import { z } from 'zod';

export const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8).max(128),
  name: z.string().min(2).max(80),
  heightCm: z.number().min(100).max(250).optional(),
  ageYears: z.number().min(14).max(100).optional(),
  sex: z.enum(['MALE', 'FEMALE']).optional(),
  currentWeightKg: z.number().min(30).max(400).optional(),
  targetWeightKg: z.number().min(35).max(300).optional(),
});

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8).max(128),
});

export const forgotPasswordSchema = z.object({
  email: z.string().email(),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(16).max(256),
  newPassword: z.string().min(8).max(128),
});

export const updateProfileSchema = z.object({
  name: z.string().min(2).max(80).optional(),
  heightCm: z.number().min(100).max(250).optional(),
  ageYears: z.number().min(14).max(100).optional(),
  sex: z.enum(['MALE', 'FEMALE']).optional(),
  startWeightKg: z.number().min(30).max(400).optional(),
  targetWeightKg: z.number().min(35).max(300).optional(),
  milestoneWeightKg: z.number().min(35).max(300).optional(),
  dailyCalorieTarget: z.number().int().min(1200).max(6000).optional(),
  dailyProteinTarget: z.number().int().min(40).max(400).optional(),
  dailyWaterTargetMl: z.number().int().min(1000).max(8000).optional(),
  dailyStepsTarget: z.number().int().min(1000).max(50000).optional(),
  timezone: z.string().min(2).max(64).optional(),
  locale: z.enum(['ar', 'en']).optional(),
  theme: z.enum(['LIGHT', 'DARK', 'SYSTEM']).optional(),
});

export const createFoodSchema = z.object({
  name: z.string().min(1).max(120),
  nameAr: z.string().max(120).optional(),
  category: z.string().min(1).max(60).default('General'),
  brand: z.string().max(80).optional(),
  calories: z.number().min(0).max(2000),
  protein: z.number().min(0).max(200),
  carbs: z.number().min(0).max(200),
  fat: z.number().min(0).max(200),
  basisGrams: z.number().min(1).max(1000).default(100),
  defaultServingLabel: z.string().max(60).optional(),
  defaultServingGrams: z.number().min(1).max(1000).default(100),
});

export const mealItemInputSchema = z.object({
  foodId: z.string().uuid().optional(),
  customName: z.string().min(1).max(120).optional(),
  quantityGrams: z.number().min(1).max(5000),
  preparation: z.enum(['RAW', 'COOKED', 'GRILLED', 'BOILED', 'FRIED', 'BAKED']).default('COOKED'),
  caloriesPer100g: z.number().min(0).max(1200).optional(),
  proteinPer100g: z.number().min(0).max(100).optional(),
  carbsPer100g: z.number().min(0).max(100).optional(),
  fatPer100g: z.number().min(0).max(100).optional(),
});

export const createMealSchema = z.object({
  name: z.string().min(1).max(80),
  mealDate: z.string().datetime().optional(),
  notes: z.string().max(400).optional(),
  items: z.array(mealItemInputSchema).min(1).max(30),
});

export const createMealTemplateSchema = z.object({
  name: z.string().min(1).max(100),
  isRecipe: z.boolean().default(false),
  servings: z.number().int().min(1).max(20).default(1),
  items: z.array(mealItemInputSchema).min(1).max(30),
});

export const createWaterLogSchema = z.object({
  amountMl: z.number().int().min(50).max(3000),
  consumedAt: z.string().datetime().optional(),
});

export const createWeightLogSchema = z.object({
  weightKg: z.number().min(30).max(400),
  waistCm: z.number().min(40).max(250).optional(),
  measuredAt: z.string().datetime().optional(),
  notes: z.string().max(300).optional(),
});

export const createProgressPhotoSchema = z.object({
  imageUrl: z.string().min(10).max(3_000_000),
  weightKg: z.number().min(30).max(400).optional(),
  caption: z.string().max(240).optional(),
  takenAt: z.string().datetime().optional(),
});

export const createActivityLogSchema = z.object({
  steps: z.number().int().min(0).max(150000).default(0),
  distanceMeters: z.number().min(0).max(200000).default(0),
  activeCalories: z.number().min(0).max(15000).default(0),
  sleepMinutes: z.number().int().min(0).max(1440).optional(),
  recordedAt: z.string().datetime().optional(),
  source: z.enum(['MANUAL', 'HEALTH_CONNECT', 'SAMSUNG_HEALTH', 'IMPORT']).default('MANUAL'),
});

export const healthConnectSyncSchema = z.object({
  deviceName: z.string().min(1).max(80).default('Samsung Android'),
  records: z
    .array(
      z.object({
        externalRecordId: z.string().min(1).max(160),
        source: z.enum(['HEALTH_CONNECT', 'SAMSUNG_HEALTH', 'IMPORT']).default('HEALTH_CONNECT'),
        recordedAt: z.string().datetime(),
        steps: z.number().int().min(0).max(150000).default(0),
        distanceMeters: z.number().min(0).max(200000).default(0),
        activeCalories: z.number().min(0).max(15000).default(0),
        sleepMinutes: z.number().int().min(0).max(1440).optional(),
        weightKg: z.number().min(30).max(400).optional(),
      }),
    )
    .min(1)
    .max(500),
});

export const createWorkoutPlanSchema = z.object({
  title: z.string().min(1).max(120),
  titleAr: z.string().max(120).optional(),
  description: z.string().max(400).optional(),
  daysPerWeek: z.number().int().min(1).max(7).default(3),
  exercises: z
    .array(
      z.object({
        name: z.string().min(1).max(120),
        nameAr: z.string().max(120).optional(),
        targetSets: z.number().int().min(1).max(10).default(3),
        targetReps: z.string().min(1).max(40).default('10-12'),
        restSeconds: z.number().int().min(15).max(300).default(60),
        notes: z.string().max(240).optional(),
      }),
    )
    .min(1)
    .max(20),
});

export const createWorkoutSessionSchema = z.object({
  planId: z.string().uuid().optional(),
  title: z.string().min(1).max(120),
  durationMinutes: z.number().int().min(1).max(300),
  exertionRpe: z.number().int().min(1).max(10).default(5),
  breathWarning: z.boolean().default(false),
  notes: z.string().max(400).optional(),
  performedAt: z.string().datetime().optional(),
});

export const createTaskSchema = z.object({
  title: z.string().min(1).max(160),
  description: z.string().max(600).optional(),
  priority: z.number().int().min(1).max(3).default(2),
  dueDate: z.string().datetime().optional(),
  category: z.string().max(50).optional(),
});

export const updateTaskSchema = z.object({
  title: z.string().min(1).max(160).optional(),
  description: z.string().max(600).nullable().optional(),
  priority: z.number().int().min(1).max(3).optional(),
  dueDate: z.string().datetime().nullable().optional(),
  completed: z.boolean().optional(),
  category: z.string().max(50).nullable().optional(),
});

export const createHabitSchema = z.object({
  name: z.string().min(1).max(120),
  nameAr: z.string().max(120).optional(),
  frequency: z.enum(['DAILY', 'WEEKLY']).default('DAILY'),
  targetPerDay: z.number().int().min(1).max(20).default(1),
});

export const createGoalSchema = z.object({
  title: z.string().min(1).max(140),
  category: z.string().min(1).max(50).default('Weight'),
  startValue: z.number().min(0).max(100000),
  currentValue: z.number().min(0).max(100000),
  targetValue: z.number().min(0).max(100000),
  unit: z.string().min(1).max(24).default('kg'),
  targetDate: z.string().datetime().optional(),
  milestones: z
    .array(
      z.object({
        title: z.string().min(1).max(120),
        targetValue: z.number().min(0).max(100000),
        targetDate: z.string().datetime().optional(),
      }),
    )
    .optional(),
});

export const aiChatSchema = z.object({
  message: z.string().min(1).max(2000),
  conversationId: z.string().uuid().optional(),
  locale: z.enum(['ar', 'en']).optional(),
  confirmAction: z.boolean().optional(),
});

export const pushSubscriptionSchema = z.object({
  endpoint: z.string().url(),
  keys: z.object({
    p256dh: z.string().min(1),
    auth: z.string().min(1),
  }),
});

export const updateNotificationPreferencesSchema = z.object({
  remindersEnabled: z.boolean().optional(),
  reminderIntervalM: z.number().int().min(30).max(720).optional(),
});

export const updateGoalSchema = z.object({
  title: z.string().min(1).max(140).optional(),
  category: z.string().min(1).max(50).optional(),
  currentValue: z.number().min(0).max(100000).optional(),
  targetValue: z.number().min(0).max(100000).optional(),
  status: z.enum(['ACTIVE', 'COMPLETED', 'PAUSED', 'CANCELLED']).optional(),
});

export const updateHabitSchema = z.object({
  name: z.string().min(1).max(120).optional(),
  nameAr: z.string().max(120).optional(),
  isActive: z.boolean().optional(),
});

export const toggleHabitSchema = z.object({
  dayKey: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
});

export const upsertJournalSchema = z.object({
  mood: z.string().max(40).nullable().optional(),
  note: z.string().max(4000).default(''),
});

export const createMoneyTransactionSchema = z.object({
  type: z.enum(['EXPENSE', 'INCOME']).default('EXPENSE'),
  amount: z.number().positive().max(10_000_000),
  category: z.string().min(1).max(60).default('General'),
  note: z.string().max(300).optional(),
  dayKey: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
});

export const updateBudgetSchema = z.object({
  monthlyBudget: z.number().min(0).max(10_000_000),
});

export const createBucketItemSchema = z.object({
  listType: z.string().min(1).max(60).default('PLACES'),
  title: z.string().min(1).max(160),
  note: z.string().max(400).optional(),
  priceOrCost: z.number().min(0).max(10_000_000).optional(),
});

export const updateBucketItemSchema = z.object({
  title: z.string().min(1).max(160).optional(),
  note: z.string().max(400).nullable().optional(),
  priceOrCost: z.number().min(0).max(10_000_000).nullable().optional(),
  isDone: z.boolean().optional(),
  listType: z.string().min(1).max(60).optional(),
});
