import type { Keytten, KeyttenSession } from 'keytten';
import { get } from 'svelte/store';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const LOGGED_OUT: KeyttenSession = {
  isAuthenticated: false,
  pubkey: '',
  method: null,
  canSign: false,
};
const ALICE = 'a'.repeat(64);
const BOB = 'b'.repeat(64);

function loggedIn(pubkey: string, method: KeyttenSession['method'] = 'nip07'): KeyttenSession {
  return { isAuthenticated: true, pubkey, method, canSign: true };
}

function createFakeKeytten() {
  const listeners = new Set<(session: KeyttenSession) => void>();
  let value = LOGGED_OUT;
  return {
    listeners,
    emit(session: KeyttenSession) {
      value = session;
      for (const listener of listeners) listener(session);
    },
    session: {
      get value() {
        return value;
      },
      subscribe(listener: (session: KeyttenSession) => void) {
        listeners.add(listener);
        listener(value);
        return () => listeners.delete(listener);
      },
    },
    restore: vi.fn(async () => {}),
    open: vi.fn(async () => {}),
    openAccount: vi.fn(async () => {}),
    destroy: vi.fn(),
  };
}

type FakeKeytten = ReturnType<typeof createFakeKeytten>;

const createKeytten = vi.fn();
vi.mock('keytten', () => ({ createKeytten }));

let created: FakeKeytten[];

async function load() {
  const [{ authStore }, { languageStore }] = await Promise.all([
    import('./auth'),
    import('./i18n'),
  ]);
  return { authStore, languageStore };
}

beforeEach(() => {
  vi.resetModules();
  // Vitest runs as SSR, where keytten is not available.
  vi.stubEnv('SSR', false);
  vi.stubGlobal('localStorage', { 'keytten:session': '{}' });
  created = [];
  createKeytten.mockReset().mockImplementation(() => {
    const fake = createFakeKeytten();
    created.push(fake);
    return fake as unknown as Keytten;
  });
});

describe('authStore', () => {
  it('restores the last login', async () => {
    const { authStore } = await load();
    const ready = authStore.init();
    expect(get(authStore)).toEqual({ isLoggedIn: false, pubkey: null, method: null });
    await ready;
    expect(created[0].restore).toHaveBeenCalledOnce();

    created[0].emit(loggedIn(ALICE, 'nosskey'));
    expect(get(authStore)).toEqual({ isLoggedIn: true, pubkey: ALICE, method: 'nosskey' });
  });

  it('does not load keytten without a saved login, until the user logs in', async () => {
    vi.stubGlobal('localStorage', { language: 'ja' });
    const { authStore } = await load();
    await authStore.init();
    expect(created).toHaveLength(0);

    await authStore.login();
    created[0].emit(loggedIn(ALICE));
    expect(get(authStore).pubkey).toBe(ALICE);
  });

  it('follows account switches and logouts', async () => {
    const { authStore } = await load();
    await authStore.init();
    created[0].emit(loggedIn(ALICE));
    created[0].emit(loggedIn(BOB, 'nsec'));
    expect(get(authStore)).toEqual({ isLoggedIn: true, pubkey: BOB, method: 'nsec' });
    created[0].emit(LOGGED_OUT);
    expect(get(authStore)).toEqual({ isLoggedIn: false, pubkey: null, method: null });
  });

  it('stays logged out when the dialog is cancelled', async () => {
    const { authStore } = await load();
    await authStore.login();
    expect(created[0].open).toHaveBeenCalledOnce();
    expect(get(authStore).isLoggedIn).toBe(false);
  });

  it('creates keytten once and subscribes once', async () => {
    const { authStore } = await load();
    await Promise.all([authStore.init(), authStore.login()]);
    await authStore.openAccount();
    expect(created).toHaveLength(1);
    expect(created[0].listeners.size).toBe(1);
  });

  it('opens the dialog in the new language after a language change', async () => {
    const { authStore, languageStore } = await load();
    await authStore.init();
    languageStore.setLanguage('ja');
    await authStore.login();

    expect(created[0].destroy).toHaveBeenCalledOnce();
    expect(created[0].listeners.size).toBe(0);
    expect(createKeytten.mock.lastCall?.[0]).toMatchObject({ locale: 'ja' });
    created[1].emit(loggedIn(ALICE));
    expect(get(authStore).pubkey).toBe(ALICE);
  });

  it('keeps the session over a language change while logged in', async () => {
    const { authStore, languageStore } = await load();
    await authStore.init();
    created[0].emit(loggedIn(ALICE, 'nsec'));
    languageStore.setLanguage('ja');
    await authStore.openAccount();
    expect(created).toHaveLength(1);
    expect(created[0].destroy).not.toHaveBeenCalled();
  });

  it('can be retried after keytten failed to start', async () => {
    const { authStore } = await load();
    createKeytten.mockImplementationOnce(() => {
      throw new Error('failed');
    });
    await expect(authStore.login()).rejects.toThrow('failed');
    await authStore.login();
    expect(created[0].open).toHaveBeenCalledOnce();
  });
});
