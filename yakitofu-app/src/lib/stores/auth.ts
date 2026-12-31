import type { Keytten, KeyttenMethod } from 'keytten';
import { writable } from 'svelte/store';
import { getKeytten, getLocalizedKeytten, hasSavedLogin } from '../services/keytten';

export interface AuthState {
  isLoggedIn: boolean;
  pubkey: string | null;
  method: KeyttenMethod | null;
}

/** Mirrors the keytten session, which is the source of truth for who is logged in. */
function createAuthStore() {
  const { subscribe, set } = writable<AuthState>({
    isLoggedIn: false,
    pubkey: null,
    method: null,
  });

  let followed: Keytten | null = null;
  let unfollow: (() => void) | null = null;

  function follow(keytten: Keytten): Keytten {
    if (keytten !== followed) {
      unfollow?.();
      followed = keytten;
      unfollow = keytten.session.subscribe(({ isAuthenticated, pubkey, method }) => {
        set({ isLoggedIn: isAuthenticated, pubkey: pubkey || null, method });
      });
    }
    return keytten;
  }

  return {
    subscribe,
    /** Bring back the last login without showing anything. */
    init: async () => {
      if (!hasSavedLogin()) return;
      await follow(await getKeytten()).restore();
    },
    /** Show the login (or unlock) dialog. Resolves when it closes, also when cancelled. */
    login: async () => {
      await follow(await getLocalizedKeytten()).open();
    },
    /** Show the account screen: switch, add or log out accounts. */
    openAccount: async () => {
      await follow(await getLocalizedKeytten()).openAccount();
    },
  };
}

export const authStore = createAuthStore();
