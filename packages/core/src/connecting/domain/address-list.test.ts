import { addAddress, moveAddress, removeAddress } from './address-list';

const list = ['a', 'b', 'c'];

describe('EXT-CONN-2: the list of addresses', () => {
  it('adds at the end, but not twice', () => {
    expect(addAddress(list, 'd')).toEqual({ ok: true, value: ['a', 'b', 'c', 'd'] });
    expect(addAddress(list, 'b')).toEqual({ ok: false, error: 'duplicate' });
  });

  it('removes any address but the last one', () => {
    expect(removeAddress(list, 'b')).toEqual({ ok: true, value: ['a', 'c'] });
    expect(removeAddress(['a'], 'a')).toEqual({ ok: false, error: 'last-address' });
    expect(removeAddress(list, 'x')).toEqual({ ok: false, error: 'unknown-address' });
  });

  it('moves an address up or down, staying at the ends', () => {
    expect(moveAddress(list, 'b', 'up')).toEqual({ ok: true, value: ['b', 'a', 'c'] });
    expect(moveAddress(list, 'b', 'down')).toEqual({ ok: true, value: ['a', 'c', 'b'] });
    expect(moveAddress(list, 'a', 'up')).toEqual({ ok: true, value: list });
    expect(moveAddress(list, 'c', 'down')).toEqual({ ok: true, value: list });
    expect(moveAddress(list, 'x', 'up')).toEqual({ ok: false, error: 'unknown-address' });
  });
});
