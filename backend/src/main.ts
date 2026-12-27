import { NestFactory } from '@nestjs/core';
import { ValidationPipe, Logger } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';

async function bootstrap() {
  const logger = new Logger('Bootstrap');
  const app = await NestFactory.create(AppModule, {
    logger:
      process.env.NODE_ENV === 'production'
        ? ['error', 'warn', 'log']
        : ['error', 'warn', 'log', 'debug'],
  });
  app.enableShutdownHooks();

  // Enable CORS from configured origins + local desktop/dev loopback ports
  const rawCors = process.env.CORS_ORIGIN;
  const allowedList = rawCors
    ? rawCors.split(',').map((o) => o.trim()).filter(Boolean)
    : [];

  app.enableCors({
    origin: (origin, callback) => {
      if (
        !origin ||
        allowedList.length === 0 ||
        allowedList.includes(origin) ||
        /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin) ||
        /^https:\/\/gps-tracker-(mobileapp|website|web-site)(-[a-z0-9-]+)?\.vercel\.app$/i.test(origin)
      ) {
        callback(null, true);
      } else {
        callback(new Error(`CORS blocked for origin: ${origin}`), false);
      }
    },
    credentials: true,
  });

  // Global DTO Validation
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: false,
    }),
  );

  // Swagger API Documentation (disabled in production unless ENABLE_SWAGGER=true to save CPU & RAM)
  const enableSwagger =
    process.env.NODE_ENV !== 'production' ||
    process.env.ENABLE_SWAGGER === 'true';
  if (enableSwagger) {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('Live GPS Tracking API')
      .setDescription(
        'Live-only GPS tracking backend for car rental fleet. Positions are stored in-memory, broadcast via Socket.IO, and authorization is synced with external Rental API.',
      )
      .setVersion('1.0')
      .addBearerAuth()
      .build();

    const document = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup('docs', app, document);
  }

  const port = process.env.PORT || 4000;
  await app.listen(port);
  logger.log(`🚗 Live GPS Tracker Backend running on: http://localhost:${port}`);
  if (enableSwagger) {
    logger.log(`📖 Swagger API Documentation available at: http://localhost:${port}/docs`);
  }
}
bootstrap();
