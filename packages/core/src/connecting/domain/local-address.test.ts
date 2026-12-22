import { isLocalAddress, showsLocalHint } from './local-address';

describe('EXT-CONN-3: local addresses', () => {
  it.each([
    '192.168.1.20:8080',
    '10.0.0.5',
    '172.16.0.1',
    '172.31.255.255',
    '127.0.0.1:8080',
    '169.254.10.1',
    'nas.local',
    'http://magnest.local:8080',
    'nas',
    'localhost:8080',
    '[::1]:8080',
    '[fd12:3456::1]',
    '[fe80::1]',
  ])('%s works only in the local network', (address) => {
    expect(isLocalAddress(address)).toBe(true);
  });

  it.each([
    'magnest.tail1234.ts.net',
    '100.101.102.103',
    '172.32.0.1',
    '8.8.8.8',
    'photos.example.org',
    'https://photos.example.org',
    '[2001:db8::1]',
    'not an address',
  ])('%s is not local', (address) => {
    expect(isLocalAddress(address)).toBe(false);
  });

  it('shows the hint only when every address is local and it was not dismissed', () => {
    expect(showsLocalHint(['192.168.1.20:8080', 'nas.local'], false)).toBe(true);
    expect(showsLocalHint(['192.168.1.20:8080', 'magnest.tail1234.ts.net'], false)).toBe(false);
    expect(showsLocalHint(['192.168.1.20:8080'], true)).toBe(false);
    expect(showsLocalHint([], false)).toBe(false);
  });
});
