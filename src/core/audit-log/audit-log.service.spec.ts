import { Test, TestingModule } from '@nestjs/testing';
import { AuditLogService } from './audit-log.service';
import { PrismaService } from '../database/prisma.service';
import { TenancyContext } from '../tenancy/tenancy.context';

describe('AuditLogService', () => {
  let service: AuditLogService;

  const mockPrismaService = {
    auditLog: {
      create: jest.fn(),
      findMany: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuditLogService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
      ],
    }).compile();

    service = module.get<AuditLogService>(AuditLogService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('should successfully create an audit log', async () => {
      const data = {
        tenantId: 'c1d2e3f4-a1b2-c3d4-e5f6-7a8b9c0d1e2f',
        userId: 'u1d2e3f4-a1b2-c3d4-e5f6-7a8b9c0d1e2f',
        module: 'USER',
        action: 'USER_CREATED',
        metadata: { name: 'Test User' },
      };

      mockPrismaService.auditLog.create.mockResolvedValue({ id: 'log-123', ...data });

      const result = await service.create(data);

      expect(mockPrismaService.auditLog.create).toHaveBeenCalledWith({
        data: {
          tenantId: 'c1d2e3f4-a1b2-c3d4-e5f6-7a8b9c0d1e2f',
          userId: 'u1d2e3f4-a1b2-c3d4-e5f6-7a8b9c0d1e2f',
          module: 'USER',
          action: 'USER_CREATED',
          metadata: { name: 'Test User' },
        },
      });
      expect(result).toBeDefined();
      expect(result.id).toBe('log-123');
    });
  });

  describe('findAll', () => {
    it('should throw error if tenancy context is not set', async () => {
      jest.spyOn(TenancyContext, 'getTenantId').mockReturnValue(undefined);
      await expect(service.findAll()).rejects.toThrow('Tenant context not active');
    });

    it('should find all audit logs if tenancy context is set', async () => {
      jest.spyOn(TenancyContext, 'getTenantId').mockReturnValue('tenant-123');
      const expectedLogs = [
        {
          id: 'log-1',
          tenantId: 'tenant-123',
          module: 'USER',
          action: 'USER_CREATED',
          createdAt: new Date(),
        },
      ];
      mockPrismaService.auditLog.findMany.mockResolvedValue(expectedLogs);

      const result = await service.findAll();

      expect(mockPrismaService.auditLog.findMany).toHaveBeenCalled();
      expect(result).toEqual(expectedLogs);
    });
  });
});
