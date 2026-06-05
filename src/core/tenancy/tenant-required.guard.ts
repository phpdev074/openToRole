import { CanActivate, ExecutionContext, Injectable, BadRequestException } from '@nestjs/common';
import { TenancyContext } from './tenancy.context';

/**
 * Guard that enforces the presence of a tenant ID in the request context.
 * Throws a BadRequestException if the tenant ID is missing.
 */
@Injectable()
export class TenantRequiredGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const tenantId = TenancyContext.getTenantId();
    if (!tenantId) {
      throw new BadRequestException('x-tenant-id header is required to access this resource');
    }
    return true;
  }
}
