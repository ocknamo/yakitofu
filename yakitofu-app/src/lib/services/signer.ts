import { get } from 'svelte/store';
import type { NostrEvent } from '../../types/nostr';
import { t } from '../stores/i18n';
import { getKeytten } from './keytten';

/** Messages for the failures a user can act on, by `KeyttenError.code`. */
const ERROR_MESSAGES: Record<string, string> = {
  not_logged_in: 'loginRequired',
  session_changed: 'signSessionChanged',
  identity_mismatch: 'signIdentityMismatch',
  signer_unavailable: 'signSignerUnavailable',
  declined: 'signDeclined',
  timeout: 'signTimeout',
};

function toDisplayError(error: unknown): unknown {
  // An error of the extension or signer app itself is no KeyttenError; pass it on.
  if (!(error instanceof Error) || error.name !== 'KeyttenError') return error;
  const key = ERROR_MESSAGES[(error as Error & { code: string }).code];
  return key ? new Error(get(t)(key), { cause: error }) : error;
}

/** Sign an event with the logged-in account, whichever way the user logged in. */
export async function signEvent(event: NostrEvent): Promise<NostrEvent> {
  const keytten = await getKeytten();
  try {
    return await keytten.signEvent(event);
  } catch (error) {
    throw toDisplayError(error);
  }
}
