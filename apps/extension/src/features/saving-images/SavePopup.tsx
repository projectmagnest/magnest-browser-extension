import type {
  CollectionNameProblem,
  ImageSummary,
  SaveChoice,
  SaveMode,
  SaveView,
  SectionChoice as Section,
  SectionsAnswer,
} from '@magnest-ext/core';
import { Button, Card, Notice, SegmentedSwitch } from '@magnest-ext/ui';
import { useId, useState, type KeyboardEvent, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { CollectionPicker } from './CollectionPicker';
import { keyOf, type PickerValue } from './picker';
import { formatBytes } from './format';
import styles from './SavePopup.module.css';
import { SectionChoice } from './SectionChoice';
import { limitText } from './texts';

export interface PopupActions {
  /** `section` only with the collection it belongs to (EXT-IMG-2). */
  readonly onSave: (choice: SaveChoice, mode: SaveMode, section?: Section) => void;
  /** EXT-IMG-2: the sections of a collection, asked after the popup opened (API 1.5.0). */
  readonly loadSections: (collectionId: string) => Promise<SectionsAnswer>;
  readonly onCancel: () => void;
  readonly onGetOriginal: () => void;
  readonly onSignIn: () => void;
}

/**
 * The popup on the page after "Save to Magnest" (EXT-IMG-1 to 5, 7). Enter saves and Escape cancels wherever the
 * focus is; on a button, Enter presses that button (EXT-IMG-3).
 * Mockups: save-popup.html, save-popup-search.html, save-popup-screenshot.html, save-popup-rejected.html,
 * save-popup-hidden.html, save-popup-section.html, save-popup-always-compressed.html.
 */
export function SavePopup({
  view,
  actions,
  nameProblem,
}: {
  view: SaveView | undefined;
  actions: PopupActions;
  nameProblem: CollectionNameProblem | undefined;
}) {
  const { t } = useTranslation();
  const titleId = useId();

  const keys = (event: KeyboardEvent<HTMLDivElement>, save?: () => void) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      actions.onCancel();
    } else if (event.key === 'Enter' && save && !(event.target instanceof HTMLButtonElement)) {
      event.preventDefault();
      save();
    }
  };

  if (view?.kind === 'ready') {
    return <ReadyPopup view={view} actions={actions} nameProblem={nameProblem} titleId={titleId} keys={keys} />;
  }

  const message = (lead: ReactNode, extra?: ReactNode) => (
    <div
      onKeyDown={(event) => {
        keys(event);
      }}
    >
      <Card role="dialog" labelledBy={titleId}>
        <Header titleId={titleId} image={view && 'image' in view ? view.image : undefined} />
        {lead}
        <div className={styles['buttons']}>
          {extra}
          <Button variant="secondary" size="small" autoFocus onClick={actions.onCancel}>
            {t('saving.close')}
          </Button>
        </div>
      </Card>
    </div>
  );

  switch (view?.kind) {
    case undefined:
      return message(<p className={styles['lead']}>{t('saving.loading')}</p>);
    case 'too-large':
      return message(
        <>
          <p className={styles['lead']}>{t('saving.tooLarge.title')}</p>
          <Notice tone="danger">{limitText(t, view.problem)}</Notice>
        </>,
      );
    case 'unreachable':
      return message(<p className={styles['lead']}>{t('saving.unreachable')}</p>);
    case 'signed-out':
      return message(
        <p className={styles['lead']}>{t('saving.signedOut')}</p>,
        <Button variant="quiet" size="small" onClick={actions.onSignIn}>
          {t('saving.signInAgain')}
        </Button>,
      );
    case 'cannot-save-here':
      return message(<p className={styles['lead']}>{t('saving.cannotSaveHere')}</p>);
    case 'gone':
      return message(<p className={styles['lead']}>{t('saving.gone')}</p>);
  }
}

