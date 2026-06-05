import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { RedisService } from '../redis/redis.service';

export interface WhiteLabelConfig {
  id: string;
  name: string;
  slug: string;
  logo: string | null;
  themeColor: string | null;
  domain: string | null;
  subdomain: string | null;
}

@Injectable()
export class WhiteLabelService {
  private readonly logger = new Logger(WhiteLabelService.name);
  private readonly cacheTtl = 3600; // Cache white label mapping for 1 hour

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  /**
   * Resolves white-label configuration by looking up custom domain or subdomain.
   * Results are cached in Redis to ensure high performance on repeated requests.
   */
  async resolveTenant(hostname: string): Promise<WhiteLabelConfig | null> {
    const cleanHostname = hostname.toLowerCase().trim();
    const cacheKey = `white-label:${cleanHostname}`;

    // 1. Try fetching from Redis cache
    try {
      const cached = await this.redis.get<WhiteLabelConfig>(cacheKey);
      if (cached) {
        return cached;
      }
    } catch (err) {
      this.logger.error(`Failed to read white-label cache for ${cleanHostname}: ${err.message}`);
    }

    // 2. Query Database
    const tenant = await this.findTenantByHostname(cleanHostname);
    if (!tenant) {
      return null;
    }

    const config: WhiteLabelConfig = {
      id: tenant.id,
      name: tenant.name,
      slug: tenant.slug,
      logo: tenant.logo,
      themeColor: tenant.themeColor,
      domain: tenant.domain,
      subdomain: tenant.subdomain,
    };

    // 3. Cache the resolved config in Redis
    try {
      await this.redis.set(cacheKey, config, this.cacheTtl);
    } catch (err) {
      this.logger.error(`Failed to write white-label cache for ${cleanHostname}: ${err.message}`);
    }

    return config;
  }

  /**
   * Helper to perform database resolution: Custom Domain -> Subdomain -> Slug mapping.
   */
  private async findTenantByHostname(hostname: string) {
    // Check if hostname matches any custom domain directly
    let tenant = await this.prisma.tenant.findFirst({
      where: {
        domain: hostname,
        deletedAt: null,
      },
    });

    if (tenant) {
      return tenant;
    }

    // Fallback: extract subdomain and check against subdomain or slug fields
    const subdomain = this.extractSubdomain(hostname);
    if (subdomain) {
      tenant = await this.prisma.tenant.findFirst({
        where: {
          OR: [
            { subdomain },
            { slug: subdomain },
          ],
          deletedAt: null,
        },
      });

      if (tenant) {
        return tenant;
      }
    }

    return null;
  }

  /**
   * Extracts subdomain from hostname, supporting localhosts and typical top-level domain split.
   */
  private extractSubdomain(hostname: string): string | null {
    const parts = hostname.split('.');

    if (parts.length <= 1) {
      return null;
    }

    // Support local testing (e.g. tenant1.localhost)
    if (parts[parts.length - 1] === 'localhost') {
      return parts[0];
    }

    // Ignore IP address hostnames
    if (/^[0-9.]+$/.test(hostname)) {
      return null;
    }

    // e.g. tenant1.platform.com -> tenant1
    if (parts.length >= 3) {
      return parts[0];
    }

    return null;
  }
}
