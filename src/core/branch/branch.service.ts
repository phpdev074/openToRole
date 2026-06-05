import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { CreateBranchDto } from './dto/create-branch.dto';
import { UpdateBranchDto } from './dto/update-branch.dto';

@Injectable()
export class BranchService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Creates a new branch under the active tenant context.
   * Note: tenantId is automatically injected by the Prisma Client Extension.
   */
  async create(dto: CreateBranchDto) {
    return this.prisma.branch.create({
      data: {
        name: dto.name.trim(),
        city: dto.city ? dto.city.trim() : null,
        address: dto.address ? dto.address.trim() : null,
        tenantId: undefined as any, // Injected dynamically at runtime by Prisma Extension
      },
    });
  }

  /**
   * Returns all active branches for the current tenant.
   * Note: tenantId filtering is automatically handled by the Prisma Client Extension.
   */
  async findAll() {
    return this.prisma.branch.findMany({
      where: {
        deletedAt: null,
      },
      orderBy: {
        createdAt: 'asc',
      },
    });
  }

  /**
   * Finds a specific active branch for the current tenant.
   * Note: tenantId scoping is automatically handled by the Prisma Client Extension.
   */
  async findOne(id: string) {
    const branch = await this.prisma.branch.findFirst({
      where: {
        id,
        deletedAt: null,
      },
    });

    if (!branch) {
      throw new NotFoundException(`Branch with ID '${id}' not found`);
    }

    return branch;
  }

  /**
   * Updates a branch configuration, scoped to the current tenant.
   * Note: tenantId checking is automatically handled by the Prisma Client Extension.
   */
  async update(id: string, dto: UpdateBranchDto) {
    // Ensure the branch exists and belongs to the current tenant
    await this.findOne(id);

    return this.prisma.branch.update({
      where: { id },
      data: {
        name: dto.name ? dto.name.trim() : undefined,
        city: dto.city !== undefined ? (dto.city ? dto.city.trim() : null) : undefined,
        address: dto.address !== undefined ? (dto.address ? dto.address.trim() : null) : undefined,
      },
    });
  }

  /**
   * Soft deletes a branch, scoped to the current tenant.
   */
  async remove(id: string) {
    // Ensure the branch exists and belongs to the current tenant
    await this.findOne(id);

    await this.prisma.branch.update({
      where: { id },
      data: {
        deletedAt: new Date(),
      },
    });

    return { success: true, message: `Branch with ID '${id}' successfully deleted` };
  }
}
