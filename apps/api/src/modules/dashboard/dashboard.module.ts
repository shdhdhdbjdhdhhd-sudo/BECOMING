import { Controller, Get, Injectable, Module, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { DailyDashboardSummary, Sex } from '@myday/types';
import { AuthUser, CurrentUser, getDayBounds, JwtAuthGuard } from '../../common/common';
import { PrismaService } from '../../prisma/prisma.module';
import { HealthModule, HealthService } from '../health/health.module';
import { HydrationModule, HydrationService } from '../hydration/hydration.module';
import { NutritionModule, NutritionService } from '../nutrition/nutrition.module';
import { ProductivityModule, ProductivityService } from '../productivity/productivity.module';

@Injectable()
export class DashboardService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly nutrition: NutritionService,
    private readonly hydration: HydrationService,
    private readonly health: HealthService,
    private readonly productivity: ProductivityService,
  ) {}

  async getTodaySummary(userId: string, date?: string): Promise<DailyDashboardSummary> {
    const { dayKey } = getDayBounds(date);
    const [user, dailyNutrition, dailyWater, dailyActivity, weightHistory, tasks, habits, latestInsight] =
      await Promise.all([
        this.prisma.user.findUniqueOrThrow({
          where: { id: userId },
          include: { profile: true },
        }),
        this.nutrition.getDailyNutrition(userId, date),
        this.hydration.getDailyWater(userId, date),
        this.health.getDailyActivity(userId, date),
        this.health.getWeightHistory(userId, 14),
        this.productivity.listTasks(userId),
        this.productivity.listHabits(userId),
        this.prisma.aiInsight.findFirst({
          where: { userId },
          orderBy: { createdAt: 'desc' },
        }),
      ]);

    const profile = user.profile;
    const calTarget = profile?.dailyCalorieTarget ?? 2400;
    const waterTarget = profile?.dailyWaterTargetMl ?? 3000;
    const stepsTarget = profile?.dailyStepsTarget ?? 8000;
    const proteinTarget = profile?.dailyProteinTarget ?? 165;
    const carbsTarget = profile?.dailyCarbsTarget ?? 240;
    const fatTarget = profile?.dailyFatTarget ?? 72;

    const latestWeight =
      weightHistory.logs.length > 0
        ? weightHistory.logs[weightHistory.logs.length - 1].weightKg
        : profile?.currentWeightKg ?? 143;

    const startWeight = profile?.startWeightKg ?? 154;
    const completedTasks = tasks.filter((t) => t.completedAt !== null).length;
    const completedHabits = habits.filter((h) => h.completedTodayCount >= h.targetPerDay).length;

    const calScore = Math.min(1, dailyNutrition.totals.calories / calTarget);
    const waterScore = Math.min(1, dailyWater.totalMl / waterTarget);
    const stepsScore = Math.min(1, dailyActivity.totals.steps / stepsTarget);
    const taskScore = tasks.length > 0 ? completedTasks / tasks.length : 1;
    const habitScore = habits.length > 0 ? completedHabits / habits.length : 1;
    const completionScore = Math.round(
      ((calScore + waterScore + stepsScore + taskScore + habitScore) / 5) * 100,
    );

    const underEatingWarning =
      dailyNutrition.meals.length > 0 && dailyNutrition.totals.calories < 1200;

    const locale = (profile?.locale as 'ar' | 'en') ?? 'ar';
    const reminders: DailyDashboardSummary['reminders'] = [];

    if (underEatingWarning) {
      reminders.push({
        id: 'under-eating',
        level: 'warning',
        title: locale === 'ar' ? 'انتبه: السعرات منخفضة جداً' : 'Low Calorie Safety Alert',
        body:
          locale === 'ar'
            ? `سعرات ${dayKey} (${dailyNutrition.totals.calories} kcal) أقل من 1,200. زوّد وجبة بروتين خفيفة للحفاظ على العضلات.`
            : `Intake on ${dayKey} (${dailyNutrition.totals.calories} kcal) is under 1,200. Add a protein-rich meal.`,
      });
    }

    if (dailyWater.totalMl < waterTarget * 0.5) {
      reminders.push({
        id: 'hydration-nudge',
        level: 'info',
        title: locale === 'ar' ? 'تذكير شرب المياه' : 'Hydration Reminder',
        body:
          locale === 'ar'
            ? `شربت ${(dailyWater.totalMl / 1000).toFixed(1)} لتر من هدف ${(waterTarget / 1000).toFixed(1)} لتر.`
            : `Logged ${(dailyWater.totalMl / 1000).toFixed(1)}L out of ${(waterTarget / 1000).toFixed(1)}L target.`,
      });
    }

    if (dailyActivity.totals.steps < stepsTarget * 0.6) {
      reminders.push({
        id: 'steps-nudge',
        level: 'info',
        title: locale === 'ar' ? 'تذكير الحركة اليومي' : 'Movement Check-in',
        body:
          locale === 'ar'
            ? `باقي ${(stepsTarget - dailyActivity.totals.steps).toLocaleString()} خطوة على هدفك — جولة مشي هادئة 15 دقيقة هتقربك.`
            : `${(stepsTarget - dailyActivity.totals.steps).toLocaleString()} steps left today — a gentle 15-min walk helps.`,
      });
    }

    return {
      date: dayKey,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
      },
      profile: {
        heightCm: profile?.heightCm ?? 172,
        ageYears: profile?.ageYears ?? 22,
        sex: (profile?.sex as Sex) ?? 'MALE',
        currentWeightKg: latestWeight,
        startWeightKg: startWeight,
        targetWeightKg: profile?.targetWeightKg ?? 100,
        milestoneWeightKg: profile?.milestoneWeightKg ?? 125,
        timezone: profile?.timezone ?? 'Africa/Cairo',
        locale,
      },
      targets: {
        calories: calTarget,
        proteinGrams: proteinTarget,
        carbsGrams: carbsTarget,
        fatGrams: fatTarget,
        waterMl: waterTarget,
        stepsTarget,
      },
      nutrition: {
        calories: dailyNutrition.totals.calories,
        proteinGrams: dailyNutrition.totals.protein,
        carbsGrams: dailyNutrition.totals.carbs,
        fatGrams: dailyNutrition.totals.fat,
        mealsCount: dailyNutrition.meals.length,
        underEatingWarning,
      },
      hydration: {
        totalMl: dailyWater.totalMl,
        targetMl: waterTarget,
        logsCount: dailyWater.logs.length,
      },
      activity: {
        steps: dailyActivity.totals.steps,
        stepsTarget,
        distanceMeters: dailyActivity.totals.distanceMeters,
        activeCalories: dailyActivity.totals.activeCalories,
        sleepMinutes: dailyActivity.totals.sleepMinutes,
      },
      weight: {
        latestKg: latestWeight,
        rolling7DayAvgKg: weightHistory.rolling7DayAvgKg || latestWeight,
        changeSinceStartKg: Number((latestWeight - startWeight).toFixed(1)),
      },
      tasks: {
        totalToday: tasks.length,
        completedToday: completedTasks,
      },
      habits: {
        totalActive: habits.length,
        completedToday: completedHabits,
      },
      completionScore,
      dailyInsight:
        latestInsight?.summary ??
        'Keep steady hydration and balanced protein meals today — consistency beats extreme restriction.',
      reminders,
    };
  }
}

@ApiTags('dashboard')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get('today')
  getToday(@CurrentUser() user: AuthUser, @Query('date') date?: string) {
    return this.dashboardService.getTodaySummary(user.id, date);
  }
}

@Module({
  imports: [NutritionModule, HydrationModule, HealthModule, ProductivityModule],
  controllers: [DashboardController],
  providers: [DashboardService],
  exports: [DashboardService],
})
export class DashboardModule {}
