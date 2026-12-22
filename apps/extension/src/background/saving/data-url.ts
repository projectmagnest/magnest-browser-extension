/** The bytes of a base64 data URL (`captureVisibleTab`, `FileReader.readAsDataURL`), or `undefined`. */
export function dataUrlBytes(dataUrl: string): Uint8Array | undefined {
  const match = /^data:[^,]*;base64,(.*)$/s.exec(dataUrl);
  if (!match?.[1]) return undefined;
  try {
    return Uint8Array.from(atob(match[1]), (c) => c.charCodeAt(0));
  } catch {
    return undefined;
  }
}
