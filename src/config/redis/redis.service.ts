import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import Redis from 'ioredis';
import { envConfig } from '../index';

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private readonly client: Redis;

  constructor() {
    this.client = new Redis(envConfig.redisUrl, {
      lazyConnect: true,
      maxRetriesPerRequest: 2,
    });
    this.client.on('error', (error) => console.error('Redis error', error.message));
  }

  async onModuleInit(): Promise<void> {
    await this.client.connect();
    await this.client.ping();
  }

  async onModuleDestroy(): Promise<void> {
    try {
      await this.client.quit();
    } catch {
      this.client.disconnect();
    }
  }

  async equals(key: string, expectedValue: string): Promise<boolean> {
    return (await this.client.get(key)) === expectedValue;
  }

  async deleteMany(keys: string[]): Promise<void> {
    if (keys.length === 0) return;
    await this.client.del(...keys);
  }

  async createAuthSession(input: {
    accessKey: string;
    accessValue: string;
    accessTtlSeconds: number;
    refreshKey: string;
    refreshTokenHash: string;
    refreshTtlSeconds: number;
  }): Promise<void> {
    await this.client
      .multi()
      .set(input.accessKey, input.accessValue, 'EX', input.accessTtlSeconds)
      .set(input.refreshKey, input.refreshTokenHash, 'EX', input.refreshTtlSeconds)
      .exec();
  }

  /**
   * So khớp refresh token hash hiện tại trong Redis với hash client gửi lên;
   * nếu khớp thì ghi đè bằng cặp token mới. Chạy bằng Lua script để "đọc rồi
   * ghi" diễn ra nguyên khối — 2 request refresh cùng lúc không thể cùng
   * pass điều kiện so sánh (chống race condition + phát hiện refresh token
   * bị dùng lại/đánh cắp).
   */
  async rotateAuthSession(input: {
    refreshKey: string;
    expectedRefreshTokenHash: string;
    nextRefreshTokenHash: string;
    refreshTtlSeconds: number;
    accessKey: string;
    accessValue: string;
    accessTtlSeconds: number;
  }): Promise<boolean> {
    const script = `
      local current = redis.call('GET', KEYS[1])
      if not current or current ~= ARGV[1] then
        return 0
      end
      redis.call('SET', KEYS[1], ARGV[2], 'EX', ARGV[3])
      redis.call('SET', KEYS[2], ARGV[4], 'EX', ARGV[5])
      return 1
    `;
    const result = await this.client.eval(
      script,
      2,
      input.refreshKey,
      input.accessKey,
      input.expectedRefreshTokenHash,
      input.nextRefreshTokenHash,
      input.refreshTtlSeconds,
      input.accessValue,
      input.accessTtlSeconds,
    );
    return result === 1;
  }
}
