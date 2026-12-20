// Public surface of the connecting feature (PRD: features/browser-extension/connecting.md).
export { GetConnectionState } from './application/get-connection-state';
export { ProbeServer } from './application/probe-server';
export type { ConnectionState } from './domain/connection';
export { ADDRESS_TIMEOUT_MS, type OriginAnswer, type ProbeOutcome } from './domain/probe';
export {
  candidateOrigins,
  hostPermissionPattern,
  parseServerAddress,
  type AddressError,
  type ServerAddress,
} from './domain/server-address';
export type { ServerInfo } from './domain/server-info';
export type { ConnectionStore } from './ports/connection-store';
export type { ServerInfoReader } from './ports/server-info-reader';
