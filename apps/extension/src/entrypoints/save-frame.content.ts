import { browser } from 'wxt/browser';
import { defineContentScript } from 'wxt/utils/define-content-script';
import { FRAME_MESSAGE, type FrameMessage } from '../features/saving-images/frame-protocol';

// EXT-IMG-1 (in-page UI, apps/extension/docs/in-page-ui.md): the save popup and the message after saving are the extension page save-popup.html in a frame on
// the page. This script only places and sizes that frame; it is injected after the click on "Save to Magnest"
// (activeTab + scripting), never declared for pages (apps/extension/docs/in-page-ui.md). No React here: it stays a few KB.
export default defineContentScript({
  registration: 'runtime',
  main() {
    const scope = globalThis as { magnestSaveFrame?: true };
    if (scope.magnestSaveFrame) return;
    scope.magnestSaveFrame = true;

    let host: HTMLElement | undefined;
    let frame: HTMLIFrameElement | undefined;

    const remove = () => {
      host?.remove();
      host = undefined;
      frame = undefined;
    };

    browser.runtime.onMessage.addListener((message: unknown) => {
      if (!isShowSave(message)) return;
      remove();
      host = document.createElement('div');
      // A closed shadow root: the page's CSS cannot reach the frame, and page scripts cannot find it from the host.
      const root = host.attachShadow({ mode: 'closed' });
      frame = document.createElement('iframe');
      const query = message.save ? `?save=${encodeURIComponent(message.save)}` : '';
      frame.src = browser.runtime.getURL(`/save-popup.html${query}`);
      frame.title = 'Magnest';
      frame.setAttribute('allow', '');
      // Top right, as in the mockups; the frame's page keeps room for the shadow around the popup.
      Object.assign(frame.style, {
        position: 'fixed',
        top: '0',
        right: '0',
        width: '0',
        height: '0',
        border: '0',
        background: 'transparent',
        // The same scheme as the frame's page (dark, base.css): when they differ, Chrome paints an opaque
        // background behind the frame instead of keeping it transparent.
        colorScheme: 'dark',
        zIndex: '2147483647',
      });
      root.append(frame);
      host.style.setProperty('all', 'initial');
      document.documentElement.append(host);
      frame.addEventListener('load', () => {
        frame?.focus();
      });
    });

    // Only the frame's own messages count (its window is the source); a page cannot fake that.
    window.addEventListener('message', (event: MessageEvent<unknown>) => {
      if (!frame || event.source !== frame.contentWindow || !isFrameMessage(event.data)) return;
      const data = event.data;
      if (data.kind === 'close') {
        remove();
        return;
      }
      frame.style.width = `${String(data.width)}px`;
      frame.style.height = `${String(data.height)}px`;
    });
  },
});

function isShowSave(message: unknown): message is { type: 'magnest:show-save'; save?: string } {
  if (typeof message !== 'object' || message === null) return false;
  const fields = message as Record<string, unknown>;
  return fields['type'] === 'magnest:show-save' && (fields['save'] === undefined || typeof fields['save'] === 'string');
}

function isFrameMessage(data: unknown): data is FrameMessage {
  if (typeof data !== 'object' || data === null) return false;
  const fields = data as Record<string, unknown>;
  if (fields['type'] !== FRAME_MESSAGE) return false;
  if (fields['kind'] === 'close') return true;
  return (
    fields['kind'] === 'size' &&
    typeof fields['width'] === 'number' &&
    typeof fields['height'] === 'number' &&
    fields['width'] >= 0 &&
    fields['width'] <= 800 &&
    fields['height'] >= 0 &&
    fields['height'] <= 2000
  );
}
