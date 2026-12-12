import 'reflect-metadata';
import { ValidationError, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { ApiError } from './common/api-error';

export function configureApp(app: any) {
  app.setGlobalPrefix('api/v1');
  app.use(helmet());
  app.use(cookieParser());
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      exceptionFactory: (errors: ValidationError[]) => {
        const fieldErrors: Record<string, string> = {};
        for (const e of errors) fieldErrors[e.property] = Object.values(e.constraints ?? {})[0] ?? 'Invalid value.';
        return ApiError.validation(Object.values(fieldErrors)[0] ?? 'Invalid request payload.', fieldErrors);
      },
    }),
  );
}

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  configureApp(app);
  const origins = (process.env.CORS_ORIGINS ?? 'http://localhost:3000').split(',');
  app.enableCors({ origin: origins, credentials: true });
  const port = Number(process.env.PORT ?? 4000);
  await app.listen(port);
  console.log(`Veridian API listening on :${port}/api/v1`);
}
if (require.main === module) bootstrap();
