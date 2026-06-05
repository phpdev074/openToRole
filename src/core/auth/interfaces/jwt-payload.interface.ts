export interface JwtPayload {
  userId: string;
  tenantId: string;
  branchId?: string | null;
  role: string;
}
