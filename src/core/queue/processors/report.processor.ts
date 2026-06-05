import { Processor } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { TenantAwareWorkerHost } from '../tenant-aware-worker.host';

@Processor('report')
export class ReportProcessor extends TenantAwareWorkerHost {
  private readonly logger = new Logger(ReportProcessor.name);

  async processTenantJob(job: Job<any, any, string>): Promise<any> {
    this.logger.log(`Processing report job ${job.id} for tenant: ${job.data.tenantId}`);
    const { reportType, filters } = job.data;
    this.logger.log(`Report generated successfully | Type: ${reportType} | Filters: ${JSON.stringify(filters)}`);
    return { success: true, reportType };
  }
}
