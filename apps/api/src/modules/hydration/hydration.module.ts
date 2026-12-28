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
import { createWaterLogSchema } from '@myday/validators';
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
export class HydrationService {
  constructor(private readonly prisma: PrismaService) {}

  async getDailyWater(userId: string, date?: string) {
    const { start, end, dayKey } = getDayBounds(date);
    const logs = await this.prisma.waterLog.findMany({
      where: { userId, consumedAt: { gte: start, lt: end } },
      orderBy: { consumedAt: 'desc' },
    });
    const profile = await this.prisma.userProfile.findUnique({ where: { userId } });
    const totalMl = logs.reduce((sum, l) => sum + l.amountMl, 0);

    return {
      date: dayKey,
      totalMl,
      targetMl: profile?.dailyWaterTargetMl ?? 3000,
      logs: logs.map((l) => ({
        id: l.id,
        amountMl: l.amountMl,
        consumedAt: l.consumedAt.toISOString(),
      })),
    };
  }

  async logWater(userId: string, input: z.infer<typeof createWaterLogSchema>) {
    const created = await this.prisma.waterLog.create({
      data: {
        userId,
        amountMl: input.amountMl,
        consumedAt: input.consumedAt ? new Date(input.consumedAt) : new Date(),
      },
    });
    return {
      id: created.id,
      amountMl: created.amountMl,
      consumedAt: created.consumedAt.toISOString(),
    };
  }

  async deleteWaterLog(userId: string, id: string) {
    const existing = await this.prisma.waterLog.findFirst({ where: { id, userId } });
    if (!existing) throw new NotFoundException('Water log not found');
    await this.prisma.waterLog.delete({ where: { id } });
    return { deleted: true, id };
  }
}

@ApiTags('hydration')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('water-logs')
export class HydrationController {
  constructor(private readonly hydrationService: HydrationService) {}

  @Get()
  getDaily(@CurrentUser() user: AuthUser, @Query('date') date?: string) {
    return this.hydrationService.getDailyWater(user.id, date);
  }

  @Post()
  logWater(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(createWaterLogSchema)) body: z.infer<typeof createWaterLogSchema>,
  ) {
    return this.hydrationService.logWater(user.id, body);
  }

  @Delete(':id')
  deleteWater(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.hydrationService.deleteWaterLog(user.id, id);
  }
}

@Module({
  controllers: [HydrationController],
  providers: [HydrationService],
  exports: [HydrationService],
})
export class HydrationModule {}

