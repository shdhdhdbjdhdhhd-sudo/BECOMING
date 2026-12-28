import {
  BadRequestException,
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
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  createBucketItemSchema,
  createHabitSchema,
  createTaskSchema,
  toggleHabitSchema,
  updateBucketItemSchema,
  updateHabitSchema,
  updateTaskSchema,
  upsertJournalSchema,
} from '@myday/validators';
import { z } from 'zod';
import {
  AuthUser,
  CurrentUser,
  getDayBounds,
  JwtAuthGuard,
  ZodValidationPipe,
} from '../../common/common';
import { PrismaService } from '../../prisma/prisma.module';

function getWeekDayKeys(startDateInput?: string): string[] {
  let start: Date;
  if (startDateInput && /^\d{4}-\d{2}-\d{2}$/.test(startDateInput)) {
    start = new Date(`${startDateInput}T00:00:00.000Z`);
  } else {
    const today = new Date();
    const utcDay = today.getUTCDay(); // 0=Sun .. 6=Sat
    const diffFromSat = (utcDay + 1) % 7; // Saturday = start of week in Egypt
    start = new Date(
      Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - diffFromSat),
    );
  }
  const keys: string[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(start.getTime() + i * 86400000);
    keys.push(d.toISOString().slice(0, 10));
  }
  return keys;
}

@Injectable()
export class ProductivityService {
  constructor(private readonly prisma: PrismaService) {}

  async listTasks(userId: string) {
    const tasks = await this.prisma.task.findMany({
      where: { userId },
      orderBy: [{ completedAt: 'asc' }, { priority: 'asc' }, { createdAt: 'desc' }],
    });
    return tasks.map((t) => ({
      id: t.id,
      title: t.title,
      description: t.description,
      priority: t.priority,
      dueDate: t.dueDate ? t.dueDate.toISOString() : null,
      completedAt: t.completedAt ? t.completedAt.toISOString() : null,
      category: t.category,
    }));
  }

  async createTask(userId: string, input: z.infer<typeof createTaskSchema>) {
    const task = await this.prisma.task.create({
      data: {
        userId,
        title: input.title,
        description: input.description,
        priority: input.priority,
        dueDate: input.dueDate ? new Date(input.dueDate) : new Date(),
        category: input.category ?? 'Personal',
      },
    });
    return {
      ...task,
      dueDate: task.dueDate ? task.dueDate.toISOString() : null,
      completedAt: null,
    };
  }

  async updateTask(userId: string, taskId: string, input: z.infer<typeof updateTaskSchema>) {
    const existing = await this.prisma.task.findFirst({ where: { id: taskId, userId } });
    if (!existing) throw new NotFoundException('Task not found');

    const updated = await this.prisma.task.update({
      where: { id: taskId },
      data: {
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.priority !== undefined ? { priority: input.priority } : {}),
        ...(input.category !== undefined ? { category: input.category } : {}),
        ...(input.dueDate !== undefined
          ? { dueDate: input.dueDate ? new Date(input.dueDate) : null }
          : {}),
        ...(input.completed !== undefined
          ? { completedAt: input.completed ? new Date() : null }
          : {}),
      },
    });

