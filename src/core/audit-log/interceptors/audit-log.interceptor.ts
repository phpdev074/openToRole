import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  Logger,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { AUDIT_LOG_TRACK_KEY, AuditLogTrackOptions } from '../decorators/audit-log.decorator';
import { AuditLogService } from '../audit-log.service';
import { TenancyContext } from '../../tenancy/tenancy.context';

@Injectable()
export class AuditLogInterceptor implements NestInterceptor {
  private readonly logger = new Logger(AuditLogInterceptor.name);

  constructor(
    private readonly reflector: Reflector,
    private readonly auditLogService: AuditLogService,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const trackOptions = this.reflector.get<AuditLogTrackOptions>(
      AUDIT_LOG_TRACK_KEY,
      context.getHandler(),
    );

    // If endpoint is not decorated, bypass auditing
    if (!trackOptions) {
      return next.handle();
    }

    const httpContext = context.switchToHttp();
    const request = httpContext.getRequest();

    // Extract actor and tenant details from request synchronously
    const tenantId = request.tenantId || request.user?.tenantId || TenancyContext.getTenantId();
    const userId = request.user?.id || null;

    return next.handle().pipe(
      tap({
        next: (response) => {
          // Asynchronously perform audit log persist to avoid blocking the client response
          this.logAction(trackOptions, request, response, tenantId, userId).catch((err) => {
            this.logger.error(`Failed to write audit log: ${err.message}`, err.stack);
          });
        },
      }),
    );
  }

  private async logAction(
    options: AuditLogTrackOptions,
    request: any,
    response: any,
    requestTenantId: string | undefined,
    actorUserId: string | null,
  ): Promise<void> {
    // Resolve tenantId from request context, or fallback to response (e.g. for registration)
    const tenantId = requestTenantId || response?.tenantId || response?.data?.tenantId;
    if (!tenantId) {
      this.logger.warn(`Could not resolve tenantId for audit logging of action: ${options.action}`);
      return;
    }

    // Build metadata payload
    const metadata = {
      params: request.params,
      query: request.query,
      body: this.sanitize(request.body),
      response: this.sanitize(response),
    };

    // 1. Log the main action
    await this.auditLogService.create({
      tenantId,
      userId: actorUserId,
      module: options.module,
      action: options.action,
      metadata,
    });

    // 2. Automatically log ROLE_ASSIGNED if applicable (e.g. during USER_CREATED or USER_UPDATED)
    const targetUserId = response?.id || request.params?.id || null;
    const roleId = request.body?.roleId || response?.role?.id || null;

    if (
      (options.action === 'USER_CREATED' || options.action === 'USER_UPDATED') &&
      roleId &&
      targetUserId
    ) {
      await this.auditLogService.create({
        tenantId,
        userId: actorUserId,
        module: 'USER',
        action: 'ROLE_ASSIGNED',
        metadata: {
          targetUserId,
          roleId,
          assignedAt: new Date().toISOString(),
        },
      });
    }
  }

  /**
   * Sanitizes request/response objects to remove sensitive credentials (e.g. passwords, refresh tokens).
   */
  private sanitize(data: any): any {
    if (!data || typeof data !== 'object') {
      return data;
    }

    if (Array.isArray(data)) {
      return data.map((item) => this.sanitize(item));
    }

    const sensitiveKeys = [
      'password',
      'passwordHash',
      'refreshTokenHash',
      'token',
      'accessToken',
      'refreshToken',
      'secret',
    ];

    const sanitized = { ...data };
    for (const key of Object.keys(sanitized)) {
      if (sensitiveKeys.includes(key.toLowerCase()) || sensitiveKeys.some(sk => key.toLowerCase().includes(sk))) {
        sanitized[key] = '[REDACTED]';
      } else if (typeof sanitized[key] === 'object') {
        sanitized[key] = this.sanitize(sanitized[key]);
      }
    }
    return sanitized;
  }
}
