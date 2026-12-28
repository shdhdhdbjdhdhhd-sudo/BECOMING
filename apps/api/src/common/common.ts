import {
  ArgumentsHost,
  BadRequestException,
  CanActivate,
  Catch,
  createParamDecorator,
  ExceptionFilter,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
  PipeTransform,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ZodSchema } from 'zod';
import { PrismaService } from '../prisma/prisma.module';

export interface AuthUser {
  id: string;
  email: string;
}

export function getJwtSecret(): string {
  const isBuildPhase =
    process.env.NEXT_PHASE === 'phase-production-build' ||
    process.env.npm_lifecycle_event === 'build';

  const secret = process.env.JWT_SECRET;
  if (process.env.NODE_ENV === 'production' && !isBuildPhase) {
    if (!secret || secret.length < 24 || secret.includes('change-me')) {
      throw new Error(
        'FATAL: JWT_SECRET must be set to a strong >=24-char secret in production.',
      );
    }
  }
  return secret || 'myday-local-dev-secret-key-change-me';
}

export class ZodValidationPipe<T> implements PipeTransform<unknown, T> {
  constructor(private readonly schema: ZodSchema<T>) {}

  transform(value: unknown): T {
    const parsed = this.schema.safeParse(value);
    if (!parsed.success) {
      throw new BadRequestException({
        message: 'Validation failed',
        errors: parsed.error.flatten().fieldErrors,
      });
    }
    return parsed.data;
  }
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest();
    const authHeader: string | undefined = req.headers['authorization'];
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedException('Missing Bearer token');
    }
    const token = authHeader.slice(7);
    try {
      const payload = await this.jwtService.verifyAsync<{
        sub: string;
        email: string;
        tv?: number;
        typ?: string;
      }>(token, {
        algorithms: ['HS256'],
      });

      if (payload.typ && payload.typ !== 'access') {
        throw new UnauthorizedException('Invalid token type');
      }

      const user = await this.prisma.user.findUnique({
        where: { id: payload.sub },
        select: { id: true, email: true, tokenVersion: true },
      });

      if (!user || (payload.tv !== undefined && payload.tv !== user.tokenVersion)) {
        throw new UnauthorizedException('Session invalidated or account deleted');
      }

      req.user = { id: user.id, email: user.email } satisfies AuthUser;
      return true;
    } catch {
      throw new UnauthorizedException('Invalid or expired token');
    }
  }
}

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse();

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const body = exception.getResponse();
      const message =
        typeof body === 'string'
          ? body
          : ((body as Record<string, unknown>).message as string) || 'Request failed';

      response.status(status).json({
        success: false,
        statusCode: status,
        message,
        ...(typeof body === 'object' && body !== null && 'errors' in body
          ? { errors: (body as Record<string, unknown>).errors }
          : {}),
        timestamp: new Date().toISOString(),
      });
      return;
    }

    // Mask internal database / runtime errors so SQL or stack traces never leak
    console.error('Unhandled API Error:', exception);
    response.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      success: false,
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      message: 'Internal server error',
      timestamp: new Date().toISOString(),
    });
  }
}

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthUser => {
    const req = ctx.switchToHttp().getRequest();
    return req.user as AuthUser;
  },
);

export function getDayBounds(dateInput?: string): { start: Date; end: Date; dayKey: string } {
  const base = dateInput ? new Date(dateInput) : new Date();
  const start = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate(), 0, 0, 0, 0));
  const end = new Date(start.getTime() + 86400000);
  const dayKey = start.toISOString().slice(0, 10);
  return { start, end, dayKey };
}
