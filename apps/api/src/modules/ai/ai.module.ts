import { Body, Controller, Get, Injectable, Module, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AiChatResponseDto } from '@myday/types';
import { aiChatSchema } from '@myday/validators';
import { z } from 'zod';
import { AuthUser, CurrentUser, JwtAuthGuard, ZodValidationPipe } from '../../common/common';
import { PrismaService } from '../../prisma/prisma.module';
import { DashboardModule, DashboardService } from '../dashboard/dashboard.module';
import { GoalsModule } from '../goals/goals.module';
import { HealthModule, HealthService } from '../health/health.module';
import { HydrationModule } from '../hydration/hydration.module';
import { NutritionModule } from '../nutrition/nutrition.module';
import { ProductivityModule } from '../productivity/productivity.module';
import { AiAdaptersService } from './ai.adapters';
import { AiToolsExecutor } from './ai.tools';
import { detectSafetyWarning } from './ai.types';

@Injectable()
export class AiService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly adapters: AiAdaptersService,
    private readonly dashboard: DashboardService,
    private readonly health: HealthService,
  ) {}

  async chat(userId: string, input: z.infer<typeof aiChatSchema>): Promise<AiChatResponseDto> {
    let conversation = input.conversationId
      ? await this.prisma.aiConversation.findFirst({
          where: { id: input.conversationId, userId },
          include: { messages: { orderBy: { createdAt: 'asc' }, take: 20 } },
        })
      : null;

    if (!conversation) {
      conversation = await this.prisma.aiConversation.create({
        data: { userId, title: input.message.slice(0, 60) },
        include: { messages: true },
      });
    }

    const profile = await this.prisma.userProfile.findUnique({ where: { userId } });
    const locale = input.locale ?? (profile?.locale === 'en' ? 'en' : 'ar');

    // Guardrail: Sensitive/destructive actions require explicit confirmation chip
    const isDestructiveRequest =
      /(delete all|clear logs|reset data|امسح كل|احذف السجلات|تصفير السجلات)/i.test(input.message);

    if (isDestructiveRequest && !input.confirmAction) {
      const reply =
        locale === 'ar'
          ? 'الإجراء ده هيحذف سجلات بياناتك اليومية. لو متأكد فعلاً، اضغط على زر التأكيد تحت الرسالة.'
          : 'This action will clear your personal logs. Click the confirmation button below if you want to proceed.';

      await this.prisma.aiMessage.createMany({
        data: [
          { conversationId: conversation.id, role: 'USER', content: input.message },
          { conversationId: conversation.id, role: 'ASSISTANT', content: reply },
        ],
      });

      return {
        conversationId: conversation.id,
        providerUsed: 'safety-guardrail',
        reply,
        executedTools: [],
        pendingConfirmation: {
          action: 'CLEAR_LOGS',
          label: locale === 'ar' ? 'تأكيد مسح السجلات' : 'Confirm Clear Logs',
          promptToConfirm: input.message,
        },
      };
    }

    await this.prisma.aiMessage.create({
      data: {
        conversationId: conversation.id,
        role: 'USER',
        content: input.message,
      },
    });

    const history = conversation.messages
      .filter((m) => m.role === 'USER' || m.role === 'ASSISTANT')
      .map((m) => ({
        role: m.role as 'USER' | 'ASSISTANT',
        content: m.content,
      }));

    const result = await this.adapters.runConversationTurn({
      userId,
      message: input.message,
      locale,
      history,
    });

    const summary = await this.dashboard.getTodaySummary(userId);
    const warning = detectSafetyWarning(input.message, summary.nutrition.calories, locale);
    const finalReply = warning ? `${result.reply}\n\n${warning}` : result.reply;

    await this.prisma.aiMessage.create({
      data: {
        conversationId: conversation.id,
        role: 'ASSISTANT',
        content: finalReply,
        toolCallsJson: result.executedTools.map((t) => ({ name: t.name, summary: t.summary, ok: t.ok })),
      },
    });

    return {
      conversationId: conversation.id,
      providerUsed: result.providerUsed,
      reply: finalReply,
      executedTools: result.executedTools.map((t) => ({
        name: t.name,
        summary: t.summary,
        ok: t.ok,
      })),
      warning,
    };
  }

  async generateFreshInsight(userId: string) {
    const [summary, activity, weight] = await Promise.all([
      this.dashboard.getTodaySummary(userId),
      this.health.getDailyActivity(userId),
      this.health.getWeightHistory(userId, 14),
    ]);

    const locale = summary.profile.locale;
    const avgSteps =
      activity.weeklySeries.length > 0
        ? Math.round(
            activity.weeklySeries.reduce((s, d) => s + d.steps, 0) / activity.weeklySeries.length,
          )
        : 0;

    const avgSleepHours =
      activity.weeklySeries.length > 0
        ? Number(
            (
              activity.weeklySeries.reduce((s, d) => s + (d.sleepMinutes || 0), 0) /
              activity.weeklySeries.length /
              60
            ).toFixed(1),
          )
        : 0;

    const proteinRatio = Math.round(
      (summary.nutrition.proteinGrams / Math.max(1, summary.targets.proteinGrams)) * 100,
    );

    const text =
      locale === 'ar'
        ? `تحليل مباشر لبياناتك: متوسط خطوات الأسبوع ${avgSteps.toLocaleString()} خطوة/يوم، متوسط النوم ${avgSleepHours} ساعة، ومتوسط وزن 7 أيام ${weight.rolling7DayAvgKg} كجم. تغطية البروتين اليوم ${proteinRatio}% (${summary.nutrition.proteinGrams}g / ${summary.targets.proteinGrams}g). ${
            summary.nutrition.underEatingWarning
              ? 'انتبه: سعرات اليوم منخفضة جداً عن الحد الآمن، أضف وجبة مغذية.'
              : 'استمر على وتيرة متوازنة بدون حرمان قاسي.'
          }`
        : `Live analysis: 7-day avg steps ${avgSteps.toLocaleString()}/day, avg sleep ${avgSleepHours}h, 7-day rolling weight ${weight.rolling7DayAvgKg} kg. Today's protein coverage is ${proteinRatio}% (${summary.nutrition.proteinGrams}g/${summary.targets.proteinGrams}g).`;

    return this.prisma.aiInsight.create({
      data: {
        userId,
        category: 'Daily',
        summary: text,
      },
    });
  }

  async listConversations(userId: string) {
    return this.prisma.aiConversation.findMany({
      where: { userId },
      orderBy: { updatedAt: 'desc' },
      take: 15,
      include: {
        messages: {
          orderBy: { createdAt: 'asc' },
        },
      },
    });
  }

  async listInsights(userId: string) {
    return this.prisma.aiInsight.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 10,
    });
  }
}

@ApiTags('ai')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('ai')
export class AiController {
  constructor(private readonly aiService: AiService) {}

  @Post('chat')
  chat(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(aiChatSchema)) body: z.infer<typeof aiChatSchema>,
  ) {
    return this.aiService.chat(user.id, body);
  }

  @Post('insights/generate')
  generateInsight(@CurrentUser() user: AuthUser) {
    return this.aiService.generateFreshInsight(user.id);
  }

  @Get('conversations')
  listConversations(@CurrentUser() user: AuthUser) {
    return this.aiService.listConversations(user.id);
  }

  @Get('insights')
  listInsights(@CurrentUser() user: AuthUser) {
    return this.aiService.listInsights(user.id);
  }
}

@Module({
  imports: [
    DashboardModule,
    NutritionModule,
    HydrationModule,
    HealthModule,
    ProductivityModule,
    GoalsModule,
  ],
  controllers: [AiController],
  providers: [AiToolsExecutor, AiAdaptersService, AiService],
  exports: [AiService],
})
export class AiModule {}
