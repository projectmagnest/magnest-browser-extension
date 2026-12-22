import { fakeSavingWorld, PAGE_URL, testImage } from '@magnest-ext/testing/fakes';
import { PENDING_SAVE_MAX_AGE_MS } from '../domain/save';
import { CancelSave, CleanUpPendingSaves, GetSave, KeepSave } from './cancel-save';
import { PrepareSave } from './prepare-save';

async function prepared(world: ReturnType<typeof fakeSavingWorld>) {
  const result = await new PrepareSave(world.deps).run({
    pageUrl: PAGE_URL,
    imageUrl: 'https://img.example/a.png',
    file: testImage('png', 10, 10),
  });
  return result.kind === 'view' ? (result.id ?? '') : '';
}

describe('EXT-IMG-1: cancel', () => {
  it('deletes the pending save, so nothing is saved', async () => {
    const world = fakeSavingWorld();
    const id = await prepared(world);

    expect(await new GetSave(world.deps).run(id)).toMatchObject({ kind: 'ready' });
    await new CancelSave(world.deps).run(id);

    expect(await new GetSave(world.deps).run(id)).toBeUndefined();
  });

  it('removes pending saves older than an hour', async () => {
    const world = fakeSavingWorld();
    const old = await prepared(world);
    world.clock.now += PENDING_SAVE_MAX_AGE_MS + 1;
    const recent = await prepared(world);

    expect(await new CleanUpPendingSaves(world.deps).run()).toBe(1);
    expect([...world.pending.saves.keys()]).toEqual([recent]);
    expect(world.pending.saves.has(old)).toBe(false);
  });

  it('never removes the save of a popup that is still open, however long it stays', async () => {
    const world = fakeSavingWorld();
    const id = await prepared(world);
    world.clock.now += PENDING_SAVE_MAX_AGE_MS + 1;

    await new KeepSave(world.deps).run(id);

    expect(await new CleanUpPendingSaves(world.deps).run()).toBe(0);
    expect(await new GetSave(world.deps).run(id)).toMatchObject({ kind: 'ready' });
  });

  it('keeping a save that is gone does nothing', async () => {
    const world = fakeSavingWorld();

    await new KeepSave(world.deps).run('gone');

    expect(world.pending.saves.size).toBe(0);
  });
});
