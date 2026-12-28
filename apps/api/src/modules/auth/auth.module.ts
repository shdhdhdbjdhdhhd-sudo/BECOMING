import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Injectable,
  Logger,
  Module,
  Post,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { calculateBodyMetrics } from '@myday/types';
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
} from '@myday/validators';
import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'crypto';
import * as nodemailer from 'nodemailer';
import type { Request, Response } from 'express';
import { z } from 'zod';
import {
  AuthUser,
  CurrentUser,
  getJwtSecret,
  JwtAuthGuard,
  ZodValidationPipe,
} from '../../common/common';
import { PrismaService } from '../../prisma/prisma.module';

const REFRESH_COOKIE_NAME = 'becoming_refresh_token';

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const derived = scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(':');
  if (!salt || !hash) return false;
  const derived = scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, 'hex');
  if (derived.length !== expected.length) return false;
  return timingSafeEqual(derived, expected);
}

export function hashResetToken(rawToken: string): string {
  return createHash('sha256').update(rawToken).digest('hex');
}

export function isDemoLoginEnabled(): boolean {
  return process.env.ENABLE_DEMO_LOGIN === 'true';
}

function parseCookie(cookieHeader: string | undefined, name: string): string | undefined {
  if (!cookieHeader) return undefined;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const [k, ...rest] = part.trim().split('=');
    if (k === name) return decodeURIComponent(rest.join('='));
  }
  return undefined;
}

