function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required env var: ${name}`);
  return value;
}

export const envConfig = {
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: Number(process.env.PORT) || 3000,
  databaseUrl: required('DATABASE_URL'),
  redisUrl: required('REDIS_URL'),
  frontendUrl: required('FRONTEND_URL'),
  jwtAccessSecret: required('JWT_ACCESS_SECRET'),
  jwtRefreshSecret: required('JWT_REFRESH_SECRET'),
  jwtAccessTtlSeconds: Number(process.env.JWT_ACCESS_TTL_SECONDS) || 900,
  jwtRefreshTtlSeconds: Number(process.env.JWT_REFRESH_TTL_SECONDS) || 2_592_000,
};
