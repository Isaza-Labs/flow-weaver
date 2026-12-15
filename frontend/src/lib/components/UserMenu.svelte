<script lang="ts">
  // The identity chip at the foot of the sidebar, and the menu it opens — the same
  // chip and the same three entries as Nashira's, so the corner of the screen where
  // you find your account and the admin dashboard works identically in both.
  //
  // With the rail collapsed to icons there is no room for the name, so the chip
  // shrinks to the avatar and the menu carries the identity in a header instead.
  import { tick } from 'svelte';
  import { authStore } from '$lib/stores/auth.svelte';
  import { Gauge, CircleUser, LogOut } from 'lucide-svelte';
  import { clickOutside } from '$lib/utils/clickOutside';

  let { collapsed = false }: { collapsed?: boolean } = $props();

  let open = $state(false);
  let triggerEl = $state<HTMLButtonElement | null>(null);
  let menuEl = $state<HTMLDivElement | null>(null);

  const session = $derived(authStore.session);
  const initials = $derived((session?.username ?? '?').slice(0, 2));
  const isAdmin = $derived(session?.role === 'admin');

  async function openMenu() {
    open = true;
    await tick();
    menuEl?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
  }
  function closeMenu(refocus = true) {
    open = false;
    if (refocus) triggerEl?.focus();
  }
  // Arrow-key roving over the menu items; Escape closes and returns focus.
  function onMenuKeydown(e: KeyboardEvent) {
    if (e.key === 'Escape') {
      e.preventDefault();
      closeMenu();
      return;
    }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const items = Array.from(menuEl?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []);
    if (items.length === 0) return;
    const idx = items.indexOf(document.activeElement as HTMLElement);
    const next =
      e.key === 'ArrowDown' ? (idx + 1) % items.length : (idx - 1 + items.length) % items.length;
    items[next].focus();
  }

  const ITEM =
    'w-full flex items-center gap-2.5 px-3 py-2 text-left text-sm text-surface-700-300 hover:bg-surface-200-800/60 hover:text-surface-900-100 focus:bg-surface-200-800/60 focus:outline-none transition-colors';
</script>

<div class="relative" use:clickOutside={() => closeMenu(false)}>
  <button
    bind:this={triggerEl}
    type="button"
    onclick={() => (open ? closeMenu(false) : openMenu())}
    class="flex w-full items-center gap-2 rounded-md text-left transition-colors cursor-pointer hover:bg-surface-200-800/50
      {collapsed ? 'justify-center p-1' : 'px-2 py-1.5'} {open ? 'bg-surface-200-800/50' : ''}"
    aria-label="Open user menu"
    aria-expanded={open}
    aria-haspopup="menu"
    title={collapsed ? (session?.username ?? 'User menu') : undefined}
  >
    <div
      class="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-primary-500/15 text-xs font-semibold uppercase text-primary-700-300"
    >
      {initials}
    </div>
    {#if !collapsed}
      <div class="min-w-0">
        <div class="truncate text-sm font-medium text-surface-900-100">{session?.username}</div>
        <div class="truncate text-[11px] capitalize text-surface-600-400">{session?.role ?? ''}</div>
      </div>
    {/if}
  </button>

  {#if open && session}
    <div
      bind:this={menuEl}
      class="absolute bottom-full left-0 mb-2 w-56 bg-surface-100-900 border border-surface-300-700 rounded-lg shadow-2xl shadow-black/40 py-1 z-50 animate-in fade-in overflow-hidden"
      role="menu"
      tabindex="-1"
      onkeydown={onMenuKeydown}
    >
      {#if collapsed}
        <!-- Identity summary, only when the chip itself cannot show it. -->
        <div class="px-3 py-2 mb-1 border-b border-surface-200-800/60">
          <div class="text-xs font-semibold text-surface-900-100 truncate leading-tight">
            {session.username}
          </div>
          <div class="text-[10px] text-surface-500 truncate leading-tight capitalize mt-0.5">
            {session.role}
          </div>
        </div>
      {/if}

      {#if isAdmin}
        <a href="/admin" role="menuitem" onclick={() => closeMenu(false)} class={ITEM}>
          <Gauge size={14} class="shrink-0 text-primary-400" />
          <span>Admin dashboard</span>
        </a>
      {/if}

      <a href="/settings/password" role="menuitem" onclick={() => closeMenu(false)} class={ITEM}>
        <CircleUser size={14} class="shrink-0 text-surface-500" />
        <span>Account and password</span>
      </a>

      <div class="my-1 border-t border-surface-200-800/60"></div>

      <a href="/logout" role="menuitem" onclick={() => closeMenu(false)} class={ITEM}>
        <LogOut size={14} class="shrink-0 text-surface-500" />
        <span>Sign out</span>
      </a>
    </div>
  {/if}
</div>