const deleteAccountSchema = z.object({
  password: z.string().min(1),
});

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  async register(input: z.infer<typeof registerSchema>) {
    const email = input.email.toLowerCase().trim();
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new ConflictException('Email is already registered');
    }

    const heightCm = input.heightCm ?? 175;
    const ageYears = input.ageYears ?? 25;
    const sex = input.sex ?? 'MALE';
    const currentWeightKg = input.currentWeightKg ?? 85;
    const targetWeightKg = input.targetWeightKg ?? Math.max(55, Math.round(currentWeightKg * 0.85));
    const milestoneWeightKg = Number(((currentWeightKg + targetWeightKg) / 2).toFixed(1));

    const metrics = calculateBodyMetrics({
      weightKg: currentWeightKg,
      heightCm,
      ageYears,
      sex,
    });

    const user = await this.prisma.user.create({
      data: {
        email,
        name: input.name.trim(),
        passwordHash: hashPassword(input.password),
        profile: {
          create: {
            heightCm,
            ageYears,
            sex,
            startWeightKg: currentWeightKg,
            currentWeightKg,
            milestoneWeightKg,
            targetWeightKg,
            dailyCalorieTarget: metrics.macros.calories,
            dailyProteinTarget: metrics.macros.proteinGrams,
            dailyCarbsTarget: metrics.macros.carbsGrams,
            dailyFatTarget: metrics.macros.fatGrams,
            dailyWaterTargetMl: metrics.macros.waterMl,
            dailyStepsTarget: metrics.macros.stepsTarget,
            timezone: 'Africa/Cairo',
            locale: 'ar',
          },
        },
        weightLogs: {
          create: {
            weightKg: currentWeightKg,
            source: 'MANUAL',
            notes: 'Initial baseline weight',
          },
        },
        ...(targetWeightKg !== currentWeightKg
          ? {
              goals: {
                create: {
                  title: `Target Weight -> ${targetWeightKg} kg`,
                  category: 'Weight',
                  startValue: currentWeightKg,
                  currentValue: currentWeightKg,
                  targetValue: targetWeightKg,
                  unit: 'kg',
                  milestones: {
                    create: [
                      {
                        title: `Checkpoint (${milestoneWeightKg} kg)`,
                        targetValue: milestoneWeightKg,
                      },
                      { title: `Final Goal (${targetWeightKg} kg)`, targetValue: targetWeightKg },
                    ],
                  },
                },
              },
            }
          : {}),
        habits: {
          create: [
            {
              name: 'Hit Daily Water Target',
              nameAr: 'شرب احتياج المياه اليومي',
              frequency: 'DAILY',
              targetPerDay: 1,
            },
            {
              name: 'Hit Protein Target',
              nameAr: 'تحقيق هدف البروتين',
              frequency: 'DAILY',
              targetPerDay: 1,
            },
            {
              name: 'Consistent Sleep Window',
              nameAr: 'انتظام النوم',
              frequency: 'DAILY',
              targetPerDay: 1,
            },
          ],
        },
        aiInsights: {
          create: {
            category: 'Daily',
            summary: `BMR ${metrics.bmr} kcal/day · Suggested intake ${metrics.recommendedCalories} kcal with ${metrics.macros.proteinGrams}g protein. Stay consistent and avoid under-eating below ${metrics.minimumSafeCalories} kcal.`,
          },
        },
      },
    });

    return this.issueTokenPair(user.id, user.email, user.name, user.tokenVersion);
  }

  async login(input: z.infer<typeof loginSchema>) {
    const email = input.email.toLowerCase().trim();
    const user = await this.prisma.user.findUnique({
      where: { email },
    });
    if (!user || !verifyPassword(input.password, user.passwordHash)) {
      throw new UnauthorizedException('Invalid email or password');
    }
    return this.issueTokenPair(user.id, user.email, user.name, user.tokenVersion);
  }

  async demoLogin() {
    if (!isDemoLoginEnabled()) {
      throw new ForbiddenException('Demo login is disabled');
    }
    const user = await this.prisma.user.findUnique({
      where: { email: 'sayed@myday.local' },
    });
    if (!user) {
      throw new UnauthorizedException('Seeded user not found.');
    }
    return this.issueTokenPair(user.id, user.email, user.name, user.tokenVersion);
  }

  async refresh(refreshToken: string | undefined) {
    if (!refreshToken) {
      throw new UnauthorizedException('Missing refresh token');
    }
    try {
      const payload = await this.jwtService.verifyAsync<{
        sub: string;
        email: string;
        tv?: number;
        typ?: string;
      }>(refreshToken, { algorithms: ['HS256'] });

      if (payload.typ !== 'refresh') {
        throw new UnauthorizedException('Invalid refresh token');
      }

      const user = await this.prisma.user.findUnique({
        where: { id: payload.sub },
        select: { id: true, email: true, name: true, tokenVersion: true },
      });

      if (!user || payload.tv !== user.tokenVersion) {
        throw new UnauthorizedException('Session revoked');
      }

      return this.issueTokenPair(user.id, user.email, user.name, user.tokenVersion);
    } catch {
      throw new UnauthorizedException('Refresh session expired');
    }
  }

  async changePassword(userId: string, input: z.infer<typeof changePasswordSchema>) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (!verifyPassword(input.currentPassword, user.passwordHash)) {
      throw new UnauthorizedException('Current password is incorrect');
    }
    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: {
        passwordHash: hashPassword(input.newPassword),
        tokenVersion: { increment: 1 },
      },
    });
    return this.issueTokenPair(updated.id, updated.email, updated.name, updated.tokenVersion);
  }

  async forgotPassword(emailInput: string) {
    const email = emailInput.toLowerCase().trim();
    const user = await this.prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        email: true,
        name: true,
        profile: { select: { locale: true } },
      },
    });

    if (!user) {
      return { ok: true, delivery: 'ignored' as const };
    }

    const rawToken = randomBytes(32).toString('hex');
    const tokenHash = hashResetToken(rawToken);
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000);

    await this.prisma.passwordResetToken.create({
      data: { userId: user.id, tokenHash, expiresAt },
    });

    const appUrl = (process.env.APP_URL || 'http://localhost:3100').replace(/\/$/, '');
    const resetUrl = `${appUrl}/?resetToken=${rawToken}`;
    const isAr = (user.profile?.locale ?? 'ar') === 'ar';

    const smtpHost = process.env.SMTP_HOST?.trim();
    const smtpUser = process.env.SMTP_USER?.trim();
    const smtpPass = process.env.SMTP_PASS?.trim();

    if (smtpHost && smtpUser && smtpPass) {
      try {
        const transporter = nodemailer.createTransport({
          host: smtpHost,
          port: Number(process.env.SMTP_PORT || 587),
          secure: Number(process.env.SMTP_PORT || 587) === 465,
          auth: { user: smtpUser, pass: smtpPass },
        });
        await transporter.sendMail({
          from: process.env.SMTP_FROM || 'Be Coming <no-reply@becoming.local>',
          to: user.email,
          subject: isAr ? 'استعادة كلمة المرور — Be Coming' : 'Reset your Be Coming password',
          text: isAr
            ? `مرحباً ${user.name}،\nاستخدم الرابط التالي لإعادة تعيين كلمة المرور خلال 30 دقيقة:\n${resetUrl}\n\nأو أدخل الكود: ${rawToken}`
            : `Hi ${user.name},\nReset your password within 30 minutes using this link:\n${resetUrl}\n\nOr enter token: ${rawToken}`,
        });
        return { ok: true, delivery: 'email' as const };
      } catch (err) {
        this.logger.warn(`SMTP delivery failed: ${(err as Error).message}`);
      }
    }

    this.logger.log(`Password reset link for ${user.email}: ${resetUrl}`);
    return {
      ok: true,
      delivery: 'local' as const,
      ...(process.env.NODE_ENV !== 'production' ? { devResetToken: rawToken } : {}),
    };
  }

  async resetPassword(input: z.infer<typeof resetPasswordSchema>) {
    const tokenHash = hashResetToken(input.token.trim());
    const record = await this.prisma.passwordResetToken.findUnique({
      where: { tokenHash },
    });

    if (!record || record.usedAt || record.expiresAt <= new Date()) {
      throw new BadRequestException('Reset token is invalid or has expired');
    }

    const newHash = hashPassword(input.newPassword);
    const [updatedUser] = await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: record.userId },
        data: {
          passwordHash: newHash,
          tokenVersion: { increment: 1 },
        },
      }),
      this.prisma.passwordResetToken.update({
        where: { id: record.id },
        data: { usedAt: new Date() },
      }),
      this.prisma.passwordResetToken.deleteMany({
        where: { userId: record.userId, usedAt: null, id: { not: record.id } },
      }),
    ]);

    return this.issueTokenPair(
      updatedUser.id,
      updatedUser.email,
      updatedUser.name,
      updatedUser.tokenVersion,
    );
  }

  async logoutAllDevices(userId: string) {
    await this.prisma.user.update({
      where: { id: userId },
      data: { tokenVersion: { increment: 1 } },
    });
    return { revoked: true };
  }

  async deleteAccount(userId: string, password: string) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (!verifyPassword(password, user.passwordHash)) {
      throw new UnauthorizedException('Incorrect password');
    }
    await this.prisma.user.delete({ where: { id: userId } });
    return { deleted: true };
  }

  async me(userId: string) {
    return this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, name: true, createdAt: true },
    });
  }

  private async issueTokenPair(
    id: string,
    email: string,
    name: string,
    tokenVersion: number,
  ) {
    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(
        { sub: id, email, tv: tokenVersion, typ: 'access' },
        { expiresIn: '15m', algorithm: 'HS256' },
      ),
      this.jwtService.signAsync(
        { sub: id, email, tv: tokenVersion, typ: 'refresh' },
        { expiresIn: '7d', algorithm: 'HS256' },
      ),
    ]);
    return {
      accessToken,
      refreshToken,
      user: { id, email, name },
    };
  }
}

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Get('config')
  getConfig() {
    return {
      demoEnabled: isDemoLoginEnabled(),
      environment: process.env.NODE_ENV || 'development',
    };
  }

  @Post('register')
  async register(
    @Body(new ZodValidationPipe(registerSchema)) body: z.infer<typeof registerSchema>,
    @Res({ passthrough: true }) res: Response,
  ) {
    const session = await this.authService.register(body);
    this.setRefreshCookie(res, session.refreshToken);
    return { accessToken: session.accessToken, user: session.user };
  }

  @Post('login')
  async login(
    @Body(new ZodValidationPipe(loginSchema)) body: z.infer<typeof loginSchema>,
    @Res({ passthrough: true }) res: Response,
  ) {
    const session = await this.authService.login(body);
    this.setRefreshCookie(res, session.refreshToken);
    return { accessToken: session.accessToken, user: session.user };
  }

  @Post('demo')
  async demoLogin(@Res({ passthrough: true }) res: Response) {
    const session = await this.authService.demoLogin();
    this.setRefreshCookie(res, session.refreshToken);
    return { accessToken: session.accessToken, user: session.user };
  }

  @Post('refresh')
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const token = parseCookie(req.headers.cookie, REFRESH_COOKIE_NAME);
    const session = await this.authService.refresh(token);
    this.setRefreshCookie(res, session.refreshToken);
    return { accessToken: session.accessToken, user: session.user };
  }

  @Post('logout')
  logout(@Res({ passthrough: true }) res: Response) {
    this.clearRefreshCookie(res);
    return { loggedOut: true };
  }

  @Post('change-password')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  async changePassword(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(changePasswordSchema)) body: z.infer<typeof changePasswordSchema>,
    @Res({ passthrough: true }) res: Response,
  ) {
    const session = await this.authService.changePassword(user.id, body);
    this.setRefreshCookie(res, session.refreshToken);
    return { updated: true, accessToken: session.accessToken };
  }

  @Post('forgot-password')
  async forgotPassword(
    @Body(new ZodValidationPipe(forgotPasswordSchema)) body: z.infer<typeof forgotPasswordSchema>,
  ) {
    return this.authService.forgotPassword(body.email);
  }

  @Post('reset-password')
  async resetPassword(
    @Body(new ZodValidationPipe(resetPasswordSchema)) body: z.infer<typeof resetPasswordSchema>,
    @Res({ passthrough: true }) res: Response,
  ) {
    const session = await this.authService.resetPassword(body);
    this.setRefreshCookie(res, session.refreshToken);
    return { reset: true, accessToken: session.accessToken, user: session.user };
  }

  @Post('logout-all')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  async logoutAll(
    @CurrentUser() user: AuthUser,
    @Res({ passthrough: true }) res: Response,
  ) {
    this.clearRefreshCookie(res);
    return this.authService.logoutAllDevices(user.id);
  }

  @Delete('account')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  async deleteAccount(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(deleteAccountSchema)) body: z.infer<typeof deleteAccountSchema>,
    @Res({ passthrough: true }) res: Response,
  ) {
    this.clearRefreshCookie(res);
    return this.authService.deleteAccount(user.id, body.password);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  me(@CurrentUser() user: AuthUser) {
    return this.authService.me(user.id);
  }

  private getCookieOptions() {
    const isProd = process.env.NODE_ENV === 'production';
    const sameSiteEnv = process.env.COOKIE_SAME_SITE as 'strict' | 'lax' | 'none' | undefined;
    const sameSite = sameSiteEnv || (isProd ? 'none' : 'lax');
    return {
      httpOnly: true,
      secure: isProd || sameSite === 'none',
      sameSite,
      path: '/',
    };
  }

  private setRefreshCookie(res: Response, refreshToken: string) {
    res.cookie(REFRESH_COOKIE_NAME, refreshToken, {
      ...this.getCookieOptions(),
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
  }

  private clearRefreshCookie(res: Response) {
    res.clearCookie(REFRESH_COOKIE_NAME, this.getCookieOptions());
  }
}

@Module({
  imports: [
    JwtModule.register({
      global: true,
      secret: getJwtSecret(),
      signOptions: { expiresIn: '15m', algorithm: 'HS256' },
      verifyOptions: { algorithms: ['HS256'] },
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService],
  exports: [AuthService],
})
export class AuthModule {}
