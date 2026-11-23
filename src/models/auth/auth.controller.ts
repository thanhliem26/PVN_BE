import { Body, Controller, HttpCode, Post, UnauthorizedException } from '@nestjs/common';
import { Public, TokenService } from '@nestjs/authentication';
import { Throttle } from '@nestjs/throttler';
import { CredentialsService } from './credentials.service';
import {
  loginSchema,
  refreshSchema,
  registerSchema,
} from './auth.schemas';
import type { LoginInput, RefreshInput, RegisterInput } from './auth.schemas';

@Public()
@Controller('auth')
export class AuthController {
  constructor(
    private readonly credentials: CredentialsService,
    private readonly tokens: TokenService,
  ) {}

  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('register')
  async register(@Body({ schema: registerSchema }) body: RegisterInput) {
    const user = await this.credentials.register(
      body.email,
      body.name,
      body.password,
    );
    return this.tokens.issue(user.id, { method: 'password' });
  }

  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('login')
  @HttpCode(200)
  async login(@Body({ schema: loginSchema }) body: LoginInput) {
    const user = await this.credentials.verify(body.email, body.password);
    if (!user) throw new UnauthorizedException('Invalid email or password');
    return this.tokens.issue(user.id, { method: 'password' });
  }

  @Post('refresh')
  @HttpCode(200)
  refresh(@Body({ schema: refreshSchema }) body: RefreshInput) {
    return this.tokens.refresh(body.refreshToken);
  }

  @Post('logout')
  @HttpCode(204)
  async logout(@Body({ schema: refreshSchema }) body: RefreshInput) {
    await this.tokens.revoke(body.refreshToken);
  }
}
