import { Module, Global } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { QueueProducerService } from './queue.producer';
import { EmailProcessor } from './processors/email.processor';
import { NotificationProcessor } from './processors/notification.processor';
import { ReportProcessor } from './processors/report.processor';

@Global()
@Module({
  imports: [
    BullModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService) => ({
        connection: {
          host: configService.get<string>('redis.host'),
          port: configService.get<number>('redis.port'),
          password: configService.get<string>('redis.password') || undefined,
        },
        prefix: configService.get<string>('queue.prefix'),
        defaultJobOptions: {
          removeOnComplete: {
            age: 3600, // keep completed jobs for 1 hour
            count: 1000,
          },
          removeOnFail: {
            age: 24 * 3600, // keep failed jobs for 24 hours
            count: 5000,
          },
          attempts: 3,
          backoff: {
            type: 'exponential',
            delay: 1000,
          },
        },
      }),
      inject: [ConfigService],
    }),
    BullModule.registerQueue(
      { name: 'email' },
      { name: 'notification' },
      { name: 'report' },
    ),
  ],
  providers: [
    QueueProducerService,
    EmailProcessor,
    NotificationProcessor,
    ReportProcessor,
  ],
  exports: [BullModule, QueueProducerService],
})
export class QueueModule {}
