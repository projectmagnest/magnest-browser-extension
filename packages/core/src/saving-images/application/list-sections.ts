import { BASIC_FEATURES } from '../domain/server-features';
import { SECTION_PAGES_MAX, type SectionChoice, type SectionsAnswer } from '../domain/sections';
import { markSignedOut, signedIn, type SavingDeps } from './deps';

export interface SectionsRequest {
  readonly saveId: string;
  readonly collectionId: string;
}

/**
 * EXT-IMG-2, CORE-SEC-9: the sections of the collection chosen in the popup, all pages (newest first, as the web
 * app). Asked by the popup after it opened, so saving never waits for it. Nothing to offer for a save that is gone,
 * a collection that is not in its list, a server older than API 1.5.0, or a collection deleted meanwhile; `failed`
 * when the server does not answer (the user can still save, into no section).
 */
export class ListSections {
  constructor(private readonly deps: Pick<SavingDeps, 'pending' | 'connections' | 'resolver' | 'sections'>) {}

  async run({ saveId, collectionId }: SectionsRequest): Promise<SectionsAnswer> {
    const view = (await this.deps.pending.get(saveId))?.save.view;
    if (view?.kind !== 'ready' || !(view.features ?? BASIC_FEATURES).sections) return { kind: 'none' };
    const listed = view.collections.entries.some((entry) => entry.kind === 'collection' && entry.id === collectionId);
    if (!listed) return { kind: 'none' };

    const connection = await this.deps.connections.load();
    if (!signedIn(connection)) return { kind: 'failed' };
    const server = await this.deps.resolver.first(connection.addresses, connection.serverKey);
    if (!server) return { kind: 'failed' };

    const all = await this.allPages(server.origin, connection.token, collectionId);
    if (all === 'token-invalid') {
      await markSignedOut(this.deps.connections, connection.token);
      return { kind: 'failed' };
    }
    if (all === 'failed' || all === 'gone') return all === 'gone' ? { kind: 'none' } : { kind: 'failed' };
    // Only sections of this collection are ever offered for it.
    const sections = all.filter((section) => section.collectionId === collectionId);
    return sections.length === 0 ? { kind: 'none' } : { kind: 'sections', sections };
  }

  private async allPages(
    origin: string,
    token: string,
    collectionId: string,
  ): Promise<readonly SectionChoice[] | 'token-invalid' | 'failed' | 'gone'> {
    let restarted = false;
    let sections: SectionChoice[] = [];
    let after: string | undefined;
    let pages = 0;
    while (pages < SECTION_PAGES_MAX) {
      pages += 1;
      const result = await this.deps.sections.listSections(origin, token, collectionId, after);
      if (result.ok) {
        sections = [...sections, ...result.value.sections];
        if (result.value.next === undefined) break;
        after = result.value.next;
      } else if (result.problem === 'cursor-invalid' && !restarted) {
        // A cursor the server no longer accepts: the list is loaded from the start once more.
        restarted = true;
        sections = [];
        after = undefined;
        pages = 0;
      } else {
        if (result.problem === 'collection-not-found') return 'gone';
        return result.problem === 'token-invalid' ? 'token-invalid' : 'failed';
      }
    }
    return dedupe(sections);
  }
}

/** A section added while the pages were read can appear twice; the first one counts. */
function dedupe(sections: readonly SectionChoice[]): readonly SectionChoice[] {
  const seen = new Set<string>();
  return sections.filter((section) => !seen.has(section.id) && seen.add(section.id));
}
