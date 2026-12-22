/** magnest-core's known client for the browser extension (core `AppClient`). */
export const CLIENT_ID = 'magnest-browser-extension';
/** The two permissions the extension asks for (CORE-AUTH-7): see collections, save images. */
export const SCOPES = ['collections:read', 'images:write'] as const;
/** How long a started sign-in may take before it has to start again. */
export const SIGN_IN_TIMEOUT_MS = 10 * 60 * 1000;

export type Platform = 'chrome' | 'edge';

/** What the extension needs to know about itself to connect. */
export interface ConnectConfig {
  readonly platform: Platform;
  /** `browser.identity.getRedirectURL()`, e.g. `https://<id>.chromiumapp.org/`. */
  readonly redirectUri: string;
}

export interface AuthorizeParameters {
  readonly origin: string;
  readonly redirectUri: string;
  readonly codeChallenge: string;
  readonly state: string;
  readonly platform: Platform;
}

/** The address of the server's connect page (web app `/connect`, OAuth authorization code flow with PKCE). */
export function authorizeUrl(parameters: AuthorizeParameters): string {
  const query: [string, string][] = [
    ['response_type', 'code'],
    ['client_id', CLIENT_ID],
    ['redirect_uri', parameters.redirectUri],
    ['code_challenge', parameters.codeChallenge],
    ['code_challenge_method', 'S256'],
    ['scope', SCOPES.join(' ')],
    ['state', parameters.state],
    ['platform', parameters.platform],
  ];
  return `${parameters.origin}/connect?${query.map(([key, value]) => `${key}=${encodeURIComponent(value)}`).join('&')}`;
}

/** What the server's page sent back through the redirect. */
export type RedirectResult =
  { readonly kind: 'code'; readonly code: string } | { readonly kind: 'denied' } | { readonly kind: 'invalid' };

/**
 * Reads the redirect (`<redirectUri>?code=…&state=…` or `?error=access_denied&state=…`). Anything that is not for
 * this redirect URI or does not carry the expected state is `invalid` (RFC 6749 §10.12).
 */
export function parseRedirect(url: string, redirectUri: string, expectedState: string): RedirectResult {
  if (!url.startsWith(redirectUri)) return { kind: 'invalid' };
  const query =
    url
      .slice(redirectUri.length)
      .replace(/^[^?]*\?/, '')
      .split('#')[0] ?? '';
  const parameters = new Map<string, string>();
  for (const pair of query.split('&')) {
    const [key = '', value = ''] = pair.split('=');
    try {
      parameters.set(decodeURIComponent(key), decodeURIComponent(value.replace(/\+/g, ' ')));
    } catch {
      return { kind: 'invalid' };
    }
  }
  if (parameters.get('state') !== expectedState) return { kind: 'invalid' };
  if (parameters.get('error') === 'access_denied') return { kind: 'denied' };
  const code = parameters.get('code');
  return code ? { kind: 'code', code } : { kind: 'invalid' };
}
