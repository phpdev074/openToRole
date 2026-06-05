import { Test, TestingModule } from '@nestjs/testing';
import { EmailProcessor } from './email.processor';
import { TenancyContext } from '../../tenancy/tenancy.context';
import { Job } from 'bullmq';

describe('EmailProcessor', () => {
  let processor: EmailProcessor;
  let tenancyContext: TenancyContext;

  const mockTenancyContext = {
    run: jest.fn().mockImplementation((store, cb) => cb()),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EmailProcessor,
        {
          provide: TenancyContext,
          useValue: mockTenancyContext,
        },
      ],
    }).compile();

    processor = module.get<EmailProcessor>(EmailProcessor);
    tenancyContext = module.get<TenancyContext>(TenancyContext);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(processor).toBeDefined();
  });

  it('should execute processTenantJob within tenancy context if tenantId is present in job data', async () => {
    const mockJob = {
      id: 'job-1',
      data: {
        to: 'test@user.com',
        subject: 'Welcome',
        tenantId: 'tenant-abc',
      },
    } as unknown as Job<any, any, string>;

    const result = await processor.process(mockJob);

    expect(mockTenancyContext.run).toHaveBeenCalledWith({ tenantId: 'tenant-abc' }, expect.any(Function));
    expect(result).toEqual({ success: true, dispatchedTo: 'test@user.com' });
  });

  it('should execute processTenantJob directly if tenantId is absent in job data', async () => {
    const mockJob = {
      id: 'job-2',
      data: {
        to: 'test@user.com',
        subject: 'Welcome',
      },
    } as unknown as Job<any, any, string>;

    const result = await processor.process(mockJob);

    expect(mockTenancyContext.run).not.toHaveBeenCalled();
    expect(result).toEqual({ success: true, dispatchedTo: 'test@user.com' });
  });
});
