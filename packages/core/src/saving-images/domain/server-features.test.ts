import { serverFeatures } from './server-features';

describe('EXT-IMG-2, 4: features by the server API version', () => {
  it('offers nothing new on API 1.1.0 (the popup works as before)', () => {
    expect(serverFeatures('1.1.0')).toEqual({ saveOptions: false, sections: false, hidden: false });
  });

  it('offers the save options from 1.2.0, but no sections or hidden label below 1.5.0', () => {
    expect(serverFeatures('1.2.0')).toEqual({ saveOptions: true, sections: false, hidden: false });
    expect(serverFeatures('1.4.0')).toEqual({ saveOptions: true, sections: false, hidden: false });
  });

  it('offers everything from 1.5.0, also for later and pre-release versions', () => {
    const all = { saveOptions: true, sections: true, hidden: true };
    expect(serverFeatures('1.5.0')).toEqual(all);
    expect(serverFeatures('1.5.0-SNAPSHOT')).toEqual(all);
    expect(serverFeatures('1.12.0')).toEqual(all);
    expect(serverFeatures('2.0.0')).toEqual(all);
  });
});
