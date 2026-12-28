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
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  createActivityLogSchema,
  createProgressPhotoSchema,
  createWeightLogSchema,
  healthConnectSyncSchema,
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

@Injectable()
export class HealthService {
  constructor(private readonly prisma: PrismaService) {}

  async getWeightHistory(userId: string, limit = 30) {
    const logs = await this.prisma.weightLog.findMany({
      where: { userId },
      orderBy: { measuredAt: 'desc' },
      take: limit,
    });
    const recent7 = logs.slice(0, 7);
    const rolling7DayAvgKg =
      recent7.length > 0
        ? Number((recent7.reduce((s, x) => s + x.weightKg, 0) / recent7.length).toFixed(2))
        : 0;

    return {
      rolling7DayAvgKg,
      logs: logs
        .slice()
        .reverse()
        .map((l) => ({
          id: l.id,
          weightKg: l.weightKg,
          waistCm: l.waistCm,
          measuredAt: l.measuredAt.toISOString(),
          source: l.source,
          notes: l.notes,
        })),
    };
  }

  async logWeight(userId: string, input: z.infer<typeof createWeightLogSchema>) {
    const measuredAt = input.measuredAt ? new Date(input.measuredAt) : new Date();
    const created = await this.prisma.weightLog.create({
      data: {
        userId,
        weightKg: input.weightKg,
        waistCm: input.waistCm,
        measuredAt,
        notes: input.notes,
        source: 'MANUAL',
      },
    });

    await this.prisma.userProfile.updateMany({
      where: { userId },
      data: { currentWeightKg: input.weightKg },
    });

    return {
      id: created.id,
      weightKg: created.weightKg,
      waistCm: created.waistCm,
      measuredAt: created.measuredAt.toISOString(),
      source: created.source,
      notes: created.notes,
    };
  }

  async deleteWeight(userId: string, id: string) {
    const existing = await this.prisma.weightLog.findFirst({ where: { id, userId } });
    if (!existing) throw new NotFoundException('Weight log not found');
    await this.prisma.weightLog.delete({ where: { id } });
    return { deleted: true, id };
  }

  async listProgressPhotos(userId: string) {
    const photos = await this.prisma.progressPhoto.findMany({
      where: { userId },
      orderBy: { takenAt: 'desc' },
      take: 24,
    });
    return photos.map((p) => ({
      id: p.id,
      imageUrl: p.imageUrl,
      weightKg: p.weightKg,
      caption: p.caption,
      takenAt: p.takenAt.toISOString(),
    }));
  }

  async addProgressPhoto(userId: string, input: z.infer<typeof createProgressPhotoSchema>) {
    const photo = await this.prisma.progressPhoto.create({
      data: {
        userId,
        imageUrl: input.imageUrl,
        weightKg: input.weightKg,
        caption: input.caption,
        takenAt: input.takenAt ? new Date(input.takenAt) : new Date(),
      },
    });
    return {
      id: photo.id,
      imageUrl: photo.imageUrl,
      weightKg: photo.weightKg,
      caption: photo.caption,
      takenAt: photo.takenAt.toISOString(),
    };
  }

  async deleteProgressPhoto(userId: string, id: string) {
    const existing = await this.prisma.progressPhoto.findFirst({ where: { id, userId } });
    if (!existing) throw new NotFoundException('Photo not found');
    await this.prisma.progressPhoto.delete({ where: { id } });
    return { deleted: true, id };
  }

  async getDailyActivity(userId: string, date?: string) {
    const { start, end, dayKey } = getDayBounds(date);
    const todayLogs = await this.prisma.activityLog.findMany({
      where: { userId, recordedAt: { gte: start, lt: end } },
      orderBy: { recordedAt: 'desc' },
    });

    const sevenDaysAgo = new Date(start.getTime() - 6 * 86400000);
    const weekLogs = await this.prisma.activityLog.findMany({
      where: { userId, recordedAt: { gte: sevenDaysAgo, lt: end } },
      orderBy: { recordedAt: 'asc' },
    });

    const totals = todayLogs.reduce(
      (acc, l) => ({
        steps: acc.steps + l.steps,
        distanceMeters: acc.distanceMeters + l.distanceMeters,
        activeCalories: acc.activeCalories + l.activeCalories,
        sleepMinutes: acc.sleepMinutes + (l.sleepMinutes ?? 0),
      }),
      { steps: 0, distanceMeters: 0, activeCalories: 0, sleepMinutes: 0 },
    );

    return {
      date: dayKey,
      totals: {
        steps: totals.steps,
        distanceMeters: Math.round(totals.distanceMeters),
        activeCalories: Math.round(totals.activeCalories),
        sleepMinutes: totals.sleepMinutes,
      },
      todayLogs: todayLogs.map((l) => ({
        id: l.id,
        steps: l.steps,
        distanceMeters: l.distanceMeters,
        activeCalories: l.activeCalories,
        sleepMinutes: l.sleepMinutes,
        recordedAt: l.recordedAt.toISOString(),
        source: l.source,
        externalRecordId: l.externalRecordId,
      })),
      weeklySeries: weekLogs.map((l) => ({
        date: l.recordedAt.toISOString().slice(0, 10),
        steps: l.steps,
        activeCalories: Math.round(l.activeCalories),
        sleepMinutes: l.sleepMinutes ?? 0,
      })),
    };
  }

