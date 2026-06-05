import { Inject } from '@nestjs/common';
import { WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { TenancyContext } from '../tenancy/tenancy.context';

/**
 * Base Worker Host class that automatically sets up the AsyncLocalStorage
 * tenancy context for background jobs if `tenantId` is passed in the job data.
 */
export abstract class TenantAwareWorkerHost extends WorkerHost {
  @Inject(TenancyContext)
  private readonly tenancyContext: TenancyContext;

  /**
   * Method that child workers must implement to process jobs.
   * Runs within the tenancy context of the job's tenant.
   */
  abstract processTenantJob(job: Job<any, any, string>): Promise<any>;

  async process(job: Job<any, any, string>): Promise<any> {
    const tenantId = job.data?.tenantId;

    if (!tenantId) {
      // Execute without tenancy context if tenant ID is not present
      return this.processTenantJob(job);
    }

    // Wrap the process run in the tenant's AsyncLocalStorage context
    return this.tenancyContext.run({ tenantId }, () => {
      return this.processTenantJob(job);
    });
  }
}
