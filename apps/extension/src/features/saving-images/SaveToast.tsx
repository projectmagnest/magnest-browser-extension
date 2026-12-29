import type { SaveOutcome } from '@magnest-ext/core';
import { Button, Toast } from '@magnest-ext/ui';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { notSavedText, savedText } from './texts';

/** How long the message stays on the page: "for a few seconds" after saving; longer when it offers something. */
export const SAVED_MS = 5000;
export const OFFER_MS = 12000;

export type ToastState = { readonly kind: 'saving' } | Exclude<SaveOutcome, { kind: 'name-problem' }>;

export interface ToastActions {
  readonly onOpen: (url: string) => void;
  readonly onSaveAnyway: () => void;
  readonly onRetry: () => void;
  readonly onSignIn: () => void;
  readonly onClose: () => void;
}

/**
 * The message on the page after "Save" (EXT-IMG-6, 7): "Saving…", then "Saved to …" with "Open", the duplicate with
 * "Save anyway" and "Open", or why it was not saved. It closes by itself unless the pointer or the focus is on it;
 * Escape closes it. Mockups: saved.html, saved-section.html, saved-section-gone.html, saved-hidden.html,
 * saved-duplicate.html, saved-duplicate-hidden.html, save-failed.html.
 */
export function SaveToast({ state, actions }: { state: ToastState; actions: ToastActions }) {
  const { t } = useTranslation();
  const [held, setHeld] = useState(false);
  const close = useRef(actions.onClose);
  useEffect(() => {
    close.current = actions.onClose;
  });

  const delay = state.kind === 'saving' ? undefined : state.kind === 'saved' ? SAVED_MS : OFFER_MS;
  useEffect(() => {
    if (delay === undefined || held) return;
    const timer = setTimeout(() => {
      close.current();
    }, delay);
    return () => {
      clearTimeout(timer);
    };
  }, [delay, held, state]);

  // Escape closes the message wherever the focus is in the frame (the "Save" button it replaced is gone).
  useEffect(() => {
    const keys = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      close.current();
    };
    window.addEventListener('keydown', keys);
    return () => {
      window.removeEventListener('keydown', keys);
    };
  }, []);

  const hold = {
    onPointerEnter: () => {
      setHeld(true);
    },
    onPointerLeave: () => {
      setHeld(false);
    },
    onFocus: () => {
      setHeld(true);
    },
    onBlur: () => {
      setHeld(false);
    },
  };

  const open = (url: string, label = t('saving.toast.open')) => (
    <Button
      variant="quiet"
      size="small"
      onClick={() => {
        actions.onOpen(url);
      }}
    >
      {label}
    </Button>
  );

  switch (state.kind) {
    case 'saving':
      return (
        <div {...hold}>
          <Toast tone="busy">{t('saving.toast.saving')}</Toast>
        </div>
      );
    case 'saved':
      return (
        <div {...hold}>
          <Toast
            tone={state.sectionGone === undefined ? 'success' : 'warning'}
            actions={
              // Saved only into a hidden collection, the library does not show it: "Open Memes" opens the collection.
              state.collectionUrl !== undefined && state.target.kind === 'collection'
                ? open(state.collectionUrl, t('saving.toast.openCollection', { collection: state.target.name }))
                : open(state.itemUrl)
            }
            inline
          >
            {savedText(t, state)}
          </Toast>
        </div>
      );
    case 'duplicate':
      return (
        <div {...hold}>
          <Toast
            tone="info"
            actions={
              <>
                <Button variant="quiet" size="small" onClick={actions.onSaveAnyway}>
                  {t('saving.toast.saveAnyway')}
                </Button>
                <Button
                  variant="secondary"
                  size="small"
                  onClick={() => {
                    actions.onOpen(state.itemUrl);
                  }}
                >
                  {t('saving.toast.open')}
                </Button>
              </>
            }
          >
            {t(state.hidden ? 'saving.toast.duplicateHidden' : 'saving.toast.duplicate')}
          </Toast>
        </div>
      );
    case 'not-saved':
      return (
        <div {...hold}>
          <Toast
            tone="danger"
            actions={
              state.canRetry ? (
                <Button variant="quiet" size="small" onClick={actions.onRetry}>
                  {t('saving.toast.tryAgain')}
                </Button>
              ) : undefined
            }
          >
            {notSavedText(t, state.reason)}
          </Toast>
        </div>
      );
    case 'signed-out':
      return (
        <div {...hold}>
          <Toast
            tone="danger"
            actions={
              <Button variant="quiet" size="small" onClick={actions.onSignIn}>
                {t('saving.signInAgain')}
              </Button>
            }
          >
            {t('saving.toast.signedOut')}
          </Toast>
        </div>
      );
    case 'gone':
      return (
        <div {...hold}>
          <Toast tone="danger">{t('saving.toast.gone')}</Toast>
        </div>
      );
  }
}
