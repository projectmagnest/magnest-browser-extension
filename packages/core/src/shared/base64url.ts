const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

/** Base64url without padding (RFC 4648 §5), as magnest-core uses for keys, nonces, signatures and PKCE. */
export function toBase64Url(bytes: Uint8Array): string {
  let text = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i] ?? 0;
    const b = bytes[i + 1];
    const c = bytes[i + 2];
    const chunk = (a << 16) | ((b ?? 0) << 8) | (c ?? 0);
    text += char(chunk >> 18) + char(chunk >> 12);
    if (b !== undefined) text += char(chunk >> 6);
    if (c !== undefined) text += char(chunk);
  }
  return text;
}

/** The bytes of a base64url text (padding allowed), or `undefined` if it is not base64url. */
export function fromBase64Url(text: string): Uint8Array | undefined {
  const clean = text.replace(/=+$/, '');
  if (!/^[A-Za-z0-9_-]*$/.test(clean) || clean.length % 4 === 1) return undefined;
  const bytes: number[] = [];
  let buffer = 0;
  let bits = 0;
  for (const letter of clean) {
    buffer = (buffer << 6) | ALPHABET.indexOf(letter);
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      bytes.push((buffer >> bits) & 0xff);
    }
  }
  return Uint8Array.from(bytes);
}

/** The bytes of a text made of ASCII characters only (base64url values, fixed prefixes). */
export function asciiBytes(text: string): Uint8Array {
  const bytes = Uint8Array.from(text, (letter) => letter.charCodeAt(0));
  if (bytes.some((byte, i) => byte !== text.charCodeAt(i) || byte > 0x7f)) throw new Error('Not ASCII text');
  return bytes;
}

function char(value: number): string {
  return ALPHABET.charAt(value & 63);
}
