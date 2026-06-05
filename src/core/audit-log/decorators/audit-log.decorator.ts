import { SetMetadata } from '@nestjs/common';

export const AUDIT_LOG_TRACK_KEY = 'audit_log_track';

export interface AuditLogTrackOptions {
  action: string;
  module: string;
}

export const AuditLogTrack = (options: AuditLogTrackOptions) =>
  SetMetadata(AUDIT_LOG_TRACK_KEY, options);
