import type { Request } from 'express';

export type AccessTokenPayload = {
  sub: string;
  email: string;
  jti: string;
  sessionId: string;
  type: 'access';
};

export type RefreshTokenPayload = {
  sub: string;
  jti: string;
  sessionId: string;
  type: 'refresh';
};

export type RequestUser = {
  id: string;
  email: string;
  sessionId: string;
};

export type AuthenticatedRequest = Request & { user: RequestUser };
