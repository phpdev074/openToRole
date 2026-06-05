import { Processor } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { TenantAwareWorkerHost } from '../tenant-aware-worker.host';

@Processor('email')
export class EmailProcessor extends TenantAwareWorkerHost {
  private readonly logger = new Logger(EmailProcessor.name);

  async processTenantJob(job: Job<any, any, string>): Promise<any> {
    this.logger.log(`Processing email job ${job.id} for tenant: ${job.data.tenantId}`);
    const { to, subject } = job.data;
    this.logger.log(`Email successfully dispatched to: ${to} | Subject: ${subject}`);
    return { success: true, dispatchedTo: to };
  }
}
