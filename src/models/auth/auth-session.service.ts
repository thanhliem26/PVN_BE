import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { randomUUID, createHash } from 'node:crypto';
import { envConfig } from '../../config';
import { RedisService } from '../../config/redis/redis.service';
import { UsersService } from '../users/users.service';
import { accessSessionKey, refreshSessionKey } from './auth.constants';
import type { RefreshTokenPayload } from './auth.types';
import type { User } from '../../generated/prisma/client';

type TokenPair = {
  accessToken: string;
  refreshToken: string;
  accessTtlSeconds: number;
  refreshTtlSeconds: number;
};

@Injectable()
export class AuthSessionService {
  constructor(
    private readonly jwt: JwtService,
    private readonly redis: RedisService,
    private readonly users: UsersService,
  ) {}

  /** Tạo session mới: ký cặp JWT + ghi 2 key Redis tương ứng. */
  async createSession(user: User): Promise<TokenPair> {
    const sessionId = randomUUID();
    const tokens = await this.signTokenPair(user, sessionId);

    await this.redis.createAuthSession({
      accessKey: accessSessionKey(user.id, sessionId),
      accessValue: this.jtiOf(tokens.accessToken),
      accessTtlSeconds: tokens.accessTtlSeconds,
      refreshKey: refreshSessionKey(user.id, sessionId),
      refreshTokenHash: this.hashToken(tokens.refreshToken),
      refreshTtlSeconds: tokens.refreshTtlSeconds,
    });

    return tokens;
  }

  /** Xoay vòng refresh token: token cũ dùng lại sẽ bị phát hiện (đã bị "tiêu"). */
  async refresh(refreshToken: string): Promise<TokenPair> {
    const payload = await this.verifyRefreshToken(refreshToken);
    const user = await this.users.findById(payload.sub);
    if (!user) throw new UnauthorizedException('Account not found');

    const tokens = await this.signTokenPair(user, payload.sessionId);
    const rotated = await this.redis.rotateAuthSession({
      refreshKey: refreshSessionKey(user.id, payload.sessionId),
      expectedRefreshTokenHash: this.hashToken(refreshToken),
      nextRefreshTokenHash: this.hashToken(tokens.refreshToken),
      refreshTtlSeconds: tokens.refreshTtlSeconds,
      accessKey: accessSessionKey(user.id, payload.sessionId),
      accessValue: this.jtiOf(tokens.accessToken),
      accessTtlSeconds: tokens.accessTtlSeconds,
    });
    if (!rotated) {
      throw new UnauthorizedException('Refresh token reused or expired');
    }

    return tokens;
  }

  async logout(refreshToken: string): Promise<void> {
    const payload = await this.verifyRefreshToken(refreshToken);
    await this.redis.deleteMany([
      accessSessionKey(payload.sub, payload.sessionId),
      refreshSessionKey(payload.sub, payload.sessionId),
    ]);
  }

  private async verifyRefreshToken(
    refreshToken: string,
  ): Promise<RefreshTokenPayload> {
    try {
      const payload = await this.jwt.verifyAsync<RefreshTokenPayload>(
        refreshToken,
        { secret: envConfig.jwtRefreshSecret },
      );
      if (payload.type !== 'refresh') {
        throw new UnauthorizedException('Invalid token type');
      }
      return payload;
    } catch {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }
  }

  private async signTokenPair(user: User, sessionId: string): Promise<TokenPair> {
    const accessTtlSeconds = envConfig.jwtAccessTtlSeconds;
    const refreshTtlSeconds = envConfig.jwtRefreshTtlSeconds;

    const [accessToken, refreshToken] = await Promise.all([
      this.jwt.signAsync(
        {
          sub: user.id,
          email: user.email,
          jti: randomUUID(),
          sessionId,
          type: 'access',
        },
        { secret: envConfig.jwtAccessSecret, expiresIn: accessTtlSeconds },
      ),
      this.jwt.signAsync(
        { sub: user.id, jti: randomUUID(), sessionId, type: 'refresh' },
        { secret: envConfig.jwtRefreshSecret, expiresIn: refreshTtlSeconds },
      ),
    ]);

    return { accessToken, refreshToken, accessTtlSeconds, refreshTtlSeconds };
  }

  private jtiOf(token: string): string {
    const payloadBase64 = token.split('.')[1];
    const payload = JSON.parse(
      Buffer.from(payloadBase64, 'base64url').toString('utf8'),
    ) as { jti: string };
    return payload.jti;
  }

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }
}
