import { checkCollectionName, type CollectionName, type CollectionTarget } from '../domain/collections';
import type { NotSavedReason, PendingSave, SaveChoice, SaveMode, SaveOutcome } from '../domain/save';
import type { SectionChoice } from '../domain/sections';
import { BASIC_FEATURES } from '../domain/server-features';
import type { UploadProblem } from '../ports/server-api';
import { err, ok, type Result } from '../../shared';
import { markSignedOut, signedIn, type SavingDeps } from './deps';

export interface SaveRequest {
  readonly id: string;
  readonly choice: SaveChoice;
  readonly mode: SaveMode;
  /** The section chosen under the list (CORE-SEC-9); sent only when it belongs to the chosen collection. */
  readonly section?: SectionChoice;
}

type Server = { readonly origin: string; readonly token: string };

/**
 * "Save" in the popup (EXT-IMG-1, 2, 4, 6, 7): remembers the choice, creates the new collection if one was named,
 * uploads the image with its idempotency key, the page as source and the screenshot mark. A duplicate or a failed
 * try keeps the pending save, for "Save anyway" and "Try again" (`resend`); the same key makes sure the server
 * never keeps the image twice.
 */
export class SaveImage {
  constructor(private readonly deps: SavingDeps) {}

  async run(request: SaveRequest): Promise<SaveOutcome> {
    const stored = await this.deps.pending.get(request.id);
    if (!stored?.bytes || stored.save.view.kind !== 'ready') return { kind: 'gone' };
    const view = stored.save.view;

    let target = request.choice;
    if (target.kind === 'new') {
      const existing = view.collections.entries.flatMap((e): CollectionName[] =>
        e.kind === 'collection' ? [{ id: e.id, name: e.name }] : [],
      );
      const name = checkCollectionName(target.name, existing);
      if (!name.ok) return { kind: 'name-problem', problem: name.error };
      target = { kind: 'new', name: name.value };
    }
    // EXT-IMG-4: without the switch, originals are turned off (a save stored by an older version of the extension:
    // a screenshot, saved as it is).
    const mode: SaveMode = view.modeSwitch ? request.mode : view.originalsAllowed === false ? 'compressed' : 'original';

    const serverKey = stored.save.serverKey;
    const { lastCollectionId, ...kept } = await this.deps.preferences.load(serverKey);
    const last = target.kind === 'collection' ? target.id : target.kind === 'new' ? lastCollectionId : undefined;
    await this.deps.preferences.save(serverKey, {
      ...kept,
      ...(last === undefined ? {} : { lastCollectionId: last }),
      ...(view.modeSwitch ? { mode } : {}),
    });
    // Never a section of another collection, also when the popup's answers came in another order (EXT-IMG-2).
    const section =
      request.section &&
      (view.features ?? BASIC_FEATURES).sections &&
      target.kind === 'collection' &&
      request.section.collectionId === target.id
        ? { id: request.section.id, name: request.section.name }
        : undefined;
    const save: PendingSave = { ...stored.save, sent: { target, mode, ...(section ? { section } : {}) } };
    await this.deps.pending.update(save);
    return this.send(save, stored.bytes, 'hold');
  }

  /** "Save anyway" after a duplicate (`save`), or "Try again" after a failure (`hold`) (EXT-IMG-6, 7). */
  async resend(id: string, duplicates: 'hold' | 'save'): Promise<SaveOutcome> {
    const stored = await this.deps.pending.get(id);
    if (!stored?.bytes || !stored.save.sent) return { kind: 'gone' };
    return this.send(stored.save, stored.bytes, duplicates);
  }

  private async send(save: PendingSave, bytes: Uint8Array, duplicates: 'hold' | 'save'): Promise<SaveOutcome> {
    const connection = await this.deps.connections.load();
    if (!signedIn(connection)) return { kind: 'signed-out' };
    const inUse = await this.deps.resolver.first(connection.addresses, connection.serverKey);
    if (!inUse) return { kind: 'not-saved', reason: 'no-answer', canRetry: true };
    const server: Server = { origin: inUse.origin, token: connection.token };

    const target = await this.collectionFor(save, server);
    return target.ok ? this.upload(save, bytes, server, target.value, duplicates) : target.error;
  }

