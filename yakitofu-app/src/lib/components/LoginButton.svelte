<script lang="ts">
import { resolveProfiles } from '../services/profileResolver';
import { authStore } from '../stores/auth';
import { t } from '../stores/i18n';
import { hexToNpub } from '../utils/npubConverter';
import type { UserProfile } from '../utils/userProfileParser';
import ProfileAvatar from './ProfileAvatar.svelte';

let profile: UserProfile | null = $state(null);
let failed = $state(false);

// Resolves when the dialog closes; keytten shows login errors in the dialog itself.
async function show(dialog: () => Promise<void>) {
  failed = false;
  try {
    await dialog();
  } catch (error) {
    console.error('[LoginButton] failed to open the dialog', error);
    failed = true;
  }
}

let pubkey = $derived($authStore.pubkey);
let npubKey = $derived(pubkey ? hexToNpub(pubkey) : '');

// Fetch profile when logged in or switched to another account
$effect(() => {
  profile = null;
  if (!pubkey) return;

  const subscription = resolveProfiles([pubkey]).subscribe((profiles) => {
    const p = profiles.get(pubkey);
    if (p) profile = p;
  });

  return () => subscription.unsubscribe();
});
</script>

{#if $authStore.isLoggedIn}
  <div class="flex items-center gap-3">
    <!-- Avatar link -->
    <a href="/user/{npubKey}" class="shrink-0">
      {#if profile?.picture}
        <ProfileAvatar
          src={profile.picture}
          alt={profile.displayName || profile.name || ''}
          class="w-9 h-9 hover:ring-2 hover:ring-orange-300 transition-all"
        />
      {:else}
        <div
          class="w-9 h-9 rounded-full bg-orange-100 flex items-center justify-center text-orange-600 font-semibold hover:ring-2 hover:ring-orange-300 transition-all"
        >
          {profile?.displayName?.charAt(0).toUpperCase() || profile?.name?.charAt(0).toUpperCase() || '?'}
        </div>
      {/if}
    </a>

    <!-- npub (hidden on mobile) -->
    <a
      href="/user/{npubKey}"
      class="hidden sm:block text-xs font-mono text-gray-700 hover:text-orange-500 transition-colors truncate max-w-36"
    >
      {npubKey.slice(0, 16)}...{npubKey.slice(-8)}
    </a>

    <button
      onclick={() => show(authStore.openAccount)}
      class="px-2 py-1 bg-orange-500 hover:bg-orange-600 text-white rounded text-xs transition-colors whitespace-nowrap"
    >
      {$t('account')}
    </button>
  </div>
{:else}
  <div>
    <button
      onclick={() => show(authStore.login)}
      class="px-6 py-3 bg-orange-500 hover:bg-orange-600 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-md transition-colors text-sm md:text-base font-medium"
    >
      {$t('login')}
    </button>
  </div>
{/if}

{#if failed}
  <p role="alert" class="mt-1 text-xs text-red-700">{$t('loginFailed')}</p>
{/if}
