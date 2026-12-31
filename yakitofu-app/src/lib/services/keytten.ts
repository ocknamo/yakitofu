import type { Keytten, KeyttenProfile } from 'keytten';
import { catchError, filter, firstValueFrom, map, of, timeout } from 'rxjs';
import { get } from 'svelte/store';
import { type Language, languageStore } from '../stores/i18n';
import { resolveProfiles } from './profileResolver';

/** keytten itself gives up on a profile after 8 seconds. */
const PROFILE_TIMEOUT = 7000;

/** Every event kind this app signs, so a remote signer can approve them once at login. */
const SIGNED_KINDS = [8, 10008, 30008, 30009];

/** Start of every key keytten saves under. Changing it loses the saved logins. */
const STORAGE_PREFIX = 'keytten:';

let instance: { keytten: Keytten; locale: Language } | null = null;
let creating: Promise<Keytten> | null = null;

/** Name and picture for keytten's screens, from the app's own relays and cache. */
function getProfile(pubkey: string): Promise<KeyttenProfile | null> {
  return firstValueFrom(
    resolveProfiles([pubkey]).pipe(
      map((profiles) => profiles.get(pubkey)),
      filter((profile) => profile !== undefined),
      map((profile) => ({
        name: profile.displayName || profile.name,
        picture: profile.picture,
      })),
      timeout(PROFILE_TIMEOUT),
      catchError(() => of(null))
    ),
    { defaultValue: null }
  );
}

async function create(): Promise<Keytten> {
  // A constant in the build, so this drops the import below from the server bundle.
  // There, keytten's QR code package needs Node built-ins and fails the Pages deploy.
  if (import.meta.env.SSR) throw new Error('keytten is browser only');

  const { createKeytten } = await import('keytten');
  const locale = get(languageStore);
  const keytten = createKeytten({
    appName: 'Yakitofu',
    storagePrefix: STORAGE_PREFIX,
    methods: ['nip07', 'nosskey', 'nip46', 'nsec'],
    permissions: SIGNED_KINDS.map((kind) => `sign_event:${kind}`),
    locale,
    // Yakitofu only has a light UI.
    theme: 'light',
    colors: { accent: '#f54900' },
    getProfile,
  });
  instance = { keytten, locale };
  return keytten;
}

/**
 * Whether this browser may have a login to bring back. Checked without loading
 * keytten, so that visitors who never logged in do not download it.
 */
export function hasSavedLogin(): boolean {
  return Object.keys(localStorage).some((key) => key.startsWith(STORAGE_PREFIX));
}

/** The page's keytten, created on the first call. Browser only. */
export async function getKeytten(): Promise<Keytten> {
  if (instance) return instance.keytten;
  creating ??= create().finally(() => {
    // Allow a later retry after a failed load.
    creating = null;
  });
  return creating;
}

/**
 * Like `getKeytten`, but in the current language. keytten's locale is fixed at
 * creation, so it is created anew when the language changed. While logged in the
 * old one is kept, because an unsaved or unlocked secret key would be lost.
 */
export async function getLocalizedKeytten(): Promise<Keytten> {
  const keytten = await getKeytten();
  const isStale = instance?.locale !== get(languageStore);
  if (!isStale || keytten.session.value.isAuthenticated) return keytten;

  keytten.destroy();
  instance = null;
  return getKeytten();
}
