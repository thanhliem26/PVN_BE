export const TOKEN_TYPE = {
  ACCESS: 'access',
  REFRESH: 'refresh',
} as const;

export const REFRESH_TOKEN_COOKIE = 'pvn_refresh_token';

export function accessSessionKey(userId: string, sessionId: string): string {
  return `auth:access:${userId}:${sessionId}`;
}

export function refreshSessionKey(userId: string, sessionId: string): string {
  return `auth:refresh:${userId}:${sessionId}`;
}
