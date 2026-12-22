import { imageFileName } from './file-name';

describe('EXT-IMG-1: the file name sent with the image', () => {
  it('takes the last part of the address, decoded, without the query', () => {
    expect(imageFileName('https://img.example/a/Lake%20at%20dawn.jpg?w=800', 'jpeg', false)).toBe('Lake at dawn.jpg');
  });

  it('adds the extension of the real format when the name has none', () => {
    expect(imageFileName('https://cdn.example/photo/12345', 'webp', false)).toBe('12345.webp');
  });

  it('calls images without a name image.<ext>, and screenshots screenshot.png', () => {
    expect(imageFileName('data:image/png;base64,AAAA', 'png', false)).toBe('image.png');
    expect(imageFileName('blob:https://x.example/uuid', 'jpeg', false)).toBe('image.jpg');
    expect(imageFileName('https://x.example/', 'gif', false)).toBe('image.gif');
    expect(imageFileName('https://x.example/a.jpg', 'jpeg', true)).toBe('screenshot.png');
  });

  it('keeps at most 255 characters', () => {
    expect(Array.from(imageFileName(`https://x.example/${'a'.repeat(300)}.png`, 'png', false))).toHaveLength(255);
  });
});
