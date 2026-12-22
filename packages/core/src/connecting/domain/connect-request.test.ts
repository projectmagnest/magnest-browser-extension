import { authorizeUrl, parseRedirect } from './connect-request';

const redirectUri = 'https://abcdefghijklmnopabcdefghijklmnop.chromiumapp.org/';

describe('EXT-CONN-1: the server sign-in page', () => {
  it('opens /connect with the OAuth code flow parameters and PKCE S256', () => {
    const url = authorizeUrl({
      origin: 'http://192.168.1.20:8080',
      redirectUri,
      codeChallenge: 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM',
      state: 'xyz',
      platform: 'edge',
    });

    expect(url).toBe(
      'http://192.168.1.20:8080/connect?response_type=code&client_id=magnest-browser-extension' +
        '&redirect_uri=https%3A%2F%2Fabcdefghijklmnopabcdefghijklmnop.chromiumapp.org%2F' +
        '&code_challenge=E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM&code_challenge_method=S256' +
        '&scope=collections%3Aread%20images%3Awrite&state=xyz&platform=edge',
    );
  });

  it('reads the code from the redirect', () => {
    expect(parseRedirect(`${redirectUri}?code=abc%2Fdef&state=xyz`, redirectUri, 'xyz')).toEqual({
      kind: 'code',
      code: 'abc/def',
    });
  });

  it('reads a cancelled connection', () => {
    expect(parseRedirect(`${redirectUri}?error=access_denied&state=xyz`, redirectUri, 'xyz')).toEqual({
      kind: 'denied',
    });
  });

  it.each([
    ['another state', `${redirectUri}?code=abc&state=other`],
    ['no state', `${redirectUri}?code=abc`],
    ['another redirect address', 'https://evil.example/?code=abc&state=xyz'],
    ['no code', `${redirectUri}?state=xyz`],
    ['broken encoding', `${redirectUri}?code=%E0%A4%A&state=xyz`],
  ])('refuses a redirect with %s', (_case, url) => {
    expect(parseRedirect(url, redirectUri, 'xyz')).toEqual({ kind: 'invalid' });
  });
});
