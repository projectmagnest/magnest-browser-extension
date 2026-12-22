/**
 * The manifest's `optional_host_permissions` (wxt.config.ts): what the extension may ask for at runtime, from a
 * click, for the addresses of the user's server (EXT-CONN-1, 2). The allow-list in tooling/scripts/check-extension.mjs
 * must match. Chrome grants only origins that one of these patterns contains, scheme included.
 */
export const OPTIONAL_HOST_PERMISSIONS = ['http://*/*', 'https://*/*'] as const;
