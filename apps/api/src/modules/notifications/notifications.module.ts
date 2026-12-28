import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  Injectable,
  Logger,
  Module,
  OnModuleDestroy,
  OnModuleInit,
  Patch,
  Post,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  pushSubscriptionSchema,
  updateNotificationPreferencesSchema,
} from '@myday/validators';
import type * as WebPushModule from 'web-push';
import { z } from 'zod';
import { AuthUser, CurrentUser, JwtAuthGuard, ZodValidationPipe } from '../../common/common';
import { PrismaService } from '../../prisma/prisma.module';

// Preserve native ESM import() in compiled CommonJS output for web-push@4
const importWebPush = new Function('return import("web-push")') as () => Promise<typeof WebPushModule>;

export interface PushPayload {
  title: string;
  body: string;
  url?: string;
}

@Injectable()
export class NotificationsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(NotificationsService.name);
  private vapidReady = false;
  private vapidConfig: { subject: string; publicKey: string; privateKey: string } | null = null;
  private webpushPromise: Promise<typeof WebPushModule> | null = null;
  private scheduler?: NodeJS.Timeout;

  constructor(private readonly prisma: PrismaService) {}

  onModuleInit() {
    const publicKey = process.env.VAPID_PUBLIC_KEY?.trim();
    const privateKey = process.env.VAPID_PRIVATE_KEY?.trim();
    const subject = process.env.VAPID_SUBJECT?.trim() || 'mailto:support@becoming.local';

    if (publicKey && privateKey) {
      this.vapidConfig = { subject, publicKey, privateKey };
      this.vapidReady = true;
      void this.getWebPush()
        .then(() => this.logger.log('Web Push VAPID configured'))
        .catch((err) => {
          this.vapidReady = false;
          this.logger.warn(`Failed to configure VAPID: ${(err as Error).message}`);
        });
    }

    if (process.env.VERCEL !== '1') {
      // Check every 5 minutes for users due a hydration/meal reminder in persistent server mode
      this.scheduler = setInterval(() => {
        this.runScheduledReminders().catch((err) =>
          this.logger.warn(`Reminder tick failed: ${(err as Error).message}`),
        );
      }, 5 * 60 * 1000);
      this.scheduler.unref?.();
    }
  }

  onModuleDestroy() {
    if (this.scheduler) {
      clearInterval(this.scheduler);
      this.scheduler = undefined;
    }
  }

  async subscribe(userId: string, input: z.infer<typeof pushSubscriptionSchema>) {
    await this.prisma.$transaction([
      this.prisma.pushSubscription.upsert({
        where: { endpoint: input.endpoint },
        update: { userId, p256dh: input.keys.p256dh, auth: input.keys.auth },
        create: {
          userId,
          endpoint: input.endpoint,
          p256dh: input.keys.p256dh,
          auth: input.keys.auth,
        },
      }),
      this.prisma.userProfile.updateMany({
        where: { userId },
        data: { remindersEnabled: true },
      }),
    ]);
    return { subscribed: true };
  }

  async unsubscribe(userId: string, endpoint?: string) {
    if (endpoint) {
      await this.prisma.pushSubscription.deleteMany({ where: { userId, endpoint } });
    } else {
      await this.prisma.pushSubscription.deleteMany({ where: { userId } });
    }
    const remaining = await this.prisma.pushSubscription.count({ where: { userId } });
    if (remaining === 0) {
      await this.prisma.userProfile.updateMany({
        where: { userId },
        data: { remindersEnabled: false },
      });
    }
    return { subscribed: remaining > 0, activeSubscriptions: remaining };
  }

  async updatePreferences(
    userId: string,
    input: z.infer<typeof updateNotificationPreferencesSchema>,
  ) {
    const updated = await this.prisma.userProfile.update({
      where: { userId },
      data: {
        ...(input.remindersEnabled !== undefined
          ? { remindersEnabled: input.remindersEnabled }
          : {}),
        ...(input.reminderIntervalM !== undefined
          ? { reminderIntervalM: input.reminderIntervalM }
          : {}),
      },
      select: { remindersEnabled: true, reminderIntervalM: true },
    });
    return updated;
  }

  async getStatus(userId: string) {
    const [count, profile] = await Promise.all([
      this.prisma.pushSubscription.count({ where: { userId } }),
      this.prisma.userProfile.findUnique({
        where: { userId },
        select: { remindersEnabled: true, reminderIntervalM: true, lastRemindedAt: true },
      }),
    ]);
    return {
      vapidConfigured: this.vapidReady,
      publicKey: process.env.VAPID_PUBLIC_KEY?.trim() || null,
      activeSubscriptions: count,
      remindersEnabled: profile?.remindersEnabled ?? false,
      reminderIntervalM: profile?.reminderIntervalM ?? 120,
      lastRemindedAt: profile?.lastRemindedAt ?? null,
    };
  }

  private async getWebPush(): Promise<typeof WebPushModule> {
    if (!this.webpushPromise) {
      this.webpushPromise = importWebPush().then((wp) => {
        if (this.vapidConfig) {
          wp.setVapidDetails(
            this.vapidConfig.subject,
            this.vapidConfig.publicKey,
            this.vapidConfig.privateKey,
          );
        }
        return wp;
      });
    }
    return this.webpushPromise;
  }

  async sendToUser(userId: string, payload: PushPayload) {
    if (!this.vapidReady) {
      return { sent: 0, failed: 0, cleaned: 0, reason: 'VAPID not configured' };
    }
    const webpush = await this.getWebPush();
    const subs = await this.prisma.pushSubscription.findMany({ where: { userId } });
    if (subs.length === 0) {
      return { sent: 0, failed: 0, cleaned: 0, reason: 'No active subscriptions' };
    }

    let sent = 0;
    let failed = 0;
    const staleIds: string[] = [];

    await Promise.all(
      subs.map(async (sub) => {
        try {
          await webpush.sendNotification(
            {
              endpoint: sub.endpoint,
              keys: { p256dh: sub.p256dh, auth: sub.auth },
            },
            JSON.stringify({
              title: payload.title,
              body: payload.body,
              url: payload.url || '/',
            }),
          );
          sent++;
        } catch (err: unknown) {
          failed++;
          const statusCode = (err as { statusCode?: number })?.statusCode;
          if (statusCode === 404 || statusCode === 410) {
            staleIds.push(sub.id);
          } else {
            this.logger.warn(`Push delivery failed (${statusCode ?? 'err'}): ${(err as Error).message}`);
          }
        }
      }),
    );

    if (staleIds.length > 0) {
      await this.prisma.pushSubscription.deleteMany({ where: { id: { in: staleIds } } });
    }

    return { sent, failed, cleaned: staleIds.length };
  }

  async sendTestPush(userId: string) {
    const profile = await this.prisma.userProfile.findUnique({
      where: { userId },
      select: { locale: true },
    });
    const isAr = (profile?.locale ?? 'ar') === 'ar';
    return this.sendToUser(userId, {
      title: isAr ? 'Be Coming — إشعار الخلفية شغال' : 'Be Coming — Background Push Active',
      body: isAr
        ? 'تمام يا بطل! تنبيهات الخلفية شغالة وهتفكرك بشرب المياه والوجبات في مواعيدها.'
        : 'Smart background reminders are active for hydration, meals, and daily steps!',
      url: '/settings',
    });
  }

  async runScheduledReminders() {
    if (!this.vapidReady) return;
    const profiles = await this.prisma.userProfile.findMany({
      where: {
        remindersEnabled: true,
        user: { pushSubscriptions: { some: {} } },
      },
      select: {
        userId: true,
        locale: true,
        timezone: true,
        dailyWaterTargetMl: true,
        reminderIntervalM: true,
        lastRemindedAt: true,
      },
    });

    const now = new Date();
    const startOfDay = new Date(now);
    startOfDay.setUTCHours(0, 0, 0, 0);

    for (const p of profiles) {
      const intervalMs = Math.max(30, p.reminderIntervalM) * 60 * 1000;
      if (p.lastRemindedAt && now.getTime() - p.lastRemindedAt.getTime() < intervalMs) {
        continue;
      }

      // Send only between 09:00 and 23:00 in user's timezone
      const localHour = Number(
        new Intl.DateTimeFormat('en-US', {
          hour: 'numeric',
          hour12: false,
          timeZone: p.timezone || 'Africa/Cairo',
        }).format(now),
      );
      if (localHour < 9 || localHour >= 23) continue;

      const waterAgg = await this.prisma.waterLog.aggregate({
        where: { userId: p.userId, consumedAt: { gte: startOfDay } },
        _sum: { amountMl: true },
      });
      const drunkMl = waterAgg._sum.amountMl ?? 0;
      const remainingMl = Math.max(0, p.dailyWaterTargetMl - drunkMl);
      const isAr = p.locale === 'ar';

      await this.sendToUser(p.userId, {
        title: isAr ? 'تذكير Be Coming الذكي 💧' : 'Be Coming Smart Reminder 💧',
        body:
          remainingMl > 0
            ? isAr
              ? `باقي لك ${remainingMl} مل مياه لتحقيق هدفك النهارده — متنساش تسجل وجباتك!`
              : `${remainingMl} ml left to hit today's hydration target — keep logging your meals!`
            : isAr
              ? 'عاش! حققت هدف المياه النهارده. راجع وجباتك وخطواتك قبل نهاية اليوم.'
              : 'Awesome! You hit today’s water target. Check your meals and steps.',
        url: '/nutrition',
      });

      await this.prisma.userProfile.update({
        where: { userId: p.userId },
        data: { lastRemindedAt: now },
      });
    }
  }
}

