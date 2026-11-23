import { Module } from '@nestjs/common';
import { AuthenticationModule } from '@nestjs/authentication';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './config/prisma/prisma.module';
import { RateLimitModule } from './config/rate-limit/rate-limit.module';
import { UsersModule } from './models/users/users.module';
import { AuthModule } from './models/auth/auth.module';
import { envConfig } from './config';

@Module({
  imports: [
    AuthenticationModule.forRoot({
      accessToken: { key: envConfig.jwtSecret, ttl: '15m' },
    }),
    // RateLimitModule phải đứng SAU AuthenticationModule: global guard chạy
    // theo thứ tự import, nhờ vậy request.user đã có khi ThrottlerGuard chạy.
    RateLimitModule,
    PrismaModule,
    UsersModule,
    AuthModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