    return {
      ...updated,
      dueDate: updated.dueDate ? updated.dueDate.toISOString() : null,
      completedAt: updated.completedAt ? updated.completedAt.toISOString() : null,
    };
  }

  async deleteTask(userId: string, taskId: string) {
    const existing = await this.prisma.task.findFirst({ where: { id: taskId, userId } });
    if (!existing) throw new NotFoundException('Task not found');
    await this.prisma.task.delete({ where: { id: taskId } });
    return { deleted: true, id: taskId };
  }

  async listHabits(userId: string) {
    const { dayKey } = getDayBounds();
    const habits = await this.prisma.habit.findMany({
      where: { userId, isActive: true },
      include: {
        logs: {
          orderBy: { loggedAt: 'desc' },
          take: 60,
        },
      },
      orderBy: { createdAt: 'asc' },
    });

    return habits.map((habit) => {
      const todayCount = habit.logs.filter((l) => l.dayKey === dayKey).length;
      const uniqueDays = new Set(habit.logs.map((l) => l.dayKey));
      return {
        id: habit.id,
        name: habit.name,
        nameAr: habit.nameAr,
        frequency: habit.frequency,
        targetPerDay: habit.targetPerDay,
        completedTodayCount: todayCount,
        streakDays: uniqueDays.size,
      };
    });
  }

  async getWeeklyHabits(userId: string, startDate?: string) {
    const dayKeys = getWeekDayKeys(startDate);
    const [habits, logs, journals] = await Promise.all([
      this.listHabits(userId),
      this.prisma.habitLog.findMany({
        where: { userId, dayKey: { in: dayKeys } },
        select: { habitId: true, dayKey: true },
      }),
      this.prisma.dailyJournal.findMany({
        where: { userId, dayKey: { in: dayKeys } },
      }),
    ]);

    const journalByDay = new Map(journals.map((j) => [j.dayKey, j]));
    const activeIds = new Set(habits.map((h) => h.id));

    const days = dayKeys.map((dk) => {
      const doneSet = new Set(
        logs.filter((l) => l.dayKey === dk && activeIds.has(l.habitId)).map((l) => l.habitId),
      );
      const totalHabits = habits.length;
      const completedCount = doneSet.size;
      const percentage = totalHabits > 0 ? Math.round((completedCount / totalHabits) * 100) : 0;
      const journal = journalByDay.get(dk);

      return {
        dayKey: dk,
        completedCount,
        totalHabits,
        percentage,
        completedHabitIds: Array.from(doneSet),
        journal: {
          dayKey: dk,
          mood: journal?.mood ?? null,
          note: journal?.note ?? '',
          updatedAt: journal?.updatedAt.toISOString(),
        },
      };
    });

    return {
      startDate: dayKeys[0],
      endDate: dayKeys[dayKeys.length - 1],
      habits,
      days,
    };
  }

  async createHabit(userId: string, input: z.infer<typeof createHabitSchema>) {
    return this.prisma.habit.create({
      data: {
        userId,
        name: input.name,
        nameAr: input.nameAr ?? input.name,
        frequency: input.frequency,
        targetPerDay: input.targetPerDay,
      },
    });
  }

  async updateHabit(userId: string, habitId: string, input: z.infer<typeof updateHabitSchema>) {
    const existing = await this.prisma.habit.findFirst({ where: { id: habitId, userId } });
    if (!existing) throw new NotFoundException('Habit not found');
    return this.prisma.habit.update({
      where: { id: habitId },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.nameAr !== undefined ? { nameAr: input.nameAr } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      },
    });
  }

  async toggleHabitForDay(userId: string, habitId: string, requestedDayKey?: string) {
    const habit = await this.prisma.habit.findFirst({ where: { id: habitId, userId } });
    if (!habit) throw new NotFoundException('Habit not found');

    const dayKey = requestedDayKey || getDayBounds().dayKey;
    const existingLog = await this.prisma.habitLog.findFirst({
      where: { userId, habitId, dayKey },
    });

    if (existingLog) {
      await this.prisma.habitLog.delete({ where: { id: existingLog.id } });
      return { habitId, dayKey, completed: false, completedToday: false };
    }

    await this.prisma.habitLog.create({
      data: { userId, habitId, dayKey },
    });
    return { habitId, dayKey, completed: true, completedToday: true };
  }

  async deleteHabit(userId: string, habitId: string) {
    const existing = await this.prisma.habit.findFirst({ where: { id: habitId, userId } });
    if (!existing) throw new NotFoundException('Habit not found');
    await this.prisma.habit.delete({ where: { id: habitId } });
    return { deleted: true, id: habitId };
  }

  async upsertJournal(
    userId: string,
    dayKey: string,
    input: z.infer<typeof upsertJournalSchema>,
  ) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dayKey)) {
      throw new BadRequestException('Invalid dayKey format (expected YYYY-MM-DD)');
    }
    const saved = await this.prisma.dailyJournal.upsert({
      where: { userId_dayKey: { userId, dayKey } },
      update: {
        ...(input.mood !== undefined ? { mood: input.mood } : {}),
        note: input.note,
      },
      create: {
        userId,
        dayKey,
        mood: input.mood ?? null,
        note: input.note,
      },
    });
    return {
      dayKey: saved.dayKey,
      mood: saved.mood,
      note: saved.note,
      updatedAt: saved.updatedAt.toISOString(),
    };
  }

  async listBucketItems(userId: string, listType?: string) {
    const items = await this.prisma.bucketItem.findMany({
      where: { userId, ...(listType ? { listType } : {}) },
      orderBy: [{ isDone: 'asc' }, { createdAt: 'desc' }],
    });
    return items.map((i) => ({
      ...i,
      doneAt: i.doneAt ? i.doneAt.toISOString() : null,
      createdAt: i.createdAt.toISOString(),
    }));
  }

  async createBucketItem(userId: string, input: z.infer<typeof createBucketItemSchema>) {
    const created = await this.prisma.bucketItem.create({
      data: {
        userId,
        listType: input.listType,
        title: input.title,
        note: input.note ?? null,
        priceOrCost: input.priceOrCost ?? null,
      },
    });
    return {
      ...created,
      doneAt: null,
      createdAt: created.createdAt.toISOString(),
    };
  }

  async updateBucketItem(
    userId: string,
    id: string,
    input: z.infer<typeof updateBucketItemSchema>,
  ) {
    const existing = await this.prisma.bucketItem.findFirst({ where: { id, userId } });
    if (!existing) throw new NotFoundException('Checklist item not found');
    const updated = await this.prisma.bucketItem.update({
      where: { id },
      data: {
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.note !== undefined ? { note: input.note } : {}),
        ...(input.priceOrCost !== undefined ? { priceOrCost: input.priceOrCost } : {}),
        ...(input.listType !== undefined ? { listType: input.listType } : {}),
        ...(input.isDone !== undefined
          ? { isDone: input.isDone, doneAt: input.isDone ? new Date() : null }
          : {}),
      },
    });
    return {
      ...updated,
      doneAt: updated.doneAt ? updated.doneAt.toISOString() : null,
      createdAt: updated.createdAt.toISOString(),
    };
  }

  async deleteBucketItem(userId: string, id: string) {
    const existing = await this.prisma.bucketItem.findFirst({ where: { id, userId } });
    if (!existing) throw new NotFoundException('Checklist item not found');
    await this.prisma.bucketItem.delete({ where: { id } });
    return { deleted: true, id };
  }
}

