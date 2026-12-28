import { MiddlewareConsumer, Module, NestModule, Controller, Get } from '@nestjs/common';
import { RateLimitMiddleware } from './common/rate-limiter';
import { PrismaModule } from './prisma/prisma.module';
import { AiModule } from './modules/ai/ai.module';
import { AuthModule } from './modules/auth/auth.module';
import { DashboardModule } from './modules/dashboard/dashboard.module';
import { GoalsModule } from './modules/goals/goals.module';
import { HealthModule } from './modules/health/health.module';
import { HydrationModule } from './modules/hydration/hydration.module';
import { MoneyModule } from './modules/money/money.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { NutritionModule } from './modules/nutrition/nutrition.module';
import { ProductivityModule } from './modules/productivity/productivity.module';
import { ProfileModule } from './modules/profile/profile.module';
import { WorkoutsModule } from './modules/workouts/workouts.module';

@Controller('health')
class HealthCheckController {
  @Get()
  check() {
    return { status: 'ok', service: 'becoming-api', timestamp: new Date().toISOString() };
  }
}

@Module({
  imports: [
    PrismaModule,
    AuthModule,
    ProfileModule,
    NutritionModule,
    HydrationModule,
    HealthModule,
    WorkoutsModule,
    ProductivityModule,
    GoalsModule,
    MoneyModule,
    NotificationsModule,
    AiModule,
  ],
  controllers: [HealthCheckController],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(RateLimitMiddleware).forRoutes('{*path}');
  }
}