function ReadyPopup({
  view,
  actions,
  nameProblem,
  titleId,
  keys,
}: {
  view: Extract<SaveView, { kind: 'ready' }>;
  actions: PopupActions;
  nameProblem: CollectionNameProblem | undefined;
  titleId: string;
  keys: (event: KeyboardEvent<HTMLDivElement>, save?: () => void) => void;
}) {
  const { t } = useTranslation();
  const [choice, setChoice] = useState<PickerValue | undefined>({
    kind: 'entry',
    key: keyOf(view.collections.selected),
  });
  const [query, setQuery] = useState('');
  const [newName, setNewName] = useState<string | undefined>();
  const [mode, setMode] = useState<SaveMode>(view.mode);
  const [section, setSection] = useState<Section | undefined>();

  const entry = choice?.kind === 'entry' ? view.collections.entries.find((e) => keyOf(e) === choice.key) : undefined;
  const collection = entry?.kind === 'collection' && view.features?.sections ? entry : undefined;

  const choose = (next: PickerValue | undefined) => {
    // "No section" again with every change of the collection (EXT-IMG-2).
    if (next?.kind !== choice?.kind || (next?.kind === 'entry' && choice?.kind === 'entry' && next.key !== choice.key))
      setSection(undefined);
    setChoice(next);
  };

  const save = () => {
    if (!choice) return;
    if (choice.kind === 'new') {
      actions.onSave({ kind: 'new', name: newName ?? '' }, mode);
      return;
    }
    if (!entry) return;
    // Only a section of the collection chosen now; the background checks it again.
    const inCollection = collection && section?.collectionId === collection.id ? section : undefined;
    actions.onSave(entry, mode, inCollection);
  };

  return (
    <div
      onKeyDown={(event) => {
        keys(event, save);
      }}
    >
      <Card role="dialog" labelledBy={titleId}>
        <Header titleId={titleId} image={view.image} />
        <p className={styles['lead']}>{t('saving.chooseCollection')}</p>
        {view.image.screenshot && (
          <Notice
            actions={
              view.canGetOriginal ? (
                <div className={styles['original']}>
                  <Button variant="quiet" size="small" onClick={actions.onGetOriginal}>
                    {t('saving.screenshot.getOriginal')}
                  </Button>
                  <span className={styles['hint']}>{t('saving.screenshot.getOriginalHint')}</span>
                </div>
              ) : undefined
            }
          >
            {t(`saving.screenshot.${view.image.screenshot}`)}
          </Notice>
        )}
        <CollectionPicker
          collections={view.collections}
          value={choice}
          onChange={choose}
          query={query}
          onQuery={setQuery}
          newName={newName}
          onNewName={setNewName}
          nameProblem={choice?.kind === 'new' ? nameProblem : undefined}
        />
        {collection && (
          <SectionChoice
            key={collection.id}
            collection={collection}
            value={section}
            onChange={setSection}
            load={actions.loadSections}
          />
        )}
        <ModeChoice view={view} mode={mode} onMode={setMode} />
        <div className={styles['buttons']}>
          <Button variant="quiet" size="small" onClick={actions.onCancel}>
            {t('saving.cancel')}
          </Button>
          <Button size="small" disabled={!choice} onClick={save}>
            {t('saving.save')}
          </Button>
        </div>
      </Card>
    </div>
  );
}

/**
 * EXT-IMG-4: the switch with what each choice does, the size and quality the server will use (API 1.2.0), or no
 * switch while the admin turned originals off (mockup save-popup-always-compressed.html).
 */
function ModeChoice({
  view,
  mode,
  onMode,
}: {
  view: Extract<SaveView, { kind: 'ready' }>;
  mode: SaveMode;
  onMode: (mode: SaveMode) => void;
}) {
  const { t } = useTranslation();
  const { compression } = view;
  const missing = view.optionsMissing && <p className={styles['hint']}>{t('saving.mode.optionsMissing')}</p>;
  if (!view.modeSwitch) {
    // Without the switch only while originals are off, which the save options say together with the size and
    // quality (a save stored by an older version of the extension: a screenshot, without a text).
    if (view.originalsAllowed !== false || !compression) return null;
    return (
      <p className={styles['hint']}>
        {t('saving.mode.alwaysCompressed', { side: compression.maxSide, quality: compression.quality })}
      </p>
    );
  }
  const hint =
    mode === 'original'
      ? t('saving.mode.originalHint')
      : compression
        ? t('saving.mode.compressedUpTo', { side: compression.maxSide, quality: compression.quality })
        : t('saving.mode.compressedHint');
  return (
    <div className={styles['mode']}>
      <SegmentedSwitch
        label={t('saving.mode.label')}
        name="mode"
        options={[
          { value: 'original', label: t('saving.mode.original') },
          { value: 'compressed', label: t('saving.mode.compressed') },
        ]}
        value={mode}
        onChange={onMode}
      />
      <p className={styles['hint']}>{hint}</p>
      {missing}
    </div>
  );
}

function Header({ titleId, image }: { titleId: string; image: ImageSummary | undefined }) {
  const { t } = useTranslation();
  return (
    <div className={styles['header']}>
      {image?.preview && <img className={styles['preview']} src={image.preview} alt="" />}
      <div className={styles['heading']}>
        <h2 id={titleId} className={styles['title']}>
          {t('saving.title')}
        </h2>
        {image && (
          <p className={styles['size']}>
            {image.screenshot
              ? t('saving.screenshotSize', { width: image.width, height: image.height })
              : t('saving.size', { width: image.width, height: image.height, size: formatBytes(t, image.bytes) })}
          </p>
        )}
      </div>
    </div>
  );
}
