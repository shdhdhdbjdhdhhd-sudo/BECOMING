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
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { createMoneyTransactionSchema, updateBudgetSchema } from '@myday/validators';
import { z } from 'zod';
import {
  AuthUser,
  CurrentUser,
  getDayBounds,
  JwtAuthGuard,
  ZodValidationPipe,
} from '../../common/common';
import { PrismaService } from '../../prisma/prisma.module';

@Injectable()
export class MoneyService {
  constructor(private readonly prisma: PrismaService) {}

  async getSummary(
    userId: string,
    range: 'day' | 'week' | 'month' = 'month',
    dateInput?: string,
  ) {
    const { dayKey } = getDayBounds(dateInput);
    const monthPrefix = dayKey.slice(0, 7); // YYYY-MM

    const baseDate = new Date(`${dayKey}T00:00:00.000Z`);
    const weekStartDate = new Date(baseDate.getTime() - 6 * 86400000).toISOString().slice(0, 10);

    const [profile, monthTxs] = await Promise.all([
      this.prisma.userProfile.findUnique({
        where: { userId },
        select: { monthlyBudget: true },
      }),
      this.prisma.moneyTransaction.findMany({
        where: {
          userId,
          dayKey: { gte: `${monthPrefix}-01`, lte: `${monthPrefix}-31` },
        },
        orderBy: [{ dayKey: 'desc' }, { createdAt: 'desc' }],
      }),
    ]);

    const todayExpense = monthTxs
      .filter((t) => t.type === 'EXPENSE' && t.dayKey === dayKey)
      .reduce((acc, t) => acc + t.amount, 0);

    const weekExpense = monthTxs
      .filter((t) => t.type === 'EXPENSE' && t.dayKey >= weekStartDate && t.dayKey <= dayKey)
      .reduce((acc, t) => acc + t.amount, 0);

    const monthExpense = monthTxs
      .filter((t) => t.type === 'EXPENSE')
      .reduce((acc, t) => acc + t.amount, 0);

    const monthIncome = monthTxs
      .filter((t) => t.type === 'INCOME')
      .reduce((acc, t) => acc + t.amount, 0);

    const filteredTxs =
      range === 'day'
        ? monthTxs.filter((t) => t.dayKey === dayKey)
        : range === 'week'
          ? monthTxs.filter((t) => t.dayKey >= weekStartDate && t.dayKey <= dayKey)
          : monthTxs;

    const categoryMap = new Map<string, number>();
    for (const tx of filteredTxs) {
      if (tx.type !== 'EXPENSE') continue;
      categoryMap.set(tx.category, (categoryMap.get(tx.category) ?? 0) + tx.amount);
    }

    const byCategory = Array.from(categoryMap.entries())
      .map(([category, total]) => ({ category, total: Number(total.toFixed(2)) }))
      .sort((a, b) => b.total - a.total);

    const monthlyBudget = profile?.monthlyBudget ?? 0;
    const budgetUsedPercent =
      monthlyBudget > 0 ? Math.min(100, Math.round((monthExpense / monthlyBudget) * 100)) : 0;

    return {
      todayExpense: Number(todayExpense.toFixed(2)),
      weekExpense: Number(weekExpense.toFixed(2)),
      monthExpense: Number(monthExpense.toFixed(2)),
      monthIncome: Number(monthIncome.toFixed(2)),
      monthlyBudget,
      budgetUsedPercent,
      byCategory,
      transactions: filteredTxs.map((t) => ({
        ...t,
        createdAt: t.createdAt.toISOString(),
      })),
    };
  }

  async createTransaction(userId: string, input: z.infer<typeof createMoneyTransactionSchema>) {
    const dayKey = input.dayKey || getDayBounds().dayKey;
    const created = await this.prisma.moneyTransaction.create({
      data: {
        userId,
        type: input.type,
        amount: input.amount,
        category: input.category,
        note: input.note ?? null,
        dayKey,
      },
    });
    return {
      ...created,
      createdAt: created.createdAt.toISOString(),
    };
  }

  async updateBudget(userId: string, monthlyBudget: number) {
    const updated = await this.prisma.userProfile.update({
      where: { userId },
      data: { monthlyBudget },
      select: { monthlyBudget: true },
    });
    return updated;
  }

  async deleteTransaction(userId: string, id: string) {
    const existing = await this.prisma.moneyTransaction.findFirst({ where: { id, userId } });
    if (!existing) throw new NotFoundException('Transaction not found');
    await this.prisma.moneyTransaction.delete({ where: { id } });
    return { deleted: true, id };
  }
}

@ApiTags('money')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('money')
export class MoneyController {
  constructor(private readonly service: MoneyService) {}

  @Get()
  getSummary(
    @CurrentUser() user: AuthUser,
    @Query('range') range?: 'day' | 'week' | 'month',
    @Query('date') date?: string,
  ) {
    return this.service.getSummary(user.id, range || 'month', date);
  }

  @Post()
  createTransaction(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(createMoneyTransactionSchema))
    body: z.infer<typeof createMoneyTransactionSchema>,
  ) {
    return this.service.createTransaction(user.id, body);
  }

  @Patch('budget')
  updateBudget(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(updateBudgetSchema)) body: z.infer<typeof updateBudgetSchema>,
  ) {
    return this.service.updateBudget(user.id, body.monthlyBudget);
  }

  @Delete(':id')
  deleteTransaction(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.service.deleteTransaction(user.id, id);
  }
}

@Module({
  controllers: [MoneyController],
  providers: [MoneyService],
  exports: [MoneyService],
})
export class MoneyModule {}

