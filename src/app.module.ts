import { Module, NestModule, MiddlewareConsumer } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import configuration from './config/configuration';
import { validate } from './config/env.validation';
import { TenancyModule } from './core/tenancy/tenancy.module';
import { TenancyMiddleware } from './core/tenancy/tenancy.middleware';
import { PrismaModule } from './core/database/prisma.module';
import { RedisModule } from './core/redis/redis.module';
import { QueueModule } from './core/queue/queue.module';
import { AuthModule } from './core/auth/auth.module';
import { TenantModule } from './core/tenant/tenant.module';
import { BranchModule } from './core/branch/branch.module';
import { PermissionsMiddleware } from './core/auth/rbac/middlewares/permissions.middleware';
import { UserModule } from './core/user/user.module';
import { AuditLogModule } from './core/audit-log/audit-log.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
      validate,
    }),
    ThrottlerModule.forRoot([
      {
        name: 'burst',
        ttl: 1000, // 1 second
        limit: 10,  // max 10 requests per second
      },
      {
        name: 'standard',
        ttl: 60000, // 1 minute
        limit: 100, // max 100 requests per minute
      },
    ]),
    TenancyModule,
    PrismaModule,
    RedisModule,
    QueueModule,
    AuthModule,
    TenantModule,
    BranchModule,
    UserModule,
    AuditLogModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer
      .apply(TenancyMiddleware, PermissionsMiddleware)
      .forRoutes('*path');
  }
}