  /** The target of the save; a new collection is created first (once: its id is kept in the pending save). */
  private async collectionFor(save: PendingSave, server: Server): Promise<Result<CollectionTarget, SaveOutcome>> {
    const sent = save.sent;
    if (!sent) return err({ kind: 'gone' });
    if (sent.target.kind !== 'new') return ok(sent.target);
    const created = await this.deps.collections.create(server.origin, server.token, sent.target.name);
    if (!created.ok) {
      switch (created.problem) {
        case 'name-invalid':
          return err({ kind: 'name-problem', problem: 'too-long' });
        case 'name-reserved':
          return err({ kind: 'name-problem', problem: 'reserved' });
        case 'name-taken':
          return err({ kind: 'name-problem', problem: 'taken' });
        case 'token-invalid':
          await markSignedOut(this.deps.connections, server.token);
          return err({ kind: 'signed-out' });
        case 'no-answer':
          return err({ kind: 'not-saved', reason: 'no-answer', canRetry: true });
        case 'failed':
          return err({ kind: 'not-saved', reason: 'failed', canRetry: true });
      }
    }
    const target: CollectionTarget = { kind: 'collection', id: created.value.id, name: created.value.name };
    await this.deps.pending.update({ ...save, sent: { ...sent, target } });
    const kept = await this.deps.preferences.load(save.serverKey);
    await this.deps.preferences.save(save.serverKey, { ...kept, lastCollectionId: target.id });
    return ok(target);
  }

  private async upload(
    save: PendingSave,
    bytes: Uint8Array,
    server: Server,
    target: CollectionTarget,
    duplicates: 'hold' | 'save',
  ): Promise<SaveOutcome> {
    const result = await this.deps.uploader.upload(
      server.origin,
      server.token,
      {
        mode: save.sent?.mode ?? 'original',
        ...(target.kind === 'collection' ? { collectionId: target.id } : {}),
        ...(target.kind === 'collection' && save.sent?.section ? { sectionId: save.sent.section.id } : {}),
        duplicates,
        fileName: save.fileName,
        ...(isWebAddress(save.pageUrl) ? { sourceUrl: save.pageUrl } : {}),
        screenshot: save.view.kind === 'ready' && save.view.image.screenshot !== undefined,
        idempotencyKey: save.idempotencyKey,
      },
      bytes,
    );
    // `/items/{id}` is the web app's only address for an item; `in=collection` opens it inside a collection.
    const itemUrl = (itemId: string) => `${server.origin}/items/${encodeURIComponent(itemId)}`;
    const collectionUrl = (collectionId: string) => `${server.origin}/collections/${encodeURIComponent(collectionId)}`;
    const sent = save.sent;
    switch (result.kind) {
      case 'saved':
        await this.deps.pending.delete(save.id);
        return {
          kind: 'saved',
          itemUrl: itemUrl(result.itemId),
          target,
          ...(sent?.mode === 'original' && result.storedAs === 'compressed' ? { compressedByServer: true } : {}),
          ...(sent?.section ? { section: sent.section.name } : {}),
          ...(sent?.sectionGone === undefined ? {} : { sectionGone: sent.sectionGone }),
          // Hidden as the server listed it when the popup opened; the answer itself does not say (PRD updates).
          ...(target.kind === 'collection' && target.hidden ? { collectionUrl: collectionUrl(target.id) } : {}),
        };
      case 'duplicate':
        if (result.collectionId === undefined) return { kind: 'duplicate', itemUrl: itemUrl(result.itemId) };
        return {
          kind: 'duplicate',
          itemUrl: `${itemUrl(result.itemId)}?in=collection&collectionId=${encodeURIComponent(result.collectionId)}`,
          hidden: true,
        };
      case 'problem':
        if (result.problem === 'token-invalid') {
          await markSignedOut(this.deps.connections, server.token);
          return { kind: 'signed-out' };
        }
        if (result.problem === 'section-not-found' && sent?.section) {
          // EXT-IMG-2: deleted before the image arrived. Nothing was saved and the key was released: the same key
          // again, into the collection only. Kept in the save, so "Try again" never sends the section again.
          const { section, ...rest } = sent;
          const without: PendingSave = { ...save, sent: { ...rest, sectionGone: section.name } };
          await this.deps.pending.update(without);
          return this.upload(without, bytes, server, target, duplicates);
        }
        return notSaved(result.problem);
    }
  }
}

const REASONS: Record<Exclude<UploadProblem, 'token-invalid'>, { reason: NotSavedReason; canRetry: boolean }> = {
  'no-answer': { reason: 'no-answer', canRetry: true },
  'in-progress': { reason: 'busy', canRetry: true },
  updating: { reason: 'updating', canRetry: true },
  failed: { reason: 'failed', canRetry: true },
  'disk-full': { reason: 'disk-full', canRetry: true },
  'too-large': { reason: 'too-large', canRetry: false },
  unsupported: { reason: 'unreadable', canRetry: false },
  unreadable: { reason: 'unreadable', canRetry: false },
  'collection-not-found': { reason: 'collection-gone', canRetry: false },
  // Only without a section sent, which the server never answers so; counted as a failure.
  'section-not-found': { reason: 'failed', canRetry: true },
};

function notSaved(problem: Exclude<UploadProblem, 'token-invalid'>): SaveOutcome {
  return { kind: 'not-saved', ...REASONS[problem] };
}

/** Only web pages are sent as the source; the server refuses other addresses (`content.source-url-invalid`). */
function isWebAddress(url: string): boolean {
  return /^https?:\/\//i.test(url);
}
