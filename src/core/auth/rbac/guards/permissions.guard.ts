import { CanActivate, ExecutionContext, Injectable, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PERMISSIONS_KEY } from '../decorators/permissions.decorator';

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredPermissions = this.reflector.getAllAndOverride<string[]>(PERMISSIONS_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!requiredPermissions || requiredPermissions.length === 0) {
      return true;
    }

    const req = context.switchToHttp().getRequest();
    const userPermissions: string[] = req.permissions || [];

    // Wildcard bypass (e.g. SUPER_ADMIN gets '*' in PermissionsMiddleware)
    if (userPermissions.includes('*')) {
      return true;
    }

    const hasAllPermissions = requiredPermissions.every(p => userPermissions.includes(p));
    if (!hasAllPermissions) {
      throw new ForbiddenException('You do not have the required permissions to access this resource');
    }

    return true;
  }
}
