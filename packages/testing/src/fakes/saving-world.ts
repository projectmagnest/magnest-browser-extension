import type { SavingDeps } from '@magnest-ext/core';
import { connection, SERVER_KEY, serverInfo } from '../fixtures';
import { fakeConnectingWorld } from './connecting-world';
import {
  FakeCollectionsApi,
  FakeImageTools,
  FakeImageUploader,
  FakePendingSaveStore,
  FakeSavePreferencesStore,
  FakeSectionsApi,
} from './saving';

/** The origin `nas:8080` answers at (HTTPS does not answer); the page an image is clicked on. */
export const SAVING_ORIGIN = 'http://nas:8080';
export const PAGE_URL = 'https://photos.example/lake';

/**
 * A connected extension whose server proves itself at `http://nas:8080`, with fakes for everything saving needs.
 * `apiVersion` is the server's (default 1.1.0, the oldest the extension connects to).
 */
export function fakeSavingWorld(options: { readonly apiVersion?: string } = {}) {
  const world = fakeConnectingWorld({
    info: {
      [SAVING_ORIGIN]: {
        kind: 'magnest',
        info: serverInfo(options.apiVersion === undefined ? {} : { apiVersion: options.apiVersion }),
      },
    },
    proofs: { [SAVING_ORIGIN]: { key: SERVER_KEY } },
  });
  world.store.connection = connection();
  const server = new FakeCollectionsApi();
  const uploader = new FakeImageUploader();
  const pending = new FakePendingSaveStore();
  const preferences = new FakeSavePreferencesStore();
  const images = new FakeImageTools();
  const sections = new FakeSectionsApi();
  const deps: SavingDeps = {
    connections: world.store,
    resolver: world.resolver,
    collections: server,
    limits: server,
    saveOptions: server,
    sections,
    uploader,
    pending,
    preferences,
    images,
    crypto: world.crypto,
    now: world.now,
  };
  return { ...world, server, uploader, pending, preferences, images, sections, deps };
}
