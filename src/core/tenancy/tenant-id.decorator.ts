import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { TenancyContext } from './tenancy.context';

/**
 * Parameter decorator to extract the tenant ID from the active request context.
 * Usage: `someControllerMethod(@TenantId() tenantId: string)`
 */
export const TenantId = createParamDecorator(
  (data: unknown, ctx: ExecutionContext): string | undefined => {
    return TenancyContext.getTenantId();
  },
);