  async logActivity(userId: string, input: z.infer<typeof createActivityLogSchema>) {
    const steps = input.steps;
    const distanceMeters = input.distanceMeters || Math.round(steps * 0.74);
    const activeCalories = input.activeCalories || Math.round(steps * 0.045);

    return this.prisma.activityLog.create({
      data: {
        userId,
        steps,
        distanceMeters,
        activeCalories,
        sleepMinutes: input.sleepMinutes,
        recordedAt: input.recordedAt ? new Date(input.recordedAt) : new Date(),
        source: input.source,
      },
    });
  }

  /**
   * Deduplicated sync endpoint for Android Health Connect / Samsung Health & CSV/JSON Imports.
   */
  async syncHealthConnect(userId: string, input: z.infer<typeof healthConnectSyncSchema>) {
    let inserted = 0;
    let skipped = 0;
    const now = new Date();

    for (const rec of input.records) {
      const existing = await this.prisma.activityLog.findUnique({
        where: {
          userId_source_externalRecordId: {
            userId,
            source: rec.source,
            externalRecordId: rec.externalRecordId,
          },
        },
      });

      if (existing) {
        skipped++;
        continue;
      }

      await this.prisma.activityLog.create({
        data: {
          userId,
          steps: rec.steps,
          distanceMeters: rec.distanceMeters || Math.round(rec.steps * 0.74),
          activeCalories: rec.activeCalories || Math.round(rec.steps * 0.045),
          sleepMinutes: rec.sleepMinutes,
          recordedAt: new Date(rec.recordedAt),
          source: rec.source,
          externalRecordId: rec.externalRecordId,
          syncedAt: now,
        },
      });

      if (rec.weightKg) {
        await this.prisma.weightLog.create({
          data: {
            userId,
            weightKg: rec.weightKg,
            measuredAt: new Date(rec.recordedAt),
            source: rec.source,
          },
        });
      }
      inserted++;
    }

    await this.prisma.deviceConnection.upsert({
      where: {
        userId_provider_deviceName: {
          userId,
          provider: 'HEALTH_CONNECT',
          deviceName: input.deviceName,
        },
      },
      update: { isConnected: true, lastSyncedAt: now },
      create: {
        userId,
        provider: 'HEALTH_CONNECT',
        deviceName: input.deviceName,
        isConnected: true,
        lastSyncedAt: now,
      },
    });

    await this.prisma.healthSyncLog.create({
      data: {
        userId,
        provider: 'HEALTH_CONNECT',
        recordsReceived: input.records.length,
        recordsInserted: inserted,
        recordsSkipped: skipped,
        status: 'SUCCESS',
      },
    });

    return {
      status: 'SUCCESS',
      recordsReceived: input.records.length,
      recordsInserted: inserted,
      recordsSkipped: skipped,
      syncedAt: now.toISOString(),
    };
  }
}

@ApiTags('health')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller()
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Get('weight-logs')
  getWeightHistory(@CurrentUser() user: AuthUser, @Query('limit') limit?: string) {
    return this.healthService.getWeightHistory(user.id, limit ? Number(limit) : 30);
  }

  @Post('weight-logs')
  logWeight(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(createWeightLogSchema)) body: z.infer<typeof createWeightLogSchema>,
  ) {
    return this.healthService.logWeight(user.id, body);
  }

  @Delete('weight-logs/:id')
  deleteWeight(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.healthService.deleteWeight(user.id, id);
  }

  @Get('progress-photos')
  listPhotos(@CurrentUser() user: AuthUser) {
    return this.healthService.listProgressPhotos(user.id);
  }

  @Post('progress-photos')
  addPhoto(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(createProgressPhotoSchema))
    body: z.infer<typeof createProgressPhotoSchema>,
  ) {
    return this.healthService.addProgressPhoto(user.id, body);
  }

  @Delete('progress-photos/:id')
  deletePhoto(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.healthService.deleteProgressPhoto(user.id, id);
  }

  @Get('activity/daily')
  getDailyActivity(@CurrentUser() user: AuthUser, @Query('date') date?: string) {
    return this.healthService.getDailyActivity(user.id, date);
  }

  @Post('activity-logs')
  logActivity(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(createActivityLogSchema)) body: z.infer<typeof createActivityLogSchema>,
  ) {
    return this.healthService.logActivity(user.id, body);
  }

  @Post('integrations/health-connect/sync')
  syncHealthConnect(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(healthConnectSyncSchema)) body: z.infer<typeof healthConnectSyncSchema>,
  ) {
    return this.healthService.syncHealthConnect(user.id, body);
  }
}

@Module({
  controllers: [HealthController],
  providers: [HealthService],
  exports: [HealthService],
})
export class HealthModule {}
