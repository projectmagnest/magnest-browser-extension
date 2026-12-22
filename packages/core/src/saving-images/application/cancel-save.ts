import { PENDING_SAVE_MAX_AGE_MS, type SaveView } from '../domain/save';
import type { SavingDeps } from './deps';

/**
 * "Cancel", Escape, or the page closed while the popup was open (EXT-IMG-1): the save is dropped. If "Save" was
 * already pressed, the image may still arrive at the server (the request is under way); its answer is then not shown.
 */
export class CancelSave {
  constructor(private readonly deps: Pick<SavingDeps, 'pending'>) {}

  async run(id: string): Promise<void> {
    await this.deps.pending.delete(id);
  }
}

/** Removes pending saves nobody finished (worker start), so images do not pile up in the browser. */
export class CleanUpPendingSaves {
  constructor(private readonly deps: Pick<SavingDeps, 'pending' | 'now'>) {}

  async run(): Promise<number> {
    const limit = this.deps.now() - PENDING_SAVE_MAX_AGE_MS;
    const old = (await this.deps.pending.list()).filter((save) => save.createdAt < limit);
    await Promise.all(old.map((save) => this.deps.pending.delete(save.id)));
    return old.length;
  }
}

/**
 * The popup of a save is still open (its port connected again, e.g. after the service worker restarted): the save
 * counts as new, so `CleanUpPendingSaves` never removes the save of an open popup.
 */
export class KeepSave {
  constructor(private readonly deps: Pick<SavingDeps, 'pending' | 'now'>) {}

  async run(id: string): Promise<void> {
    const stored = await this.deps.pending.get(id);
    if (stored) await this.deps.pending.update({ ...stored.save, createdAt: this.deps.now() });
  }
}

/** The frame on the page loads the view of its save by id (after the click, or after the worker restarted). */
export class GetSave {
  constructor(private readonly deps: Pick<SavingDeps, 'pending'>) {}

  async run(id: string): Promise<SaveView | undefined> {
    return (await this.deps.pending.get(id))?.save.view;
  }
}
