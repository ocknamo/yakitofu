import { fetchUserProfileSSR } from '#lib/server/nostrFetch.ts';
import { npubToHex } from '#lib/utils/npubConverter.ts';
import type { UserProfile } from '#lib/utils/userProfileParser.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params }) => {
  let pubkey: string;
  try {
    pubkey = npubToHex(params.npub);
  } catch {
    return { profile: null as UserProfile | null, pubkey: '', npub: params.npub };
  }

  const profile = await fetchUserProfileSSR(pubkey);

  return { profile, pubkey, npub: params.npub };
};