@ApiTags('productivity')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller()
export class ProductivityController {
  constructor(private readonly service: ProductivityService) {}

  @Get('tasks')
  listTasks(@CurrentUser() user: AuthUser) {
    return this.service.listTasks(user.id);
  }

  @Post('tasks')
  createTask(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(createTaskSchema)) body: z.infer<typeof createTaskSchema>,
  ) {
    return this.service.createTask(user.id, body);
  }

  @Patch('tasks/:id')
  updateTask(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateTaskSchema)) body: z.infer<typeof updateTaskSchema>,
  ) {
    return this.service.updateTask(user.id, id, body);
  }

  @Delete('tasks/:id')
  deleteTask(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.service.deleteTask(user.id, id);
  }

  @Get('habits')
  listHabits(@CurrentUser() user: AuthUser) {
    return this.service.listHabits(user.id);
  }

  @Get('habits/week')
  getWeeklyHabits(@CurrentUser() user: AuthUser, @Query('startDate') startDate?: string) {
    return this.service.getWeeklyHabits(user.id, startDate);
  }

  @Post('habits')
  createHabit(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(createHabitSchema)) body: z.infer<typeof createHabitSchema>,
  ) {
    return this.service.createHabit(user.id, body);
  }

  @Patch('habits/:id')
  updateHabit(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateHabitSchema)) body: z.infer<typeof updateHabitSchema>,
  ) {
    return this.service.updateHabit(user.id, id, body);
  }

  @Post('habits/:id/toggle')
  toggleHabit(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(toggleHabitSchema)) body: z.infer<typeof toggleHabitSchema>,
  ) {
    return this.service.toggleHabitForDay(user.id, id, body?.dayKey);
  }

  @Delete('habits/:id')
  deleteHabit(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.service.deleteHabit(user.id, id);
  }

  @Put('journal/:dayKey')
  upsertJournal(
    @CurrentUser() user: AuthUser,
    @Param('dayKey') dayKey: string,
    @Body(new ZodValidationPipe(upsertJournalSchema)) body: z.infer<typeof upsertJournalSchema>,
  ) {
    return this.service.upsertJournal(user.id, dayKey, body);
  }

  @Get('lists')
  listBucketItems(@CurrentUser() user: AuthUser, @Query('listType') listType?: string) {
    return this.service.listBucketItems(user.id, listType);
  }

  @Post('lists')
  createBucketItem(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(createBucketItemSchema))
    body: z.infer<typeof createBucketItemSchema>,
  ) {
    return this.service.createBucketItem(user.id, body);
  }

  @Patch('lists/:id')
  updateBucketItem(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateBucketItemSchema))
    body: z.infer<typeof updateBucketItemSchema>,
  ) {
    return this.service.updateBucketItem(user.id, id, body);
  }

  @Delete('lists/:id')
  deleteBucketItem(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.service.deleteBucketItem(user.id, id);
  }
}

@Module({
  controllers: [ProductivityController],
  providers: [ProductivityService],
  exports: [ProductivityService],
})
export class ProductivityModule {}

