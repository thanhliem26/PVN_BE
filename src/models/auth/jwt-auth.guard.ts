import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import { envConfig } from '../../config';
import { UsersService } from '../users/users.service';
import { RedisService } from '../../config/redis/redis.service';
import { accessSessionKey } from './auth.constants';
import { IS_PUBLIC_KEY } from './public.decorator';
import { IS_OPTIONAL_AUTH_KEY } from './optional-auth.decorator';
import type { AccessTokenPayload, AuthenticatedRequest } from './auth.types';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly redis: RedisService,
    private readonly users: UsersService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    // @OptionalAuth(): vẫn thử xác thực (để request.user có nếu khách ĐÃ đăng
    // nhập), nhưng bất kỳ bước nào thất bại thì coi như khách ẩn danh — cho
    // qua (return true), không 401. Mặc định (không có decorator nào) vẫn
    // fail-closed như cũ: thiếu/sai token là 401 luôn.
    const isOptional = this.reflector.getAllAndOverride<boolean>(
      IS_OPTIONAL_AUTH_KEY,
      [context.getHandler(), context.getClass()],
    );

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = this.extractToken(request);
    if (!token) {
      if (isOptional) return true;
      throw new UnauthorizedException('Access token required');
    }

    let payload: AccessTokenPayload;
    try {
      payload = await this.jwt.verifyAsync<AccessTokenPayload>(token, {
        secret: envConfig.jwtAccessSecret,
      });
    } catch {
      if (isOptional) return true;
      throw new UnauthorizedException('Invalid or expired access token');
    }
    if (payload.type !== 'access') {
      if (isOptional) return true;
      throw new UnauthorizedException('Invalid token type');
    }

    // Tra Redis: jti trong token có còn là access token "đang sống" của
    // session này không — cho phép thu hồi ngay lập tức dù JWT chưa hết hạn.
    const active = await this.redis.equals(
      accessSessionKey(payload.sub, payload.sessionId),
      payload.jti,
    );
    if (!active) {
      if (isOptional) return true;
      throw new UnauthorizedException('Session expired');
    }

    // Tra DB lại — user bị xoá/đổi email thì chặn ngay, không đợi token hết hạn.
    const user = await this.users.findById(payload.sub);
    if (!user || user.email !== payload.email) {
      if (isOptional) return true;
      throw new UnauthorizedException('Session revoked');
    }

    request.user = { id: user.id, email: user.email, sessionId: payload.sessionId };
    return true;
  }

  private extractToken(request: Request): string | undefined {
    const [type, token] = request.header('authorization')?.split(' ') ?? [];
    return type === 'Bearer' ? token : undefined;
  }
}
