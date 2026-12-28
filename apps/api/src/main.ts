import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import type { NextFunction, Request, Response } from 'express';
import { AppModule } from './app.module';
import { GlobalExceptionFilter } from './common/common';

export async function createConfiguredApp(): Promise<NestExpressApplication> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.useBodyParser('json', { limit: '5mb' });
  app.useBodyParser('urlencoded', { extended: true, limit: '5mb' });

  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.setGlobalPrefix('v1');
  app.useGlobalFilters(new GlobalExceptionFilter());
  const corsOrigins = process.env.CORS_ORIGIN
    ?.split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  app.enableCors({
    origin: corsOrigins?.length ? corsOrigins : ['http://localhost:3100', 'http://localhost:3000'],
    credentials: true,
  });

  if (process.env.NODE_ENV !== 'production' || process.env.ENABLE_SWAGGER === 'true') {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('Be Coming Personal OS API')
      .setDescription('Modular Monolith API for Nutrition, Hydration, Health, Workouts, Goals, Tasks, and AI')
      .setVersion('1.0.0')
      .addBearerAuth()
      .build();

    const document = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup('docs', app, document);
  }

  return app;
}

type HttpHandler = (req: Request, res: Response) => unknown;
let cachedHandlerPromise: Promise<HttpHandler> | null = null;

export function getServerlessHandler(): Promise<HttpHandler> {
  if (!cachedHandlerPromise) {
    cachedHandlerPromise = (async () => {
      const app = await createConfiguredApp();
      await app.init();
      return app.getHttpAdapter().getInstance() as unknown as HttpHandler;
    })();
  }
  return cachedHandlerPromise;
}

async function bootstrap() {
  const app = await createConfiguredApp();
  const port = Number(process.env.API_PORT || process.env.PORT || 4100);
  await app.listen(port);
  console.log(`Be Coming API running on http://localhost:${port}/v1`);
}

if (require.main === module && process.env.VERCEL !== '1') {
  bootstrap();
}
