import type { CollectionNameProblem, SaveChoice, SaveMode, SaveOutcome, SectionChoice } from '@magnest-ext/core';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useServices } from '../../app';
import { useFrameSize } from './frame';
import styles from './SaveFrame.module.css';
import { SavePopup } from './SavePopup';
import { SaveToast, type ToastState } from './SaveToast';

const saveKey = (id: string) => ['save', id] as const;

/**
 * The page `save-popup.html` in its frame on the web page (apps/extension/docs/in-page-ui.md): the popup of one save, then the message after
 * saving. `saveId` comes from the frame's address; without it, the image cannot be saved from where it was clicked.
 * The save's port stays open while the frame is on the page, so closing or leaving the page cancels it (EXT-IMG-1).
 */
export function SaveFrame({ saveId }: { saveId: string | undefined }) {
  const services = useServices();
  const { background } = services;
  const root = useRef<HTMLDivElement>(null);
  useFrameSize(root);

  const connected = useRef(false);
  useEffect(() => {
    // Not closed on unmount: the port closes with the frame, and the background cancels the save then.
    if (saveId === undefined || connected.current) return;
    connected.current = true;
    services.connectSave(saveId);
  }, [saveId, services]);

  const save = useQuery({
    queryKey: saveKey(saveId ?? ''),
    enabled: saveId !== undefined,
    queryFn: async () => (await background.getSave(saveId ?? '')) ?? { kind: 'gone' as const },
  });
  const [toast, setToast] = useState<ToastState | undefined>();
  const [nameProblem, setNameProblem] = useState<CollectionNameProblem | undefined>();

  // In the frame, closing removes the frame from the page (mount: closePopup is closeFrame).
  const close = () => {
    services.closePopup();
  };

  const send = async (request: () => Promise<SaveOutcome>) => {
    setToast({ kind: 'saving' });
    let outcome: SaveOutcome;
    try {
      outcome = await request();
    } catch {
      outcome = { kind: 'not-saved', reason: 'failed', canRetry: true };
    }
    if (outcome.kind === 'name-problem') {
      // EXT-IMG-2: back to the popup, which says why the name cannot be used.
      setNameProblem(outcome.problem);
      setToast(undefined);
      return;
    }
    setToast(outcome);
  };

  const id = saveId ?? '';
  const view =
    saveId === undefined
      ? ({ kind: 'cannot-save-here' } as const)
      : save.isError
        ? ({ kind: 'gone' } as const)
        : save.data;

  return (
    <div ref={root} className={styles['frame']}>
      {toast && (
        <SaveToast
          state={toast}
          actions={{
            onOpen: (url) => {
              void services.openTab(url);
            },
            onSaveAnyway: () => void send(() => background.resendSave({ id, duplicates: 'save' })),
            onRetry: () => void send(() => background.resendSave({ id, duplicates: 'hold' })),
            onSignIn: () => {
              void services.openSettings();
            },
            onClose: close,
          }}
        />
      )}
      {/* Hidden, not removed, while the message shows: a refused name brings the popup back as it was. */}
      <div hidden={toast !== undefined}>
        <SavePopup
          view={view}
          nameProblem={nameProblem}
          actions={{
            onSave: (choice: SaveChoice, mode: SaveMode, section?: SectionChoice) => {
              void send(() => background.saveImage({ id, choice, mode, ...(section ? { section } : {}) }));
            },
            loadSections: (collectionId) => background.getSections({ saveId: id, collectionId }),
            onCancel: () => {
              if (saveId !== undefined) void background.cancelSave(saveId);
              close();
            },
            onGetOriginal: () => {
              void background.getOriginal(id);
            },
            onSignIn: () => {
              void services.openSettings();
              if (saveId !== undefined) void background.cancelSave(saveId);
              close();
            },
          }}
        />
      </div>
    </div>
  );
}
