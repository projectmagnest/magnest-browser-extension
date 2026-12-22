// Messages from the frame save-popup.html to the content script that placed it (window.postMessage). They carry
// sizes only: the page can see them, so nothing about the image, the server or the user goes this way.

export const FRAME_MESSAGE = 'magnest:frame';

export type FrameMessage =
  | {
      readonly type: typeof FRAME_MESSAGE;
      readonly kind: 'size';
      readonly width: number;
      readonly height: number;
    }
  | { readonly type: typeof FRAME_MESSAGE; readonly kind: 'close' };