@ApiTags('notifications')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly service: NotificationsService) {}

  @Get('status')
  getStatus(@CurrentUser() user: AuthUser) {
    return this.service.getStatus(user.id);
  }

  @Post('subscribe')
  subscribe(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(pushSubscriptionSchema))
    body: z.infer<typeof pushSubscriptionSchema>,
  ) {
    return this.service.subscribe(user.id, body);
  }

  @Delete('subscribe')
  unsubscribe(@CurrentUser() user: AuthUser, @Body('endpoint') endpoint?: string) {
    return this.service.unsubscribe(user.id, endpoint);
  }

  @Patch('preferences')
  updatePreferences(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(updateNotificationPreferencesSchema))
    body: z.infer<typeof updateNotificationPreferencesSchema>,
  ) {
    return this.service.updatePreferences(user.id, body);
  }

  @Post('test')
  sendTest(@CurrentUser() user: AuthUser) {
    return this.service.sendTestPush(user.id);
  }
}

@ApiTags('notifications')
@Controller('notifications/cron')
export class NotificationsCronController {
  constructor(private readonly service: NotificationsService) {}

  @Get()
  async runCron(@Headers('authorization') authHeader?: string) {
    const cronSecret = process.env.CRON_SECRET?.trim();
    if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
      throw new UnauthorizedException('Invalid cron secret');
    }
    await this.service.runScheduledReminders();
    return { ok: true };
  }
}

@Module({
  controllers: [NotificationsController, NotificationsCronController],
  providers: [NotificationsService],
  exports: [NotificationsService],
})
export class NotificationsModule {}

