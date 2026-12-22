import type { SavingDeps } from '@magnest-ext/core';
import { connection, SERVER_KEY, serverInfo } from '../fixtures';
import { fakeConnectingWorld } from './connecting-world';
import {
  FakeCollectionsApi,
  FakeImageTools,
  FakeImageUploader,
  FakePendingSaveStore,
  FakeSavePreferencesStore,
} from './saving';

/** The origin `nas:8080` answers at (HTTPS does not answer); the page an image is clicked on. */
export const SAVING_ORIGIN = 'http://nas:8080';
export const PAGE_URL = 'https://photos.example/lake';

/** A connected extension whose server proves itself at `http://nas:8080`, with fakes for everything saving needs. */
export function fakeSavingWorld() {
  const world = fakeConnectingWorld({
    info: { [SAVING_ORIGIN]: { kind: 'magnest', info: serverInfo() } },
    proofs: { [SAVING_ORIGIN]: { key: SERVER_KEY } },
  });
  world.store.connection = connection();
  const server = new FakeCollectionsApi();
  const uploader = new FakeImageUploader();
  const pending = new FakePendingSaveStore();
  const preferences = new FakeSavePreferencesStore();
  const images = new FakeImageTools();
  const deps: SavingDeps = {
    connections: world.store,
    resolver: world.resolver,
    collections: server,
    limits: server,
    uploader,
    pending,
    preferences,
    images,
    crypto: world.crypto,
    now: world.now,
  };
  return { ...world, server, uploader, pending, preferences, images, deps };
}
