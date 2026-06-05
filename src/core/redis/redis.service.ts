import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  private client: Redis;

  constructor(private readonly configService: ConfigService) {}

  onModuleInit() {
    const host = this.configService.get<string>('redis.host');
    const port = this.configService.get<number>('redis.port');
    const password = this.configService.get<string>('redis.password');

    this.client = new Redis({
      host,
      port,
      password: password || undefined,
      maxRetriesPerRequest: null, // Required for BullMQ compatibility
    });

    this.client.on('connect', () => {
      this.logger.log(`Redis connected to ${host}:${port}`);
    });

    this.client.on('error', (error) => {
      this.logger.error('Redis connection error:', error);
    });
  }

  async onModuleDestroy() {
    if (this.client) {
      await this.client.quit();
      this.logger.log('Redis connection closed');
    }
  }

  /**
   * Returns the underlying ioredis client instance.
   */
  getClient(): Redis {
    return this.client;
  }

  // --- Caching Support ---

  /**
   * Stores a value in cache, serializing non-strings automatically.
   */
  async set(key: string, value: any, ttlSeconds?: number): Promise<void> {
    const valueString = typeof value === 'string' ? value : JSON.stringify(value);
    if (ttlSeconds) {
      await this.client.set(key, valueString, 'EX', ttlSeconds);
    } else {
      await this.client.set(key, valueString);
    }
  }

  /**
   * Retrieves a value from cache, automatically parsing JSON if possible.
   */
  async get<T>(key: string): Promise<T | null> {
    const data = await this.client.get(key);
    if (!data) return null;
    try {
      return JSON.parse(data) as T;
    } catch {
      return data as unknown as T;
    }
  }

  /**
   * Deletes a key from the cache.
   */
  async del(key: string): Promise<void> {
    await this.client.del(key);
  }

  // --- Session Storage Support ---

  private getSessionKey(sessionId: string): string {
    return `session:${sessionId}`;
  }

  /**
   * Stores session data under a session ID with a default 24h TTL.
   */
  async setSession(sessionId: string, sessionData: any, ttlSeconds: number = 86400): Promise<void> {
    const key = this.getSessionKey(sessionId);
    await this.set(key, sessionData, ttlSeconds);
  }

  /**
   * Retrieves session data for a given session ID.
   */
  async getSession(sessionId: string): Promise<any | null> {
    const key = this.getSessionKey(sessionId);
    return this.get<any>(key);
  }

  /**
   * Revokes and deletes session data for a session ID.
   */
  async destroySession(sessionId: string): Promise<void> {
    const key = this.getSessionKey(sessionId);
    await this.del(key);
  }

  // --- Token Blacklist Support ---

  private getBlacklistKey(token: string): string {
    return `blacklist:${token}`;
  }

  /**
   * Revokes/blacklists a token (e.g. an access token) for a specific TTL window.
   */
  async blacklistToken(token: string, ttlSeconds: number): Promise<void> {
    const key = this.getBlacklistKey(token);
    await this.client.set(key, 'revoked', 'EX', ttlSeconds);
  }

  /**
   * Checks whether a token has been blacklisted/revoked.
   */
  async isTokenBlacklisted(token: string): Promise<boolean> {
    const key = this.getBlacklistKey(token);
    const result = await this.client.get(key);
    return result !== null;
  }
}
