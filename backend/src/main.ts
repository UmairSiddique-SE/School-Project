import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { json, urlencoded } from 'express';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { HttpExceptionFilter } from './common/http-exception.filter';
import { ExpressAdapter } from '@nestjs/platform-express';
import express, { Express } from 'express';

function isAllowedOrigin(origin: string, configuredOrigins: string[], rootDomain: string) {
  if (configuredOrigins.includes(origin)) return true;

  try {
    const parsed = new URL(origin);
    if (parsed.protocol !== 'https:' || parsed.port || parsed.username || parsed.password) {
      return false;
    }

    const suffix = `.${rootDomain}`;
    if (!parsed.hostname.endsWith(suffix)) return false;

    const subdomain = parsed.hostname.slice(0, -suffix.length);
    return (
      /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(subdomain) &&
      !['api', 'www', 'admin', 'app', 'mail', 'support', 'help', 'portal', 'login', 'super-admin'].includes(subdomain)
    );
  } catch {
    return false;
  }
}

const server: Express = express();
let isInitialized = false;

export async function bootstrapApp() {
  const app = await NestFactory.create(
    AppModule,
    new ExpressAdapter(server),
    {
      bodyParser: false,
    },
  );

  app.use(helmet());

  const configuredOrigins = (process.env.CORS_ORIGINS || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  if (process.env.NODE_ENV === 'production' && configuredOrigins.length === 0) {
    throw new Error(
      'CORS_ORIGINS must contain explicit frontend origins in production.',
    );
  }

  const corsOrigins = configuredOrigins.length
    ? configuredOrigins
    : ['http://localhost:5173', 'http://127.0.0.1:5173', 'http://localhost:5174'];
  const rootDomain = (process.env.ROOT_DOMAIN || 'schoolos.click')
    .trim()
    .toLowerCase()
    .replace(/^\\.+|\\.+$/g, '');

  app.enableCors({
    origin: (origin: string | undefined, callback: (error: Error | null, allow?: boolean) => void) => {
      if (!origin) return callback(null, true);
      return callback(null, isAllowedOrigin(origin, corsOrigins, rootDomain));
    },
    credentials: true,
  });

  app.setGlobalPrefix(process.env.API_PREFIX || 'api');

  app.use(json({ limit: '5mb' }));
  app.use(urlencoded({ limit: '5mb', extended: true }));

  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
      forbidUnknownValues: true,
    }),
  );

  app.useGlobalFilters(new HttpExceptionFilter());

  await app.init();
  isInitialized = true;
  return app;
}

// For Vercel Serverless Function:
export default async function handler(req: any, res: any) {
  if (!isInitialized) {
    await bootstrapApp();
  }
  return server(req, res);
}

// For local / VPS / Docker execution:
if (!process.env.VERCEL) {
  bootstrapApp().then(async (app) => {
    const port = Number(process.env.PORT || 3000);
    await app.listen(port, '0.0.0.0');
    console.log(`Server listening on port ${port}`);
  });
}
