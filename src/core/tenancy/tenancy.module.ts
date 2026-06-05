import { Module, Global } from '@nestjs/common';
import { TenancyContext } from './tenancy.context';
import { TenantRequiredGuard } from './tenant-required.guard';
import { WhiteLabelService } from './white-label.service';
import { PrismaModule } from '../database/prisma.module';
import { RedisModule } from '../redis/redis.module';

@Global()
@Module({
  imports: [PrismaModule, RedisModule],
  providers: [TenancyContext, TenantRequiredGuard, WhiteLabelService],
  exports: [TenancyContext, TenantRequiredGuard, WhiteLabelService],
})
export class TenancyModule {}
