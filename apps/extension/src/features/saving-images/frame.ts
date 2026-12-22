import { useEffect, type RefObject } from 'react';
import { FRAME_MESSAGE, type FrameMessage } from './frame-protocol';

/** tells the content script on the page how large the frame must be, whenever the content changes size. */
export function useFrameSize(ref: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const element = ref.current;
    if (!element || typeof ResizeObserver === 'undefined') return;
    const report = () => {
      const { width, height } = element.getBoundingClientRect();
      post({ type: FRAME_MESSAGE, kind: 'size', width: Math.ceil(width), height: Math.ceil(height) });
    };
    const observer = new ResizeObserver(report);
    observer.observe(element);
    report();
    return () => {
      observer.disconnect();
    };
  }, [ref]);
}

/** Removes the frame from the page (its port closes with it). */
export function closeFrame(): void {
  post({ type: FRAME_MESSAGE, kind: 'close' });
}

function post(message: FrameMessage): void {
  // The content script checks that the message comes from this frame; the data is only sizes.
  if (window.parent !== window) window.parent.postMessage(message, '*');
}
