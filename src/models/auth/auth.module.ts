import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { APP_GUARD } from '@nestjs/core';
import { AuthenticationModule } from '@nestjs/authentication';
import { UsersModule } from '../users/users.module';
import { AuthController } from './auth.controller';
import { CredentialsService } from './credentials.service';
import { AuthSessionService } from './auth-session.service';
import { JwtAuthGuard } from './jwt-auth.guard';

@Module({
  imports: [
    UsersModule,
    JwtModule.register({}),
    // Chỉ dùng để lấy PasswordHasher (scrypt, timing-safe) — guard/session
    // của chính package này tắt hẳn (globalGuard: false), tự viết JwtAuthGuard riêng.
    AuthenticationModule.forRoot({ globalGuard: false }),
  ],
  controllers: [AuthController],
  providers: [
    CredentialsService,
    AuthSessionService,
    { provide: APP_GUARD, useClass: JwtAuthGuard },
  ],
})
export class AuthModule {}
