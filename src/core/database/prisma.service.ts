import { Injectable, OnModuleDestroy, OnModuleInit, Logger, BeforeApplicationShutdown } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { TenancyContext } from '../tenancy/tenancy.context';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy, BeforeApplicationShutdown {
  private readonly logger = new Logger(PrismaService.name);
  private _extendedClient: any;

  constructor() {
    super({
      log: process.env.NODE_ENV === 'development'
        ? [
            { emit: 'event', level: 'query' },
            { emit: 'stdout', level: 'info' },
            { emit: 'stdout', level: 'warn' },
            { emit: 'stdout', level: 'error' },
          ]
        : [{ emit: 'stdout', level: 'error' }],
    });

    // Query logging in development
    if (process.env.NODE_ENV === 'development') {
      (this as any).$on('query', (e: any) => {
        this.logger.debug(`Query: ${e.query} | Params: ${e.params} | Duration: ${e.duration}ms`);
      });
    }

    // Configure Prisma Client Extension to automatically filter and inject tenant context
    this._extendedClient = this.$extends({
      query: {
        $allModels: {
          async $allOperations({ model, operation, args, query }) {
            // Define list of tenant-bound models requiring strict isolation
            const tenantBoundModels = ['Branch', 'User', 'Role', 'RolePermission', 'AuditLog'];

            if (tenantBoundModels.includes(model)) {
              const tenantId = TenancyContext.getTenantId();

              if (tenantId) {
                const a = args as any;

                if (operation === 'create') {
                  a.data = a.data || {};
                  a.data.tenantId = tenantId;
                } else if (operation === 'createMany') {
                  if (Array.isArray(a.data)) {
                    a.data.forEach((item: any) => {
                      item.tenantId = tenantId;
                    });
                  } else {
                    a.data = a.data || {};
                    a.data.tenantId = tenantId;
                  }
                } else if (operation === 'upsert') {
                  a.where = a.where || {};
                  a.where.tenantId = tenantId;
                  a.create = a.create || {};
                  a.create.tenantId = tenantId;
                } else {
                  a.where = a.where || {};
                  a.where.tenantId = tenantId;
                }
              }
            }
            return query(args);
          },
        },
      },
    });

    // Return a Proxy of the service that intercepts calls and forwards them
    // to the extended client instance, keeping TypeScript autocompletes happy.
    return new Proxy(this, {
      get(target, prop) {
        if (prop === 'onModuleInit') return target.onModuleInit.bind(target);
        if (prop === 'onModuleDestroy') return target.onModuleDestroy.bind(target);
        if (prop === 'beforeApplicationShutdown') return target.beforeApplicationShutdown.bind(target);
        if (prop === 'ping') return target.ping.bind(target);
        if (prop === '_extendedClient') return target._extendedClient;
        return target._extendedClient[prop];
      },
    });
  }

  async onModuleInit() {
    this.logger.log('Connecting to PostgreSQL database...');
    try {
      await this.$connect();
      this.logger.log('Successfully connected to the database.');
    } catch (error) {
      this.logger.error(`Database connection failed: ${error.message}`);
      throw error;
    }
  }

  async onModuleDestroy() {
    this.logger.log('Disconnecting from database on module destroy...');
    await this.$disconnect();
  }

  async beforeApplicationShutdown(signal?: string) {
    this.logger.log(`Received shutdown signal: ${signal || 'none'}. Cleaning up connections...`);
    await this.$disconnect();
    this.logger.log('Database connections closed gracefully.');
  }

  /**
   * Database connection health check.
   * Performs a simple low-overhead query to verify the connection is active.
   */
  async ping(): Promise<{ status: 'up' | 'down'; message?: string; durationMs?: number }> {
    const start = Date.now();
    try {
      await this.$queryRaw`SELECT 1`;
      return {
        status: 'up',
        durationMs: Date.now() - start,
      };
    } catch (error) {
      this.logger.error(`Database health check failed: ${error.message}`);
      return {
        status: 'down',
        message: error.message,
      };
    }
  }
}

