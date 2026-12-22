import { screenshotArea } from './screenshot-area';

const viewport = { width: 1000, height: 800 };

describe('EXT-IMG-5: the screenshot shows only the image', () => {
  it('cuts the image out of the capture at the screen pixel density', () => {
    expect(
      screenshotArea({
        image: { x: 100, y: 50, width: 200, height: 100 },
        frameOffset: { x: 0, y: 0 },
        viewport,
        capture: { width: 2000, height: 1600 },
      }),
    ).toEqual({ x: 200, y: 100, width: 400, height: 200 });
  });

  it('keeps only the visible part', () => {
    expect(
      screenshotArea({
        image: { x: -50, y: 700, width: 200, height: 300 },
        frameOffset: { x: 0, y: 0 },
        viewport,
        capture: { width: 1000, height: 800 },
      }),
    ).toEqual({ x: 0, y: 700, width: 150, height: 100 });
  });

  it('adds the position of the frame the image is in', () => {
    expect(
      screenshotArea({
        image: { x: 10, y: 10, width: 50, height: 50 },
        frameOffset: { x: 300, y: 200 },
        viewport,
        capture: { width: 1000, height: 800 },
      }),
    ).toEqual({ x: 310, y: 210, width: 50, height: 50 });
  });

  it('finds nothing when the image is not on the screen', () => {
    const offScreen = { x: 0, y: 900, width: 100, height: 100 };
    expect(
      screenshotArea({ image: offScreen, frameOffset: { x: 0, y: 0 }, viewport, capture: viewport }),
    ).toBeUndefined();
  });
});
