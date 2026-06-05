import { createParamDecorator, ExecutionContext } from '@nestjs/common';

/**
 * Parameter decorator to extract the tenant ID directly from the request object (req.tenantId).
 * Usage: `someControllerMethod(@GetTenantId() tenantId: string)`
 */
export const GetTenantId = createParamDecorator(
  (data: unknown, ctx: ExecutionContext): string | undefined => {
    const request = ctx.switchToHttp().getRequest();
    return request.tenantId;
  },
);
