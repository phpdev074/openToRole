import { Processor } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { TenantAwareWorkerHost } from '../tenant-aware-worker.host';

@Processor('notification')
export class NotificationProcessor extends TenantAwareWorkerHost {
  private readonly logger = new Logger(NotificationProcessor.name);

  async processTenantJob(job: Job<any, any, string>): Promise<any> {
    this.logger.log(`Processing notification job ${job.id} for tenant: ${job.data.tenantId}`);
    const { userId, message, type } = job.data;
    this.logger.log(`Notification sent to User: ${userId} | Type: ${type} | Message: ${message}`);
    return { success: true, notifiedUserId: userId };
  }
}
