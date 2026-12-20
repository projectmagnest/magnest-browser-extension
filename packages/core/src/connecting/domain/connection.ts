/**
 * Whether the extension is connected to a server. Only `not-connected` exists until signing in (CORE-AUTH-7) is
 * built in magnest-core; `connected` will then hold the server, user and addresses (EXT-CONN-1, 2).
 */
export type ConnectionState = { readonly kind: 'not-connected' };
