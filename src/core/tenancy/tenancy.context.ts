import { Injectable } from '@nestjs/common';
import { AsyncLocalStorage } from 'async_hooks';

export interface TenancyStore {
  tenantId: string;
}

@Injectable()
export class TenancyContext {
  private static readonly asyncLocalStorage = new AsyncLocalStorage<TenancyStore>();

  /**
   * Retrieves the current tenancy store from async local storage.
   */
  static getStore(): TenancyStore | undefined {
    return this.asyncLocalStorage.getStore();
  }

  /**
   * Helper to retrieve the current tenant ID.
   */
  static getTenantId(): string | undefined {
    return this.getStore()?.tenantId;
  }

  /**
   * Runs a callback within the context of a given tenancy store.
   */
  run(store: TenancyStore, callback: () => void | Promise<void>) {
    return TenancyContext.asyncLocalStorage.run(store, callback);
  }
}
