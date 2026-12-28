import {
  Body,
  Controller,
  Delete,
  Get,
  Injectable,
  Module,
  Patch,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { calculateBodyMetrics } from '@myday/types';
import { updateProfileSchema } from '@myday/validators';
import { z } from 'zod';
import { AuthUser, CurrentUser, JwtAuthGuard, ZodValidationPipe } from '../../common/common';
import { PrismaService } from '../../prisma/prisma.module';

@Injectable()
export class ProfileService {
  constructor(private readonly prisma: PrismaService) {}

  async getProfile(userId: string) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      include: { profile: true },
    });

    const profile =
      user.profile ??
      (await this.prisma.userProfile.create({
        data: { userId },
      }));

    const metrics = calculateBodyMetrics({
      weightKg: profile.currentWeightKg,
      heightCm: profile.heightCm,
      ageYears: profile.ageYears,
      sex: profile.sex,
    });

    return {
      user: { id: user.id, email: user.email, name: user.name },
      profile,
      metrics,
    };
  }

  async updateProfile(userId: string, input: z.infer<typeof updateProfileSchema>) {
    if (input.name) {
      await this.prisma.user.update({
        where: { id: userId },
        data: { name: input.name },
      });
    }

    const { name: _name, ...rawProfileFields } = input as Record<string, unknown>;
    const {
      id: _id,
      userId: _uid,
      role: _role,
      tokenVersion: _tv,
      passwordHash: _ph,
      ...profileFields
    } = rawProfileFields;

    const updated = await this.prisma.userProfile.upsert({
      where: { userId },
      update: profileFields,
      create: { userId, ...profileFields },
    });

    const metrics = calculateBodyMetrics({
      weightKg: updated.currentWeightKg,
      heightCm: updated.heightCm,
      ageYears: updated.ageYears,
      sex: updated.sex,
    });

    return { profile: updated, metrics };
  }

  async exportAllUserData(userId: string) {
    const [
      user,
      meals,
      mealTemplates,
      waterLogs,
      weightLogs,
      activityLogs,
      workoutSessions,
      tasks,
      habits,
      goals,
    ] = await Promise.all([
      this.prisma.user.findUniqueOrThrow({
        where: { id: userId },
        select: { id: true, email: true, name: true, createdAt: true, profile: true },
      }),
      this.prisma.meal.findMany({ where: { userId }, include: { items: true } }),
      this.prisma.mealTemplate.findMany({ where: { userId }, include: { items: true } }),
      this.prisma.waterLog.findMany({ where: { userId } }),
      this.prisma.weightLog.findMany({ where: { userId } }),
      this.prisma.activityLog.findMany({ where: { userId } }),
      this.prisma.workoutSession.findMany({ where: { userId } }),
      this.prisma.task.findMany({ where: { userId } }),
      this.prisma.habit.findMany({ where: { userId }, include: { logs: true } }),
      this.prisma.goal.findMany({ where: { userId }, include: { milestones: true } }),
    ]);

    return {
      exportedAt: new Date().toISOString(),
      user,
      meals,
      mealTemplates,
      waterLogs,
      weightLogs,
      activityLogs,
      workoutSessions,
      tasks,
      habits,
      goals,
    };
  }

  async clearUserLogs(userId: string) {
    await Promise.all([
      this.prisma.meal.deleteMany({ where: { userId } }),
      this.prisma.waterLog.deleteMany({ where: { userId } }),
      this.prisma.weightLog.deleteMany({ where: { userId } }),
      this.prisma.activityLog.deleteMany({ where: { userId } }),
      this.prisma.workoutSession.deleteMany({ where: { userId } }),
      this.prisma.progressPhoto.deleteMany({ where: { userId } }),
      this.prisma.task.deleteMany({ where: { userId } }),
      this.prisma.habitLog.deleteMany({ where: { userId } }),
      this.prisma.aiConversation.deleteMany({ where: { userId } }),
    ]);
    return { cleared: true };
  }
}

@ApiTags('profile')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('profile')
export class ProfileController {
  constructor(private readonly profileService: ProfileService) {}

  @Get()
  getProfile(@CurrentUser() user: AuthUser) {
    return this.profileService.getProfile(user.id);
  }

  @Patch()
  updateProfile(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(updateProfileSchema)) body: z.infer<typeof updateProfileSchema>,
  ) {
    return this.profileService.updateProfile(user.id, body);
  }

  @Get('export')
  exportData(@CurrentUser() user: AuthUser) {
    return this.profileService.exportAllUserData(user.id);
  }

  @Delete('logs')
  clearLogs(@CurrentUser() user: AuthUser) {
    return this.profileService.clearUserLogs(user.id);
  }
}

@Module({
  controllers: [ProfileController],
  providers: [ProfileService],
  exports: [ProfileService],
})
export class ProfileModule {}

