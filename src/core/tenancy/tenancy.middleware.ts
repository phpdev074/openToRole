import { Injectable, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { TenancyContext } from './tenancy.context';
import { WhiteLabelService } from './white-label.service';

@Injectable()
export class TenancyMiddleware implements NestMiddleware {
  constructor(
    private readonly tenancyContext: TenancyContext,
    private readonly whiteLabelService: WhiteLabelService,
  ) {}

  async use(req: Request, res: Response, next: NextFunction) {
    let tenantId: string | undefined = undefined;

    // 1. Resolve tenant via White Label Hostname (Custom Domain / Subdomain)
    try {
      const hostname = req.hostname;
      if (hostname) {
        const whiteLabelConfig = await this.whiteLabelService.resolveTenant(hostname);
        if (whiteLabelConfig) {
          tenantId = whiteLabelConfig.id;
          // Attach branding configuration to the request
          (req as any).whiteLabel = {
            name: whiteLabelConfig.name,
            logo: whiteLabelConfig.logo,
            themeColor: whiteLabelConfig.themeColor,
          };
        }
      }
    } catch (err) {
      // Fallback silently if lookup throws
    }

    // 2. Fallback: Extract from headers
    if (!tenantId) {
      tenantId = req.headers['x-tenant-id'] as string;
    }

    // 3. Fallback: Extract from JWT Token payload
    if (!tenantId) {
      const authHeader = req.headers['authorization'];
      if (authHeader && authHeader.startsWith('Bearer ')) {
        const token = authHeader.split(' ')[1];
        try {
          const payloadPart = token.split('.')[1];
          const decodedPayload = JSON.parse(Buffer.from(payloadPart, 'base64').toString('utf-8'));
          if (decodedPayload && decodedPayload.tenantId) {
            tenantId = decodedPayload.tenantId;
          }
        } catch (err) {
          // Ignore
        }
      }
    }

    if (!tenantId) {
      // Continue execution chain without tenancy context if unresolvable
      return next();
    }

    // Attach tenantId to the request object
    (req as any).tenantId = tenantId;

    // Wrap execution chain within the AsyncLocalStorage store
    this.tenancyContext.run({ tenantId }, () => {
      next();
    });
  }
}
