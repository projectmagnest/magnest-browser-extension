import type { ConnectedUser } from '../domain/connection';

export interface CodeExchange {
  readonly code: string;
  readonly redirectUri: string;
  readonly clientId: string;
  readonly codeVerifier: string;
}

export interface TokenGrant {
  readonly accessToken: string;
  readonly user: ConnectedUser;
  readonly serverKey: string;
  readonly apiVersion: string;
}

/** Problems the server or the network can report for a call with or for a token. */
export type TokenProblem =
  'no-answer' | 'code-invalid' | 'too-many-attempts' | 'https-required' | 'token-invalid' | 'failed';

export type ExchangeResult =
  { readonly ok: true; readonly grant: TokenGrant } | { readonly ok: false; readonly problem: TokenProblem };
export type WhoAmIResult =
  { readonly ok: true; readonly user: ConnectedUser } | { readonly ok: false; readonly problem: TokenProblem };
export type RevokeResult = { readonly ok: true } | { readonly ok: false; readonly problem: TokenProblem };

/** magnest-core's app token endpoints (`/api/v1/auth/token`). Never throws. */
export interface AppTokenApi {
  exchange(origin: string, request: CodeExchange): Promise<ExchangeResult>;
  whoAmI(origin: string, token: string): Promise<WhoAmIResult>;
  revoke(origin: string, token: string): Promise<RevokeResult>;
}
