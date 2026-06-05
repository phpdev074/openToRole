import { Test, TestingModule } from '@nestjs/testing';
import { AuditLogInterceptor } from './audit-log.interceptor';
import { AuditLogService } from '../audit-log.service';
import { Reflector } from '@nestjs/core';
import { ExecutionContext, CallHandler } from '@nestjs/common';
import { of } from 'rxjs';

describe('AuditLogInterceptor', () => {
  let interceptor: AuditLogInterceptor;
  let reflector: Reflector;
  let service: AuditLogService;

  const mockAuditLogService = {
    create: jest.fn().mockResolvedValue({ id: 'log-123' }),
  };

  const mockReflector = {
    get: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuditLogInterceptor,
        { provide: Reflector, useValue: mockReflector },
        { provide: AuditLogService, useValue: mockAuditLogService },
      ],
    }).compile();

    interceptor = module.get<AuditLogInterceptor>(AuditLogInterceptor);
    reflector = module.get<Reflector>(Reflector);
    service = module.get<AuditLogService>(AuditLogService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(interceptor).toBeDefined();
  });

  it('should bypass audit logging if no metadata exists', (done) => {
    mockReflector.get.mockReturnValue(null);

    const mockContext = {
      getHandler: () => {},
      switchToHttp: () => ({
        getRequest: () => ({}),
      }),
    } as unknown as ExecutionContext;

    const mockCallHandler = {
      handle: () => of({ success: true }),
    } as unknown as CallHandler;

    interceptor.intercept(mockContext, mockCallHandler).subscribe({
      next: (val) => {
        expect(val).toEqual({ success: true });
        expect(mockAuditLogService.create).not.toHaveBeenCalled();
        done();
      },
    });
  });

  it('should perform audit logging if metadata is set', (done) => {
    mockReflector.get.mockReturnValue({ action: 'USER_CREATED', module: 'USER' });

    const mockRequest = {
      tenantId: 'tenant-123',
      user: { id: 'actor-456' },
      params: {},
      query: {},
      body: { name: 'New User', password: 'password123', roleId: 'role-789' },
    };

    const mockContext = {
      getHandler: () => {},
      switchToHttp: () => ({
        getRequest: () => mockRequest,
      }),
    } as unknown as ExecutionContext;

    const mockResponse = {
      id: 'created-user-999',
      name: 'New User',
      role: { id: 'role-789' },
    };

    const mockCallHandler = {
      handle: () => of(mockResponse),
    } as unknown as CallHandler;

    interceptor.intercept(mockContext, mockCallHandler).subscribe({
      next: (val) => {
        expect(val).toEqual(mockResponse);
        
        // Wait a small tick since logAction is async in tap
        setTimeout(() => {
          // Should log USER_CREATED
          expect(mockAuditLogService.create).toHaveBeenNthCalledWith(1, {
            tenantId: 'tenant-123',
            userId: 'actor-456',
            module: 'USER',
            action: 'USER_CREATED',
            metadata: {
              params: {},
              query: {},
              body: { name: 'New User', password: '[REDACTED]', roleId: 'role-789' },
              response: { id: 'created-user-999', name: 'New User', role: { id: 'role-789' } },
            },
          });

          // Should log ROLE_ASSIGNED
          expect(mockAuditLogService.create).toHaveBeenNthCalledWith(2, {
            tenantId: 'tenant-123',
            userId: 'actor-456',
            module: 'USER',
            action: 'ROLE_ASSIGNED',
            metadata: expect.objectContaining({
              targetUserId: 'created-user-999',
              roleId: 'role-789',
            }),
          });
          
          done();
        }, 50);
      },
    });
  });
});
