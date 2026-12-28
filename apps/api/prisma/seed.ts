import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { randomBytes, scryptSync } from 'crypto';

const prisma = new PrismaClient();

function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const derived = scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

async function main() {
  console.log('Seeding MYDAY database...');

  const foods = [
    { name: 'Grilled Chicken Breast', nameAr: 'صدور فراخ مشوية', category: 'Protein', calories: 165, protein: 31, carbs: 0, fat: 3.6, basisGrams: 100, defaultServingLabel: '200g portion', defaultServingGrams: 200, isVerified: true },
    { name: 'Egyptian Baladi Bread', nameAr: 'عيش بلدي', category: 'Carbs', calories: 270, protein: 9, carbs: 55, fat: 1.5, basisGrams: 100, defaultServingLabel: '1 loaf (~90g)', defaultServingGrams: 90, isVerified: true },
    { name: 'Boiled Egg', nameAr: 'بيض مسلوق', category: 'Protein', calories: 155, protein: 13, carbs: 1.1, fat: 11, basisGrams: 100, defaultServingLabel: '2 eggs (100g)', defaultServingGrams: 100, isVerified: true },
    { name: 'Cooked White Rice', nameAr: 'أرز أبيض مطبوخ', category: 'Carbs', calories: 130, protein: 2.7, carbs: 28, fat: 0.3, basisGrams: 100, defaultServingLabel: '150g bowl', defaultServingGrams: 150, isVerified: true },
    { name: 'Cooked Pasta', nameAr: 'مكرونة مسلوقة', category: 'Carbs', calories: 157, protein: 5.8, carbs: 31, fat: 0.9, basisGrams: 100, defaultServingLabel: '150g bowl', defaultServingGrams: 150, isVerified: true },
    { name: 'Canned Tuna (Drained)', nameAr: 'تونة مصفاة', category: 'Protein', calories: 116, protein: 26, carbs: 0, fat: 0.8, basisGrams: 100, defaultServingLabel: '1 can (140g)', defaultServingGrams: 140, isVerified: true },
    { name: 'Quraish Cottage Cheese', nameAr: 'جبنة قريش', category: 'Dairy', calories: 98, protein: 11, carbs: 3.4, fat: 4.3, basisGrams: 100, defaultServingLabel: '100g serving', defaultServingGrams: 100, isVerified: true },
    { name: 'Light Greek Yogurt', nameAr: 'زبادي لايت', category: 'Dairy', calories: 63, protein: 5.5, carbs: 7.0, fat: 1.5, basisGrams: 100, defaultServingLabel: '1 cup (170g)', defaultServingGrams: 170, isVerified: true },
    { name: 'Fresh Green Salad', nameAr: 'سلطة خضراء', category: 'Vegetables', calories: 25, protein: 1.2, carbs: 4.5, fat: 0.2, basisGrams: 100, defaultServingLabel: 'Large bowl (250g)', defaultServingGrams: 250, isVerified: true },
    { name: 'Grilled Lean Beef', nameAr: 'لحمة مشوية', category: 'Protein', calories: 215, protein: 27, carbs: 0, fat: 11.5, basisGrams: 100, defaultServingLabel: '150g portion', defaultServingGrams: 150, isVerified: true },
    { name: 'Grilled Tilapia Fish', nameAr: 'سمك بلطي مشوي', category: 'Protein', calories: 128, protein: 26, carbs: 0, fat: 2.7, basisGrams: 100, defaultServingLabel: '200g fish', defaultServingGrams: 200, isVerified: true },
    { name: 'Foul Medames', nameAr: 'فول مدمس', category: 'Protein', calories: 110, protein: 7.5, carbs: 18, fat: 0.6, basisGrams: 100, defaultServingLabel: '150g bowl', defaultServingGrams: 150, isVerified: true },
    { name: 'Apple', nameAr: 'تفاح', category: 'Fruit', calories: 52, protein: 0.3, carbs: 14, fat: 0.2, basisGrams: 100, defaultServingLabel: '1 medium (180g)', defaultServingGrams: 180, isVerified: true },
    { name: 'Banana', nameAr: 'موز', category: 'Fruit', calories: 89, protein: 1.1, carbs: 23, fat: 0.3, basisGrams: 100, defaultServingLabel: '1 medium (120g)', defaultServingGrams: 120, isVerified: true },
    { name: 'Rolled Oats', nameAr: 'شوفان', category: 'Carbs', calories: 389, protein: 16.9, carbs: 66, fat: 6.9, basisGrams: 100, defaultServingLabel: '50g dry', defaultServingGrams: 50, isVerified: true },
    { name: 'Olive Oil', nameAr: 'زيت زيتون', category: 'Fats', calories: 884, protein: 0, carbs: 0, fat: 100, basisGrams: 100, defaultServingLabel: '1 tbsp (14g)', defaultServingGrams: 14, isVerified: true },
  ];

  const existingFoods = await prisma.food.count();
  if (existingFoods === 0) {
    await prisma.food.createMany({ data: foods });
  }

  const email = 'sayed@myday.local';
  let user = await prisma.user.findUnique({ where: { email } });

  if (!user) {
    user = await prisma.user.create({
      data: {
        email,
        name: 'Sayed Mahmoud',
        passwordHash: hashPassword('MyDay2026!'),
        profile: {
          create: {
            heightCm: 172,
            ageYears: 22,
            sex: 'MALE',
            startWeightKg: 154,
            currentWeightKg: 143,
            milestoneWeightKg: 125,
            targetWeightKg: 100,
            dailyCalorieTarget: 2400,
            dailyProteinTarget: 165,
            dailyCarbsTarget: 240,
            dailyFatTarget: 72,
            dailyWaterTargetMl: 3000,
            dailyStepsTarget: 8000,
            timezone: 'Africa/Cairo',
            locale: 'ar',
            theme: 'SYSTEM',
          },
        },
      },
    });

    const now = new Date();
    const dayAgo = (days: number) => new Date(now.getTime() - days * 86400000);

    // Seed weight progression
    await prisma.weightLog.createMany({
      data: [
        { userId: user.id, weightKg: 154.0, measuredAt: dayAgo(56), source: 'MANUAL', notes: 'Starting weight' },
        { userId: user.id, weightKg: 150.2, measuredAt: dayAgo(42), source: 'MANUAL' },
        { userId: user.id, weightKg: 146.8, measuredAt: dayAgo(28), source: 'MANUAL' },
        { userId: user.id, weightKg: 144.1, measuredAt: dayAgo(14), source: 'MANUAL' },
        { userId: user.id, weightKg: 142.4, measuredAt: dayAgo(7), source: 'MANUAL' },
        { userId: user.id, weightKg: 143.0, measuredAt: now, source: 'MANUAL', notes: 'Current baseline' },
      ],
    });

    // Seed recent 7 days of activity
    const stepHistory = [4200, 6800, 7400, 5100, 9200, 6100, 4850];
    for (let i = 0; i < stepHistory.length; i++) {
      const steps = stepHistory[i];
      await prisma.activityLog.create({
        data: {
          userId: user.id,
          steps,
          distanceMeters: Math.round(steps * 0.74),
          activeCalories: Math.round(steps * 0.045),
          sleepMinutes: 360 + (i % 3) * 35,
          recordedAt: dayAgo(stepHistory.length - 1 - i),
          source: 'MANUAL',
        },
      });
    }

    // Seed today's sample meal & water
    const eggs = await prisma.food.findFirst({ where: { name: 'Boiled Egg' } });
    const bread = await prisma.food.findFirst({ where: { name: 'Egyptian Baladi Bread' } });
    const quraish = await prisma.food.findFirst({ where: { name: 'Quraish Cottage Cheese' } });

    await prisma.meal.create({
      data: {
        userId: user.id,
        name: 'First Meal (12:00 PM)',
        mealDate: now,
        notes: 'Balanced high-protein first meal',
        items: {
          create: [
            {
              foodId: eggs?.id,
              foodName: eggs?.name ?? 'Boiled Egg',
              quantityGrams: 150,
              preparation: 'BOILED',
              calories: 233,
              protein: 19.5,
              carbs: 1.7,
              fat: 16.5,
            },
            {
              foodId: bread?.id,
              foodName: bread?.name ?? 'Egyptian Baladi Bread',
              quantityGrams: 90,
              preparation: 'BAKED',
              calories: 243,
              protein: 8.1,
              carbs: 49.5,
              fat: 1.4,
            },
            {
              foodId: quraish?.id,
              foodName: quraish?.name ?? 'Quraish Cottage Cheese',
              quantityGrams: 100,
              preparation: 'RAW',
              calories: 98,
              protein: 11,
              carbs: 3.4,
              fat: 4.3,
            },
          ],
        },
      },
    });

    await prisma.mealTemplate.create({
      data: {
        userId: user.id,
        name: 'فطار البروتين المعتاد (بيض + عيش بلدي + قريش)',
        isRecipe: false,
        servings: 1,
        items: {
          create: [
            {
              foodId: eggs?.id,
              foodName: eggs?.name ?? 'Boiled Egg',
              quantityGrams: 150,
              preparation: 'BOILED',
              calories: 233,
              protein: 19.5,
              carbs: 1.7,
              fat: 16.5,
            },
            {
              foodId: bread?.id,
              foodName: bread?.name ?? 'Egyptian Baladi Bread',
              quantityGrams: 90,
              preparation: 'BAKED',
              calories: 243,
              protein: 8.1,
              carbs: 49.5,
              fat: 1.4,
            },
            {
              foodId: quraish?.id,
              foodName: quraish?.name ?? 'Quraish Cottage Cheese',
              quantityGrams: 100,
              preparation: 'RAW',
              calories: 98,
              protein: 11,
              carbs: 3.4,
              fat: 4.3,
            },
          ],
        },
      },
    });

    await prisma.waterLog.createMany({
      data: [
        { userId: user.id, amountMl: 500, consumedAt: new Date(now.getTime() - 4 * 3600000) },
        { userId: user.id, amountMl: 500, consumedAt: new Date(now.getTime() - 2 * 3600000) },
      ],
    });

    // Seed Goals & Milestones
    await prisma.goal.create({
      data: {
        userId: user.id,
        title: 'Fat Loss Phase 1 -> 125 kg (Sustainable)',
        category: 'Weight',
        startValue: 154,
        currentValue: 143,
        targetValue: 100,
        unit: 'kg',
        targetDate: new Date('2027-05-30T00:00:00Z'),
        status: 'ACTIVE',
        milestones: {
          create: [
            { title: 'Break 140 kg barrier', targetValue: 139.9, isCompleted: false },
            { title: 'May 2027 Healthy Checkpoint', targetValue: 125.0, targetDate: new Date('2027-05-30T00:00:00Z'), isCompleted: false },
            { title: 'Double-Digit Club (<100 kg)', targetValue: 99.9, isCompleted: false },
          ],
        },
      },
    });

    // Seed Tasks
    await prisma.task.createMany({
      data: [
        { userId: user.id, title: 'Hit at least 1,800 kcal & 140g protein (no under-eating)', category: 'Nutrition', priority: 1, dueDate: now },
        { userId: user.id, title: 'Gentle 20-min indoor/outdoor walk (avoid knee/breath strain)', category: 'Activity', priority: 2, dueDate: now },
        { userId: user.id, title: 'Complete 3L water intake before 10 PM', category: 'Hydration', priority: 2, dueDate: now },
        { userId: user.id, title: 'Wind down screens by 12:30 AM for consistent sleep', category: 'Sleep', priority: 1, dueDate: now },
      ],
    });

    // Seed Habits
    await prisma.habit.createMany({
      data: [
        { userId: user.id, name: 'Drink 3L Water', nameAr: 'شرب ٣ لتر مياه', frequency: 'DAILY', targetPerDay: 1 },
        { userId: user.id, name: 'Hit Protein Target (>=150g)', nameAr: 'تحقيق هدف البروتين', frequency: 'DAILY', targetPerDay: 1 },
        { userId: user.id, name: 'No Extreme Restriction (>=1500 kcal)', nameAr: 'عدم التجويع (١٥٠٠+ سعرة)', frequency: 'DAILY', targetPerDay: 1 },
        { userId: user.id, name: 'Consistent Sleep Window', nameAr: 'انتظام النوم', frequency: 'DAILY', targetPerDay: 1 },
      ],
    });

    await prisma.aiInsight.create({
      data: {
        userId: user.id,
        category: 'Daily',
        summary: 'Mifflin-St Jeor BMR ~2,398 kcal (TDEE ~2,900-3,300 kcal). Aim for ~2,300-2,400 kcal and 165g protein daily — avoid 500 kcal stress-fasting days to preserve muscle and energy.',
      },
    });
  }

  console.log('MYDAY database seeded successfully.');
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

