import {
  Body,
  Controller,
  Delete,
  Get,
  Injectable,
  Module,
  NotFoundException,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { createWorkoutPlanSchema, createWorkoutSessionSchema } from '@myday/validators';
import { z } from 'zod';
import { AuthUser, CurrentUser, JwtAuthGuard, ZodValidationPipe } from '../../common/common';
import { PrismaService } from '../../prisma/prisma.module';

@Injectable()
export class WorkoutsService {
  constructor(private readonly prisma: PrismaService) {}

  async listPlans(userId: string) {
    const existingCount = await this.prisma.workoutPlan.count({ where: { userId } });
    if (existingCount === 0) {
      await this.seedBeginnerHomePlan(userId);
    }

    return this.prisma.workoutPlan.findMany({
      where: { userId },
      include: { exercises: { orderBy: { sortOrder: 'asc' } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createPlan(userId: string, input: z.infer<typeof createWorkoutPlanSchema>) {
    return this.prisma.workoutPlan.create({
      data: {
        userId,
        title: input.title,
        titleAr: input.titleAr ?? input.title,
        description: input.description,
        daysPerWeek: input.daysPerWeek,
        exercises: {
          create: input.exercises.map((ex, idx) => ({
            ...ex,
            sortOrder: idx,
          })),
        },
      },
      include: { exercises: { orderBy: { sortOrder: 'asc' } } },
    });
  }

  async listSessions(userId: string) {
    const sessions = await this.prisma.workoutSession.findMany({
      where: { userId },
      orderBy: { performedAt: 'desc' },
      take: 30,
    });
    return sessions.map((s) => ({
      ...s,
      performedAt: s.performedAt.toISOString(),
    }));
  }

  async logSession(userId: string, input: z.infer<typeof createWorkoutSessionSchema>) {
    const session = await this.prisma.workoutSession.create({
      data: {
        userId,
        planId: input.planId,
        title: input.title,
        durationMinutes: input.durationMinutes,
        exertionRpe: input.exertionRpe,
        breathWarning: input.breathWarning,
        notes: input.notes,
        performedAt: input.performedAt ? new Date(input.performedAt) : new Date(),
      },
    });
    return {
      ...session,
      performedAt: session.performedAt.toISOString(),
    };
  }

  async deleteSession(userId: string, id: string) {
    const existing = await this.prisma.workoutSession.findFirst({ where: { id, userId } });
    if (!existing) throw new NotFoundException('Workout session not found');
    await this.prisma.workoutSession.delete({ where: { id } });
    return { deleted: true, id };
  }

  private async seedBeginnerHomePlan(userId: string) {
    await this.prisma.workoutPlan.create({
      data: {
        userId,
        title: 'Low-Impact Home Strength & Mobility (No Equipment)',
        titleAr: 'برنامج مقاومة منزلي متدرج (بدون أدوات)',
        description:
          'Joint & breath friendly home routine: avoids floor push-ups and jumping in place; focus on controlled tempo and breathing.',
        level: 'BEGINNER_HOME',
        daysPerWeek: 3,
        exercises: {
          create: [
            {
              name: 'Supported Chair Sit-to-Stand',
              nameAr: 'سكوات الكرسي المدعوم (قيام وجلوس بتحكم)',
              targetSets: 3,
              targetReps: '8-10',
              restSeconds: 75,
              notes: 'Keep chest up, exhale as you stand.',
              sortOrder: 0,
            },
            {
              name: 'Incline Wall Push-Ups',
              nameAr: 'ضغط مائل على الحائط (بديل آمن لضغط الأرض)',
              targetSets: 3,
              targetReps: '10-12',
              restSeconds: 60,
              notes: 'Control descent for 2 seconds, stop if short of breath.',
              sortOrder: 1,
            },
            {
              name: 'Standing Wall Angels & Shoulder Retraction',
              nameAr: 'تقوية الظهر والكتف على الحائط',
              targetSets: 3,
              targetReps: '12',
              restSeconds: 45,
              notes: 'Opens posture and upper back without strain.',
              sortOrder: 2,
            },
            {
              name: 'Seated Towel Row / Isometric Back Squeeze',
              nameAr: 'سحب الظهر باستخدام فوطة أثناء الجلوس',
              targetSets: 3,
              targetReps: '10-12',
              restSeconds: 60,
              notes: 'Hold peak squeeze for 2 seconds.',
              sortOrder: 3,
            },
            {
              name: 'Steady Pace Indoor/Outdoor Walk',
              nameAr: 'مشي هادئ منتظم حسب التحمل',
              targetSets: 1,
              targetReps: '15-20 min',
              restSeconds: 60,
              notes: 'Conversational pace; stop immediately if dizzy or chest pain.',
              sortOrder: 4,
            },
          ],
        },
      },
    });
  }
}

@ApiTags('workouts')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('workouts')
export class WorkoutsController {
  constructor(private readonly service: WorkoutsService) {}

  @Get('plans')
  listPlans(@CurrentUser() user: AuthUser) {
    return this.service.listPlans(user.id);
  }

  @Post('plans')
  createPlan(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(createWorkoutPlanSchema))
    body: z.infer<typeof createWorkoutPlanSchema>,
  ) {
    return this.service.createPlan(user.id, body);
  }

  @Get('sessions')
  listSessions(@CurrentUser() user: AuthUser) {
    return this.service.listSessions(user.id);
  }

  @Post('sessions')
  logSession(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(createWorkoutSessionSchema))
    body: z.infer<typeof createWorkoutSessionSchema>,
  ) {
    return this.service.logSession(user.id, body);
  }

  @Delete('sessions/:id')
  deleteSession(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.service.deleteSession(user.id, id);
  }
}

@Module({
  controllers: [WorkoutsController],
  providers: [WorkoutsService],
  exports: [WorkoutsService],
})
export class WorkoutsModule {}

