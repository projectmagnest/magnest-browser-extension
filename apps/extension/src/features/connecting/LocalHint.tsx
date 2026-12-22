import { Button, Notice } from '@magnest-ext/ui';
import { useTranslation } from 'react-i18next';
import { useAccountActions } from './api';

/** EXT-CONN-3: every address works only in the home network. Never blocks anything; can be dismissed for good. */
export function LocalHint({ onAddAddress }: { onAddAddress: () => void }) {
  const { t } = useTranslation();
  const { dismissLocalHint } = useAccountActions();
  return (
    <Notice
      actions={
        <>
          <Button variant="quiet" onClick={onAddAddress}>
            {t('localHint.addAddress')}
          </Button>
          <Button
            variant="quiet"
            onClick={() => {
              dismissLocalHint.mutate();
            }}
          >
            {t('localHint.dismiss')}
          </Button>
        </>
      }
    >
      {t('localHint.text')}
    </Notice>
  );
}
