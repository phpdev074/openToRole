import { Test, TestingModule } from '@nestjs/testing';
import { QueueProducerService } from './queue.producer';
import { getQueueToken } from '@nestjs/bullmq';
import { TenancyContext } from '../tenancy/tenancy.context';

describe('QueueProducerService', () => {
  let service: QueueProducerService;

  const mockEmailQueue = { add: jest.fn() };
  const mockNotificationQueue = { add: jest.fn() };
  const mockReportQueue = { add: jest.fn() };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        QueueProducerService,
        {
          provide: getQueueToken('email'),
          useValue: mockEmailQueue,
        },
        {
          provide: getQueueToken('notification'),
          useValue: mockNotificationQueue,
        },
        {
          provide: getQueueToken('report'),
          useValue: mockReportQueue,
        },
      ],
    }).compile();

    service = module.get<QueueProducerService>(QueueProducerService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('sendEmail', () => {
    it('should add email job with explicit tenantId', async () => {
      mockEmailQueue.add.mockResolvedValue({ id: '1' });
      await service.sendEmail({ to: 'user@test.com', subject: 'hello', body: 'world' }, 'tenant-123');
      expect(mockEmailQueue.add).toHaveBeenCalledWith('send', {
        to: 'user@test.com',
        subject: 'hello',
        body: 'world',
        tenantId: 'tenant-123',
      });
    });

    it('should add email job with active TenancyContext tenantId if not explicitly provided', async () => {
      jest.spyOn(TenancyContext, 'getTenantId').mockReturnValue('active-tenant-999');
      mockEmailQueue.add.mockResolvedValue({ id: '1' });
      await service.sendEmail({ to: 'user@test.com', subject: 'hello', body: 'world' });
      expect(mockEmailQueue.add).toHaveBeenCalledWith('send', {
        to: 'user@test.com',
        subject: 'hello',
        body: 'world',
        tenantId: 'active-tenant-999',
      });
    });
  });

  describe('sendNotification', () => {
    it('should add notification job', async () => {
      mockNotificationQueue.add.mockResolvedValue({ id: '2' });
      await service.sendNotification({ userId: 'u-1', message: 'alert', type: 'sms' }, 'tenant-123');
      expect(mockNotificationQueue.add).toHaveBeenCalledWith('send', {
        userId: 'u-1',
        message: 'alert',
        type: 'sms',
        tenantId: 'tenant-123',
      });
    });
  });

  describe('generateReport', () => {
    it('should add report job', async () => {
      mockReportQueue.add.mockResolvedValue({ id: '3' });
      await service.generateReport({ reportType: 'PDF', filters: { year: 2026 } }, 'tenant-123');
      expect(mockReportQueue.add).toHaveBeenCalledWith('generate', {
        reportType: 'PDF',
        filters: { year: 2026 },
        tenantId: 'tenant-123',
      });
    });
  });
});
