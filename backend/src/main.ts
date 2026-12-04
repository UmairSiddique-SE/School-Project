import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { json, urlencoded } from 'express';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { HttpExceptionFilter } from './common/http-exception.filter';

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

async function bootstrap() {
  const isProduction = process.env.NODE_ENV === 'production';

  if (isProduction && !process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET is required in production.');
  }

  const app = await NestFactory.create(AppModule, {
    bodyParser: false,
  });

  app.use(helmet());

  const configuredOrigins = (process.env.CORS_ORIGINS || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  if (isProduction && configuredOrigins.length === 0) {
    throw new Error('CORS_ORIGINS is required in production.');
  }

  const corsOrigins = configuredOrigins.length
    ? configuredOrigins
    : ['http://localhost:5173', 'http://localhost:5174'];
  const rootDomain = (process.env.ROOT_DOMAIN || 'schoolos.click')
    .trim()
    .toLowerCase()
    .replace(/^\.+|\.+$/g, '');

  app.enableCors({
    origin: (origin: string | undefined, callback: (error: Error | null, allow?: boolean) => void) => {
      // Non-browser clients and same-origin requests do not send Origin.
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

  const port = Number(process.env.PORT || 3000);
  await app.listen(port, '0.0.0.0');
}

bootstrap();
