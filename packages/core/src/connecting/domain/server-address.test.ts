import { candidateOrigins, hostPermissionOrigins, parseServerAddress, type ServerAddress } from './server-address';

const parsed = (input: string): ServerAddress => {
  const result = parseServerAddress(input);
  if (!result.ok) throw new Error(`expected ${input} to parse, got ${result.error}`);
  return result.value;
};

describe('EXT-CONN-1: server address', () => {
  it.each([
    ['192.168.1.20:8080', { host: '192.168.1.20', port: 8080, scheme: undefined, text: '192.168.1.20:8080' }],
    ['magnest.example', { host: 'magnest.example', port: undefined, scheme: undefined, text: 'magnest.example' }],
    ['  NAS.local  ', { host: 'nas.local', port: undefined, scheme: undefined, text: 'nas.local' }],
    [
      'https://photos.example/',
      { host: 'photos.example', port: undefined, scheme: 'https', text: 'https://photos.example' },
    ],
    ['http://nas:8080', { host: 'nas', port: 8080, scheme: 'http', text: 'http://nas:8080' }],
    ['nas:443', { host: 'nas', port: 443, scheme: undefined, text: 'nas:443' }],
    ['[::1]:8080', { host: '[::1]', port: 8080, scheme: undefined, text: '[::1]:8080' }],
  ])('accepts %s', (input, expected) => {
    expect(parsed(input)).toEqual(expected);
  });

  it.each([
    ['', 'empty'],
    ['   ', 'empty'],
    ['ftp://nas', 'unsupported-scheme'],
    ['nas/library', 'invalid'],
    ['nas?x=1', 'invalid'],
    ['user:secret@nas', 'invalid'],
    ['my server', 'invalid'],
    ['nas:99999', 'invalid'],
  ])('refuses "%s" as %s', (input, reason) => {
    expect(parseServerAddress(input)).toEqual({ ok: false, error: reason });
  });

  it('tries HTTPS first and then HTTP when no scheme is typed', () => {
    expect(candidateOrigins(parsed('192.168.1.20:8080'))).toEqual([
      'https://192.168.1.20:8080',
      'http://192.168.1.20:8080',
    ]);
  });

  it('tries only the typed scheme', () => {
    expect(candidateOrigins(parsed('http://nas'))).toEqual(['http://nas']);
  });

  it('asks for the host over HTTP and HTTPS, on every port, one pattern per scheme', () => {
    expect(hostPermissionOrigins(parsed('https://nas.local:8443'))).toEqual([
      'http://nas.local/*',
      'https://nas.local/*',
    ]);
    expect(hostPermissionOrigins(parsed('[::1]:8080'))).toEqual(['http://[::1]/*', 'https://[::1]/*']);
  });
});
