import { Test, TestingModule } from '@nestjs/testing';
import { WhiteLabelService } from './white-label.service';
import { PrismaService } from '../database/prisma.service';
import { RedisService } from '../redis/redis.service';

describe('WhiteLabelService', () => {
  let service: WhiteLabelService;

  const mockPrismaService = {
    tenant: {
      findFirst: jest.fn(),
    },
  };

  const mockRedisService = {
    get: jest.fn(),
    set: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        WhiteLabelService,
        { provide: PrismaService, useValue: mockPrismaService },
        { provide: RedisService, useValue: mockRedisService },
      ],
    }).compile();

    service = module.get<WhiteLabelService>(WhiteLabelService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('resolveTenant', () => {
    it('should return cached configuration if present in Redis', async () => {
      const cachedConfig = {
        id: 'tenant-123',
        name: 'Acme Corp',
        slug: 'acme',
        logo: 'logo.png',
        themeColor: '#ffffff',
        domain: 'acme.com',
        subdomain: 'acme',
      };
      mockRedisService.get.mockResolvedValue(cachedConfig);

      const result = await service.resolveTenant('acme.com');

      expect(mockRedisService.get).toHaveBeenCalledWith('white-label:acme.com');
      expect(mockPrismaService.tenant.findFirst).not.toHaveBeenCalled();
      expect(result).toEqual(cachedConfig);
    });

    it('should query database by domain name if cache misses', async () => {
      mockRedisService.get.mockResolvedValue(null);
      const tenantRecord = {
        id: 'tenant-123',
        name: 'Acme Corp',
        slug: 'acme',
        logo: 'logo.png',
        themeColor: '#ffffff',
        domain: 'acme.com',
        subdomain: 'acme',
      };
      mockPrismaService.tenant.findFirst.mockResolvedValue(tenantRecord);

      const result = await service.resolveTenant('acme.com');

      expect(mockPrismaService.tenant.findFirst).toHaveBeenCalledWith({
        where: {
          domain: 'acme.com',
          deletedAt: null,
        },
      });
      expect(mockRedisService.set).toHaveBeenCalledWith('white-label:acme.com', expect.any(Object), 3600);
      expect(result).toEqual(tenantRecord);
    });

    it('should query database by subdomain if domain name lookup returns null', async () => {
      mockRedisService.get.mockResolvedValue(null);
      mockPrismaService.tenant.findFirst
        .mockResolvedValueOnce(null) // first findFirst for domain
        .mockResolvedValueOnce({ // second findFirst for subdomain
          id: 'tenant-sub',
          name: 'Sub Corp',
          slug: 'sub',
          logo: 'logo2.png',
          themeColor: '#000000',
          domain: null,
          subdomain: 'sub',
        });

      const result = await service.resolveTenant('sub.platform.com');

      expect(mockPrismaService.tenant.findFirst).toHaveBeenNthCalledWith(1, {
        where: {
          domain: 'sub.platform.com',
          deletedAt: null,
        },
      });
      expect(mockPrismaService.tenant.findFirst).toHaveBeenNthCalledWith(2, {
        where: {
          OR: [
            { subdomain: 'sub' },
            { slug: 'sub' },
          ],
          deletedAt: null,
        },
      });
      expect(result).toBeDefined();
      expect(result?.id).toBe('tenant-sub');
    });

    it('should return null if tenant is not found in database', async () => {
      mockRedisService.get.mockResolvedValue(null);
      mockPrismaService.tenant.findFirst.mockResolvedValue(null);

      const result = await service.resolveTenant('notfound.com');

      expect(result).toBeNull();
    });
  });
});
