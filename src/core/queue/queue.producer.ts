import { Injectable } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { TenancyContext } from '../tenancy/tenancy.context';

@Injectable()
export class QueueProducerService {
  constructor(
    @InjectQueue('email') private readonly emailQueue: Queue,
    @InjectQueue('notification') private readonly notificationQueue: Queue,
    @InjectQueue('report') private readonly reportQueue: Queue,
  ) {}

  /**
   * Adds an email sending job to the queue.
   */
  async sendEmail(data: { to: string; subject: string; body: string; [key: string]: any }, tenantId?: string) {
    const jobData = this.getJobDataWithTenant(data, tenantId);
    return this.emailQueue.add('send', jobData);
  }

  /**
   * Adds a notification trigger job to the queue.
   */
  async sendNotification(data: { userId: string; message: string; type: string; [key: string]: any }, tenantId?: string) {
    const jobData = this.getJobDataWithTenant(data, tenantId);
    return this.notificationQueue.add('send', jobData);
  }

  /**
   * Adds a report generation job to the queue.
   */
  async generateReport(data: { reportType: string; filters: any; [key: string]: any }, tenantId?: string) {
    const jobData = this.getJobDataWithTenant(data, tenantId);
    return this.reportQueue.add('generate', jobData);
  }

  /**
   * Automatically merges the active tenant context (if available) into the job payload.
   */
  private getJobDataWithTenant(data: any, tenantId?: string) {
    return {
      ...data,
      tenantId: tenantId || TenancyContext.getTenantId() || null,
    };
  }
}
