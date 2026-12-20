import type { ServerInfo } from '@magnest-ext/core';

/** A home server speaking API 1.0.0. */
export const serverInfo = (overrides: Partial<ServerInfo> = {}): ServerInfo => ({
  apiVersion: '1.0.0',
  serverVersion: '0.1.0',
  installationType: 'home',
  ...overrides,
});
