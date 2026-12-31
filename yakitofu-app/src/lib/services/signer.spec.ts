import { beforeEach, describe, expect, it, vi } from 'vitest';
import { signEvent } from './signer';

const keytten = vi.hoisted(() => ({ signEvent: vi.fn() }));
vi.mock('./keytten', () => ({ getKeytten: async () => keytten }));

const event = { kind: 8, created_at: 1, tags: [], content: '' };

function keyttenError(code: string): Error {
  return Object.assign(new Error(code), { name: 'KeyttenError', code });
}

beforeEach(() => {
  keytten.signEvent.mockReset();
});

describe('signEvent', () => {
  it('signs with keytten', async () => {
    const signed = { ...event, id: 'id', pubkey: 'pubkey', sig: 'sig' };
    keytten.signEvent.mockResolvedValue(signed);
    await expect(signEvent(event)).resolves.toBe(signed);
    expect(keytten.signEvent).toHaveBeenCalledWith(event);
  });

  it('explains known failures and keeps the cause', async () => {
    const cause = keyttenError('identity_mismatch');
    keytten.signEvent.mockRejectedValue(cause);
    const error = await signEvent(event).catch((e) => e);
    expect(error.message).toContain('different account');
    expect(error.cause).toBe(cause);
  });

  it('passes other errors on as they are', async () => {
    for (const error of [keyttenError('invalid_event'), new Error('from the extension')]) {
      keytten.signEvent.mockRejectedValueOnce(error);
      await expect(signEvent(event)).rejects.toBe(error);
    }
  });
});
