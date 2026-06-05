import { Test, TestingModule } from '@nestjs/testing';
import { RedisService } from './redis.service';
import { ConfigService } from '@nestjs/config';

// Mock ioredis before anything else imports it
const mockRedisClient = {
  on: jest.fn(),
  set: jest.fn(),
  get: jest.fn(),
  del: jest.fn(),
  quit: jest.fn().mockResolvedValue('OK'),
};

jest.mock('ioredis', () => {
  return jest.fn().mockImplementation(() => mockRedisClient);
});

describe('RedisService', () => {
  let service: RedisService;

  const mockConfigService = {
    get: jest.fn().mockImplementation((key: string) => {
      if (key === 'redis.host') return 'localhost';
      if (key === 'redis.port') return 6379;
      if (key === 'redis.password') return 'password';
      return null;
    }),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RedisService,
        {
          provide: ConfigService,
          useValue: mockConfigService,
        },
      ],
    }).compile();

    service = module.get<RedisService>(RedisService);
    // Explicitly seed the service client with our mock to avoid actual lifecycle setup issues
    (service as any).client = mockRedisClient;
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('Cache Support', () => {
    it('should set a simple string cache key without TTL', async () => {
      mockRedisClient.set.mockResolvedValue('OK');
      await service.set('test-key', 'test-value');
      expect(mockRedisClient.set).toHaveBeenCalledWith('test-key', 'test-value');
    });

    it('should set a simple string cache key with TTL', async () => {
      mockRedisClient.set.mockResolvedValue('OK');
      await service.set('test-key', 'test-value', 300);
      expect(mockRedisClient.set).toHaveBeenCalledWith('test-key', 'test-value', 'EX', 300);
    });

    it('should automatically serialize objects on set', async () => {
      mockRedisClient.set.mockResolvedValue('OK');
      const obj = { foo: 'bar' };
      await service.set('test-key', obj);
      expect(mockRedisClient.set).toHaveBeenCalledWith('test-key', JSON.stringify(obj));
    });

    it('should retrieve and parse string from cache', async () => {
      mockRedisClient.get.mockResolvedValue('plain-string');
      const result = await service.get<string>('test-key');
      expect(mockRedisClient.get).toHaveBeenCalledWith('test-key');
      expect(result).toBe('plain-string');
    });

    it('should retrieve and parse serialized JSON object from cache', async () => {
      const obj = { foo: 'bar' };
      mockRedisClient.get.mockResolvedValue(JSON.stringify(obj));
      const result = await service.get<any>('test-key');
      expect(result).toEqual(obj);
    });

    it('should return null if key is not found in cache', async () => {
      mockRedisClient.get.mockResolvedValue(null);
      const result = await service.get<string>('test-key');
      expect(result).toBeNull();
    });

    it('should delete a key from cache', async () => {
      mockRedisClient.del.mockResolvedValue(1);
      await service.del('test-key');
      expect(mockRedisClient.del).toHaveBeenCalledWith('test-key');
    });
  });

  describe('Session Storage Support', () => {
    it('should store session details with default 24h TTL', async () => {
      mockRedisClient.set.mockResolvedValue('OK');
      const sessionData = { userId: '123', role: 'admin' };
      await service.setSession('session-id', sessionData);
      expect(mockRedisClient.set).toHaveBeenCalledWith('session:session-id', JSON.stringify(sessionData), 'EX', 86400);
    });

    it('should retrieve session details', async () => {
      const sessionData = { userId: '123', role: 'admin' };
      mockRedisClient.get.mockResolvedValue(JSON.stringify(sessionData));
      const result = await service.getSession('session-id');
      expect(mockRedisClient.get).toHaveBeenCalledWith('session:session-id');
      expect(result).toEqual(sessionData);
    });

    it('should destroy session data', async () => {
      mockRedisClient.del.mockResolvedValue(1);
      await service.destroySession('session-id');
      expect(mockRedisClient.del).toHaveBeenCalledWith('session:session-id');
    });
  });

  describe('Token Blacklist Support', () => {
    it('should blacklist a token for a given TTL window', async () => {
      mockRedisClient.set.mockResolvedValue('OK');
      await service.blacklistToken('token-123', 900);
      expect(mockRedisClient.set).toHaveBeenCalledWith('blacklist:token-123', 'revoked', 'EX', 900);
    });

    it('should return true if token is blacklisted', async () => {
      mockRedisClient.get.mockResolvedValue('revoked');
      const result = await service.isTokenBlacklisted('token-123');
      expect(mockRedisClient.get).toHaveBeenCalledWith('blacklist:token-123');
      expect(result).toBe(true);
    });

    it('should return false if token is not blacklisted', async () => {
      mockRedisClient.get.mockResolvedValue(null);
      const result = await service.isTokenBlacklisted('token-123');
      expect(result).toBe(false);
    });
  });
});
