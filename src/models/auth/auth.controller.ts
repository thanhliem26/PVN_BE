import {
  Body,
  Controller,
  HttpCode,
  Post,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { envConfig } from '../../config';
import { CredentialsService } from './credentials.service';
import { AuthSessionService } from './auth-session.service';
import { Public } from './public.decorator';
import { REFRESH_TOKEN_COOKIE } from './auth.constants';
import {
  loginSchema,
  refreshSchema,
  registerSchema,
} from './auth.schemas';
import type { LoginInput, RefreshInput, RegisterInput } from './auth.schemas';
import type { User } from '../../generated/prisma/client';

@Public()
@Controller('auth')
export class AuthController {
  constructor(
    private readonly credentials: CredentialsService,
    private readonly sessions: AuthSessionService,
  ) {}

  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('register')
  async register(
    @Body({ schema: registerSchema }) body: RegisterInput,
    @Res({ passthrough: true }) response: Response,
  ) {
    const user = await this.credentials.register(
      body.email,
      body.name,
      body.password,
    );
    return this.completeAuthentication(user, response);
  }

  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('login')
  @HttpCode(200)
  async login(
    @Body({ schema: loginSchema }) body: LoginInput,
    @Res({ passthrough: true }) response: Response,
  ) {
    const user = await this.credentials.verify(body.email, body.password);
    if (!user) throw new UnauthorizedException('Invalid email or password');
    return this.completeAuthentication(user, response);
  }

  @Post('refresh')
  @HttpCode(200)
  async refresh(
    @Body({ schema: refreshSchema }) body: RefreshInput,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const refreshToken = this.resolveRefreshToken(request, body);
    const tokens = await this.sessions.refresh(refreshToken);
    this.setRefreshCookie(response, tokens.refreshToken, tokens.refreshTtlSeconds);
    return { accessToken: tokens.accessToken, expiresIn: tokens.accessTtlSeconds };
  }

  @Post('logout')
  @HttpCode(204)
  async logout(
    @Body({ schema: refreshSchema }) body: RefreshInput,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const refreshToken = this.resolveRefreshToken(request, body);
    await this.sessions.logout(refreshToken).catch(() => undefined);
    response.clearCookie(REFRESH_TOKEN_COOKIE, { path: '/' });
  }

  private async completeAuthentication(user: User, response: Response) {
    const tokens = await this.sessions.createSession(user);
    this.setRefreshCookie(response, tokens.refreshToken, tokens.refreshTtlSeconds);
    return { accessToken: tokens.accessToken, expiresIn: tokens.accessTtlSeconds };
  }

  private setRefreshCookie(
    response: Response,
    refreshToken: string,
    maxAgeSeconds: number,
  ) {
    response.cookie(REFRESH_TOKEN_COOKIE, refreshToken, {
      httpOnly: true,
      secure: envConfig.nodeEnv === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: maxAgeSeconds * 1000,
    });
  }

  private resolveRefreshToken(request: Request, body: RefreshInput): string {
    if (body.refreshToken) return body.refreshToken;
    const token = (request.cookies as Record<string, string> | undefined)?.[
      REFRESH_TOKEN_COOKIE
    ];
    if (!token) throw new UnauthorizedException('Refresh token required');
    return token;
  }
}
