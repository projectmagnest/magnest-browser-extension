import { candidateOrigins, parseServerAddress } from '../domain/server-address';
import { ADDRESS_TIMEOUT_MS, combineAnswers, type OriginAnswer, type ProbeOutcome } from '../domain/probe';
import type { ServerInfoReader } from '../ports/server-info-reader';

/**
 * Checks whether an address the user typed belongs to a Magnest server (first step of EXT-CONN-1). Origins are
 * tried one after the other and the search stops at the first Magnest server.
 */
export class ProbeServer {
  constructor(private readonly reader: ServerInfoReader) {}

  async run(input: string): Promise<ProbeOutcome> {
    const address = parseServerAddress(input);
    if (!address.ok) return { kind: 'invalid-address', reason: address.error };

    const answers: { origin: string; answer: OriginAnswer }[] = [];
    for (const origin of candidateOrigins(address.value)) {
      const answer = await this.reader.read(origin, { timeoutMs: ADDRESS_TIMEOUT_MS });
      answers.push({ origin, answer });
      if (answer.kind === 'magnest') break;
    }
    const combined = combineAnswers(answers);
    return combined.kind === 'found' ? { ...combined, address: address.value } : combined;
  }
}
