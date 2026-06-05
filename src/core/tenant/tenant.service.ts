import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { CreateTenantDto } from './dto/create-tenant.dto';
import { UpdateTenantDto } from './dto/update-tenant.dto';

@Injectable()
export class TenantService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Creates a new tenant, verifying uniqueness of slug, domain, and subdomain.
   */
  async create(dto: CreateTenantDto) {
    const slug = dto.slug.toLowerCase().trim();
    const domain = dto.domain ? dto.domain.toLowerCase().trim() : null;
    const subdomain = dto.subdomain ? dto.subdomain.toLowerCase().trim() : null;

    // Check slug, domain, and subdomain uniqueness in parallel
    const checks = await this.prisma.tenant.findFirst({
      where: {
        OR: [
          { slug },
          domain ? { domain } : {},
          subdomain ? { subdomain } : {},
        ].filter(Boolean),
        deletedAt: null,
      },
    });

    if (checks) {
      if (checks.slug === slug) {
        throw new ConflictException(`Tenant slug '${slug}' is already taken`);
      }
      if (domain && checks.domain === domain) {
        throw new ConflictException(`Tenant domain '${domain}' is already registered`);
      }
      if (subdomain && checks.subdomain === subdomain) {
        throw new ConflictException(`Tenant subdomain '${subdomain}' is already registered`);
      }
    }

    return this.prisma.tenant.create({
      data: {
        name: dto.name.trim(),
        slug,
        logo: dto.logo,
        domain,
        subdomain,
        themeColor: dto.themeColor,
        status: dto.status,
      },
    });
  }

  /**
   * Returns all active (non-soft-deleted) tenants.
   */
  async findAll() {
    return this.prisma.tenant.findMany({
      where: {
        deletedAt: null,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  /**
   * Finds a specific active tenant.
   */
  async findOne(id: string) {
    const tenant = await this.prisma.tenant.findFirst({
      where: {
        id,
        deletedAt: null,
      },
    });

    if (!tenant) {
      throw new NotFoundException(`Tenant with ID '${id}' not found`);
    }

    return tenant;
  }

  /**
   * Updates tenant settings, validating unique constraints.
   */
  async update(id: string, dto: UpdateTenantDto) {
    // Ensure tenant exists and is active
    const tenant = await this.findOne(id);

    const slug = dto.slug ? dto.slug.toLowerCase().trim() : undefined;
    const domain = dto.domain ? dto.domain.toLowerCase().trim() : dto.domain === null ? null : undefined;
    const subdomain = dto.subdomain ? dto.subdomain.toLowerCase().trim() : dto.subdomain === null ? null : undefined;

    // Check unique constraints for updated fields
    if (slug || domain || subdomain) {
      const conflictChecks = await this.prisma.tenant.findFirst({
        where: {
          NOT: { id },
          OR: [
            slug ? { slug } : {},
            domain ? { domain } : {},
            subdomain ? { subdomain } : {},
          ].filter(Boolean),
          deletedAt: null,
        },
      });

      if (conflictChecks) {
        if (slug && conflictChecks.slug === slug) {
          throw new ConflictException(`Tenant slug '${slug}' is already taken`);
        }
        if (domain && conflictChecks.domain === domain) {
          throw new ConflictException(`Tenant domain '${domain}' is already registered`);
        }
        if (subdomain && conflictChecks.subdomain === subdomain) {
          throw new ConflictException(`Tenant subdomain '${subdomain}' is already registered`);
        }
      }
    }

    return this.prisma.tenant.update({
      where: { id },
      data: {
        name: dto.name ? dto.name.trim() : undefined,
        slug,
        logo: dto.logo !== undefined ? dto.logo : undefined,
        domain,
        subdomain,
        themeColor: dto.themeColor !== undefined ? dto.themeColor : undefined,
        status: dto.status !== undefined ? dto.status : undefined,
      },
    });
  }

  /**
   * Soft deletes a tenant by marking deletedAt.
   */
  async remove(id: string) {
    // Ensure tenant exists
    await this.findOne(id);

    await this.prisma.tenant.update({
      where: { id },
      data: {
        deletedAt: new Date(),
      },
    });

    return { success: true, message: `Tenant with ID '${id}' successfully deleted` };
  }
}
