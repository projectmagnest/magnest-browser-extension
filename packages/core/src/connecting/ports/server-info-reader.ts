import type { OriginAnswer } from '../domain/probe';

/** Reads `GET /api/v1/server/info` at one origin. Never throws: failures are `no-answer` or `not-magnest`. */
export interface ServerInfoReader {
  read(origin: string, options: { readonly timeoutMs: number }): Promise<OriginAnswer>;
}
