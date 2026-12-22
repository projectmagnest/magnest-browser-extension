import type {
  AppTokenApi,
  CodeExchange,
  ConnectedUser,
  ExchangeResult,
  RevokeResult,
  TokenProblem,
  WhoAmIResult,
} from '@magnest-ext/core';
import { SERVER_KEY, user } from '../fixtures';

/** A scripted magnest-core token API. Records every call; tokens in `revoked` answer `token-invalid`. */
export class FakeAppTokenApi implements AppTokenApi {
  readonly exchanges: { origin: string; request: CodeExchange }[] = [];
  readonly revokes: { origin: string; token: string }[] = [];
  readonly whoAmIs: { origin: string; token: string }[] = [];
  exchangeResult: ExchangeResult = {
    ok: true,
    grant: { accessToken: 'mgn_token', user: user(), serverKey: SERVER_KEY, apiVersion: '1.1.0' },
  };
  currentUser: ConnectedUser = user();
  revoked = new Set<string>();
  /** When set, every call fails with this problem. */
  problem: TokenProblem | undefined;

  exchange(origin: string, request: CodeExchange): Promise<ExchangeResult> {
    this.exchanges.push({ origin, request });
    return Promise.resolve(this.problem ? { ok: false, problem: this.problem } : this.exchangeResult);
  }

  whoAmI(origin: string, token: string): Promise<WhoAmIResult> {
    this.whoAmIs.push({ origin, token });
    if (this.problem) return Promise.resolve({ ok: false, problem: this.problem });
    if (this.revoked.has(token)) return Promise.resolve({ ok: false, problem: 'token-invalid' });
    return Promise.resolve({ ok: true, user: this.currentUser });
  }

  revoke(origin: string, token: string): Promise<RevokeResult> {
    this.revokes.push({ origin, token });
    if (this.problem) return Promise.resolve({ ok: false, problem: this.problem });
    this.revoked.add(token);
    return Promise.resolve({ ok: true });
  }
}
