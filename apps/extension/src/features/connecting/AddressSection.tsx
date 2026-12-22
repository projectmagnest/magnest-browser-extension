import {
  hostPermissionOrigins,
  parseServerAddress,
  type AddressChange,
  type AddressCheck,
  type ConnectionState,
} from '@magnest-ext/core';
import { Button, IconButton, TextField } from '@magnest-ext/ui';
import { useEffect, useRef, useState, type SubmitEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useServices } from '../../app';
import { useAddressChanges, useConnectionCheck } from './api';
import { LocalHint } from './LocalHint';
import { useMessageText, type Message } from './messages';
import styles from './SettingsView.module.css';

type Connected = Exclude<ConnectionState, { kind: 'not-connected' }>;

/** EXT-CONN-2, 3, 4: the server's addresses in order, their status, adding, removing and moving them. */
export function AddressSection({ state, focusAdd }: { state: Connected; focusAdd: boolean }) {
  const { t } = useTranslation();
  const check = useConnectionCheck();
  const { remove, move } = useAddressChanges();
  const field = useRef<HTMLInputElement>(null);
  const statuses = new Map((check.data?.checks ?? []).map((item) => [item.address, item]));
  const last = state.addresses.length - 1;

  return (
    <section className={styles['section']} aria-labelledby="addresses-title">
      <div className={styles['sectionHeading']}>
        <h2 id="addresses-title" className={styles['sectionTitle']}>
          {t('settings.addresses.title')}
        </h2>
        <p className={styles['muted']}>{t('settings.addresses.intro')}</p>
      </div>
      <ul className={styles['list']}>
        {state.addresses.map((address, index) => (
          <li key={address} className={styles['row']}>
            <span className={styles['rowText']}>
              <span className={styles['address']}>{address}</span>
              <AddressStatus check={check.isFetching ? undefined : statuses.get(address)} />
            </span>
            <IconButton
              icon="arrow-up"
              label={t('settings.addresses.moveUp')}
              disabled={index === 0}
              onClick={() => {
                move.mutate({ address, direction: 'up' });
              }}
            />
            <IconButton
              icon="arrow-down"
              label={t('settings.addresses.moveDown')}
              disabled={index === last}
              onClick={() => {
                move.mutate({ address, direction: 'down' });
              }}
            />
            <IconButton
              icon="trash"
              label={last === 0 ? t('settings.addresses.removeLast') : t('settings.addresses.remove')}
              disabled={last === 0}
              onClick={() => {
                remove.mutate(address);
              }}
            />
          </li>
        ))}
      </ul>
      <AddAddressForm field={field} focus={focusAdd} />
      {state.localHint && (
        <LocalHint
          onAddAddress={() => {
            field.current?.focus();
          }}
        />
      )}
    </section>
  );
}

function AddressStatus({ check }: { check: AddressCheck | undefined }) {
  const { t } = useTranslation();
  if (!check) return <span className={styles['status']}>{t('settings.addresses.checking')}</span>;
  const status = t(`settings.addresses.status.${check.status}`);
  return (
    <span
      className={[styles['status'], check.status === 'in-use' ? styles['inUse'] : undefined].filter(Boolean).join(' ')}
    >
      {check.local ? t('settings.addresses.local', { status }) : status}
    </span>
  );
}

function AddAddressForm({ field, focus }: { field: React.RefObject<HTMLInputElement | null>; focus: boolean }) {
  const { t } = useTranslation();
  const messageText = useMessageText();
  const { requestHostPermission } = useServices();
  const { add } = useAddressChanges();
  const [address, setAddress] = useState('');
  const [error, setError] = useState<Message | undefined>();
  // Set at once in the click, so a second Enter during the permission prompt adds nothing twice.
  const busy = useRef(false);

  useEffect(() => {
    if (focus) field.current?.focus();
  }, [focus, field]);

  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy.current) return;
    const parsed = parseServerAddress(address);
    if (!parsed.ok) {
      setError({ key: `connecting.errors.${parsed.error}` as const });
      return;
    }
    setError(undefined);
    // EXT-CONN-2: the browser asks for access to the new address; this needs the click itself.
    const permission = requestHostPermission(hostPermissionOrigins(parsed.value));
    busy.current = true;
    void (async () => {
      try {
        if (!(await permission.catch(() => false))) {
          setError({ key: 'connecting.errors.permissionDenied' });
          return;
        }
        const change = await add.mutateAsync(parsed.value.text);
        if (change.kind === 'changed') setAddress('');
        else setError(addError(change.reason));
      } catch {
        setError({ key: 'connecting.errors.unexpected' });
      } finally {
        busy.current = false;
      }
    })();
  };

  return (
    <form className={styles['addForm']} onSubmit={submit} noValidate>
      <TextField
        ref={field}
        className={styles['addField']}
        label={t('settings.addresses.addLabel')}
        placeholder={t('settings.addresses.addPlaceholder')}
        value={address}
        maxLength={100}
        spellCheck={false}
        autoCapitalize="off"
        error={error ? messageText(error) : undefined}
        onChange={(event) => {
          setAddress(event.target.value);
        }}
      />
      <Button type="submit" variant="secondary" className={styles['addButton']} disabled={add.isPending}>
        {t('settings.addresses.add')}
      </Button>
    </form>
  );
}

function addError(reason: Extract<AddressChange, { kind: 'refused' }>['reason']): Message {
  switch (reason) {
    case 'duplicate':
      return { key: 'settings.addresses.errors.duplicate' };
    case 'other-server':
      return { key: 'settings.addresses.errors.otherServer' };
    case 'not-magnest':
      return { key: 'connecting.errors.notMagnest' };
    case 'empty':
    case 'invalid':
    case 'unsupported-scheme':
      return { key: `connecting.errors.${reason}` as const };
    case 'last-address':
    case 'not-connected':
      // Not answers to adding an address.
      return { key: 'connecting.errors.unexpected' };
  }
}
