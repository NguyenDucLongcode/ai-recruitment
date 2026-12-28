import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { TransformInterceptor } from './common/interceptors/transform.interceptor';

/**
 * Điểm khởi động của ứng dụng NestJS: cấu hình bảo mật HTTP, cookie, validation, Swagger và lắng nghe cổng.
 */
async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const configService = app.get(ConfigService);

  // Thiết lập các security headers chuẩn (X-Content-Type-Options, X-Frame-Options...)
  app.use(helmet());
  // Đọc cookie từ request để lấy refresh_token httpOnly
  app.use(cookieParser());

  // Chỉ cho phép các origin hợp lệ gọi API kèm credentials (cookie)
  const corsOriginEnv =
    configService.get<string>('CORS_ORIGIN') ?? 'http://localhost:3000';
  const corsOrigins = corsOriginEnv
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  app.enableCors({
    origin: corsOrigins,
    credentials: true,
  });

  app.setGlobalPrefix('api');
  // Loại bỏ field thừa và báo lỗi 400 nếu client gửi field không khai báo trong DTO
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.useGlobalFilters(new AllExceptionsFilter());
  app.useGlobalInterceptors(new TransformInterceptor());

  // Khởi tạo tài liệu Swagger tại /docs
  const swaggerConfig = new DocumentBuilder()
    .setTitle('AI Recruitment API')
    .setVersion('1.0')
    .addBearerAuth()
    .build();
  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('docs', app, document);

  // Ưu tiên biến môi trường PORT của tiến trình trước khi lấy từ config
  const port =
    Number(process.env.PORT) || configService.get<number>('port') || 8080;
  await app.listen(port);
}
void bootstrap();
