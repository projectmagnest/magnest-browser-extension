// Public surface of the connecting feature (PRD: features/browser-extension/connecting.md).
export { CheckConnection, type ConnectionCheck } from './application/check-connection';
export { FinishConnecting, type FinishOutcome, type SignInWindowResult } from './application/finish-connecting';
export { GetConnectionState } from './application/get-connection-state';
export {
  AddAddress,
  DismissLocalHint,
  MoveAddress,
  RemoveAddress,
  type AddressChange,
} from './application/manage-addresses';
export { ProbeServer } from './application/probe-server';
export { ResolveServer, type AddressResult, type InUse } from './application/resolve-server';
export { ChangeServer, SignOut, type ChangeServerOutcome } from './application/sign-out';
export { StartConnecting, StartSigningInAgain, type StartOutcome } from './application/start-connecting';
export { RetryRevocations, TokenRevoker } from './application/token-revoker';
export { compareVersions, isApiSupported, MIN_API_VERSION } from './domain/api-version';
export {
  authorizeUrl,
  CLIENT_ID,
  SCOPES,
  SIGN_IN_TIMEOUT_MS,
  type ConnectConfig,
  type Platform,
} from './domain/connect-request';
export {
  toConnectionState,
  type AddressCheck,
  type AddressStatus,
  type ConnectedUser,
  type Connection,
  type ConnectionDetails,
  type ConnectionState,
  type PendingRevocation,
} from './domain/connection';
export { NONCE_BYTES, proofMessage } from './domain/identity';
export { isLocalAddress } from './domain/local-address';
export { ADDRESS_TIMEOUT_MS, type OriginAnswer, type ProbeOutcome } from './domain/probe';
export {
  candidateOrigins,
  hostPermissionOrigins,
  parseServerAddress,
  type AddressError,
  type ServerAddress,
} from './domain/server-address';
export type { ServerIdentityKey, ServerInfo } from './domain/server-info';
export type {
  AppTokenApi,
  CodeExchange,
  ExchangeResult,
  RevokeResult,
  TokenGrant,
  TokenProblem,
  WhoAmIResult,
} from './ports/app-token-api';
export type { ConnectionStore } from './ports/connection-store';
export type { Crypto } from './ports/crypto';
export type { IdentityProver, ProofAnswer } from './ports/identity-prover';
export type { PendingSignIn, PendingSignInStore } from './ports/pending-sign-in-store';
export type { QueueInfo } from './ports/queue-info';
export type { ServerInfoReader } from './ports/server-info-reader';
