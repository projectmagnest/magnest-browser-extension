import type { OriginAnswer, ServerInfoReader } from '@magnest-ext/core';

/** Answers per origin from a table; origins not in it do not answer. Records every call. */
export class FakeServerInfoReader implements ServerInfoReader {
  readonly calls: { origin: string; timeoutMs: number }[] = [];

  constructor(private readonly answers: Readonly<Record<string, OriginAnswer>>) {}

  read(origin: string, options: { readonly timeoutMs: number }): Promise<OriginAnswer> {
    this.calls.push({ origin, timeoutMs: options.timeoutMs });
    return Promise.resolve(this.answers[origin] ?? { kind: 'no-answer' });
  }
}
