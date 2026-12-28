import {
  Body,
  Controller,
  Delete,
  Get,
  Injectable,
  Module,
  NotFoundException,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { createGoalSchema, updateGoalSchema } from '@myday/validators';
import { z } from 'zod';
import { AuthUser, CurrentUser, JwtAuthGuard, ZodValidationPipe } from '../../common/common';
import { PrismaService } from '../../prisma/prisma.module';

export function computeGoalPercentage(goal: {
  startValue: number;
  currentValue: number;
  targetValue: number;
  milestones?: Array<{ isCompleted: boolean }>;
}): number {
  const span = goal.targetValue - goal.startValue;
  if (Math.abs(span) > 0.0001) {
    const progress = (goal.currentValue - goal.startValue) / span;
    return Math.min(100, Math.max(0, Math.round(progress * 100)));
  }
  const milestones = goal.milestones ?? [];
  if (milestones.length > 0) {
    const done = milestones.filter((m) => m.isCompleted).length;
    return Math.round((done / milestones.length) * 100);
  }
  return 0;
}

@Injectable()
export class GoalsService {
  constructor(private readonly prisma: PrismaService) {}

  private serializeGoal(g: {
    id: string;
    userId: string;
    title: string;
    category: string;
    startValue: number;
    currentValue: number;
    targetValue: number;
    unit: string;
    startDate: Date;
    targetDate: Date | null;
    status: string;
    milestones: Array<{
      id: string;
      goalId: string;
      title: string;
      targetValue: number;
      targetDate: Date | null;
      isCompleted: boolean;
    }>;
  }) {
    return {
      ...g,
      startDate: g.startDate.toISOString(),
      targetDate: g.targetDate ? g.targetDate.toISOString() : null,
      percentage: computeGoalPercentage(g),
      milestones: g.milestones.map((m) => ({
        ...m,
        targetDate: m.targetDate ? m.targetDate.toISOString() : null,
      })),
    };
  }

  async listGoals(userId: string) {
    const goals = await this.prisma.goal.findMany({
      where: { userId },
      include: { milestones: true },
      orderBy: { createdAt: 'desc' },
    });
    return goals.map((g) => this.serializeGoal(g));
  }

  async createGoal(userId: string, input: z.infer<typeof createGoalSchema>) {
    const created = await this.prisma.goal.create({
      data: {
        userId,
        title: input.title,
        category: input.category,
        startValue: input.startValue,
        currentValue: input.currentValue,
        targetValue: input.targetValue,
        unit: input.unit,
        targetDate: input.targetDate ? new Date(input.targetDate) : null,
        milestones: input.milestones
          ? {
              create: input.milestones.map((m) => ({
                title: m.title,
                targetValue: m.targetValue,
                targetDate: m.targetDate ? new Date(m.targetDate) : null,
              })),
            }
          : undefined,
      },
      include: { milestones: true },
    });
    return this.serializeGoal(created);
  }

  async updateGoal(userId: string, id: string, input: z.infer<typeof updateGoalSchema>) {
    const existing = await this.prisma.goal.findFirst({
      where: { id, userId },
      include: { milestones: true },
    });
    if (!existing) throw new NotFoundException('Goal not found');

    const nextCurrent = input.currentValue ?? existing.currentValue;
    const nextTarget = input.targetValue ?? existing.targetValue;
    const pct = computeGoalPercentage({
      startValue: existing.startValue,
      currentValue: nextCurrent,
      targetValue: nextTarget,
      milestones: existing.milestones,
    });

    const nextStatus =
      input.status ?? (pct >= 100 ? 'COMPLETED' : existing.status === 'COMPLETED' ? 'ACTIVE' : existing.status);

    const updated = await this.prisma.goal.update({
      where: { id },
      data: {
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.category !== undefined ? { category: input.category } : {}),
        ...(input.currentValue !== undefined ? { currentValue: input.currentValue } : {}),
        ...(input.targetValue !== undefined ? { targetValue: input.targetValue } : {}),
        status: nextStatus,
      },
      include: { milestones: true },
    });
    return this.serializeGoal(updated);
  }

  async toggleMilestone(userId: string, milestoneId: string) {
    const milestone = await this.prisma.goalMilestone.findFirst({
      where: { id: milestoneId, goal: { userId } },
    });
    if (!milestone) throw new NotFoundException('Milestone not found');
    return this.prisma.goalMilestone.update({
      where: { id: milestoneId },
      data: { isCompleted: !milestone.isCompleted },
    });
  }

  async deleteGoal(userId: string, id: string) {
    const existing = await this.prisma.goal.findFirst({ where: { id, userId } });
    if (!existing) throw new NotFoundException('Goal not found');
    await this.prisma.goal.delete({ where: { id } });
    return { deleted: true, id };
  }
}

@ApiTags('goals')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('goals')
export class GoalsController {
  constructor(private readonly goalsService: GoalsService) {}

  @Get()
  listGoals(@CurrentUser() user: AuthUser) {
    return this.goalsService.listGoals(user.id);
  }

  @Post()
  createGoal(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(createGoalSchema)) body: z.infer<typeof createGoalSchema>,
  ) {
    return this.goalsService.createGoal(user.id, body);
  }

  @Patch(':id')
  updateGoal(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateGoalSchema)) body: z.infer<typeof updateGoalSchema>,
  ) {
    return this.goalsService.updateGoal(user.id, id, body);
  }

  @Patch('milestones/:milestoneId/toggle')
  toggleMilestone(@CurrentUser() user: AuthUser, @Param('milestoneId') milestoneId: string) {
    return this.goalsService.toggleMilestone(user.id, milestoneId);
  }

  @Delete(':id')
  deleteGoal(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.goalsService.deleteGoal(user.id, id);
  }
}

@Module({
  controllers: [GoalsController],
  providers: [GoalsService],
  exports: [GoalsService],
})
export class GoalsModule {}

