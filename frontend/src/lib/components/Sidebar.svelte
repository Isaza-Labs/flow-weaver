<script lang="ts">
  import { page } from '$app/state';
  import { onMount, tick } from 'svelte';
  import { slide } from 'svelte/transition';
  import { authStore } from '$lib/stores/auth.svelte';
  import { animate, stagger, prefersReducedMotion } from '$lib/anim';
  import { sidebarFor, isPathActive } from '$lib/nav/registry';
  import { ChevronDown } from 'lucide-svelte';

  // Left navigation. The tree, the roles and the labels all come from
  // $lib/nav/registry — this file is presentation, and behaves like Nashira's:
  // groups are collapsible, but the group holding the current page always opens
  // regardless of stored state, because navigation must never hide where you are.
  //
  // FlowWeaver adds one thing Nashira does not have: the whole rail can collapse
  // to icons (prefsStore.sidebarCollapsed). In that mode every group is open and
  // separated by a rule, since there are no headers to click.
  let { collapsed = false }: { collapsed?: boolean } = $props();

  const COLLAPSE_KEY = 'flowweaver:nav-collapsed';

  const role = $derived(authStore.session?.role ?? '');
  const groups = $derived(sidebarFor(role));

  let folded = $state<Record<string, boolean>>(readFolded());

  function readFolded(): Record<string, boolean> {
    if (typeof localStorage === 'undefined') return {};
    try {
      const raw = localStorage.getItem(COLLAPSE_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return typeof parsed === 'object' && parsed !== null ? parsed : {};
    } catch {
      return {};
    }
  }

  function toggle(id: string) {
    folded = { ...folded, [id]: !folded[id] };
    try {
      localStorage.setItem(COLLAPSE_KEY, JSON.stringify(folded));
    } catch {
      /* storage unavailable — the fold still works for this session */
    }
  }

  function itemActive(owns: string[]): boolean {
    return owns.some((href) => isPathActive(page.url.pathname, href));
  }

  function groupHasActive(items: { owns: string[] }[]): boolean {
    return items.some((i) => itemActive(i.owns));
  }

  // Keep the current page in view. With Govern on the rail the list is taller than
  // a laptop screen, and a highlighted item scrolled out of sight tells nobody
  // where they are. `nearest` leaves the scroll alone when it is already visible.
  $effect(() => {
    void page.url.pathname;
    void collapsed;
    if (!navEl) return;
    const el = navEl;
    tick().then(() =>
      el.querySelector<HTMLElement>('[aria-current="page"]')?.scrollIntoView({ block: 'nearest' }),
    );
  });

  // One orchestrated entrance on mount. The sidebar survives navigation, so this
  // plays once per full load, not on every page change.
  let navEl = $state<HTMLElement | null>(null);
  onMount(() => {
    if (!navEl || prefersReducedMotion()) return;
    const items = navEl.querySelectorAll<HTMLElement>('.nav-item');
    animate(items, {
      opacity: [0, 1],
      translateX: [-8, 0],
      duration: 320,
      ease: 'outCubic',
      delay: stagger(28),
    });
  });
</script>

<nav bind:this={navEl} class="flex flex-col gap-0.5 px-2 py-3" aria-label="Primary">
  {#each groups as group (group.id)}
    {@const hasActive = groupHasActive(group.items)}
    {@const open = collapsed || hasActive || !folded[group.id]}

    {#if group.label && collapsed}
      <div class="my-1 mx-2 border-t border-surface-200-800/40"></div>
    {:else if group.label}
      <button
        type="button"
        onclick={() => toggle(group.id)}
        aria-expanded={open}
        class="flex w-full items-center gap-1 rounded px-2 pt-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-surface-500/80 transition-colors hover:text-surface-800-200 cursor-pointer"
      >
        <ChevronDown
          size={11}
          class="shrink-0 transition-transform duration-150 {open ? '' : '-rotate-90'}"
        />
        {group.label}
      </button>
    {/if}

    {#if open}
      <!-- The wrapper exists so a folding group slides shut instead of vanishing;
           it re-declares the nav's item rhythm inside itself. -->
      <div class="flex flex-col gap-0.5" transition:slide={{ duration: 150 }}>
        {#each group.items as item (item.href)}
          {@const active = itemActive(item.owns)}
          <a
            href={item.href}
            aria-current={active ? 'page' : undefined}
            title={collapsed ? item.label : undefined}
            class="nav-item group relative flex items-center {collapsed ? 'justify-center px-0' : 'gap-2.5 px-2'} h-8 rounded-md text-sm cursor-pointer transition-all duration-150
              {active
                ? 'bg-primary-500/12 text-primary-700-300 ring-1 ring-inset ring-primary-500/25'
                : 'text-surface-600-400 hover:bg-surface-200-800/50 hover:text-surface-900-100 ring-1 ring-inset ring-transparent'}"
          >
            {#if active && !collapsed}
              <span class="absolute left-0 top-1.5 bottom-1.5 w-0.5 rounded-r bg-primary-400" aria-hidden="true"></span>
            {/if}
            <item.icon
              size={15}
              class={active
                ? 'text-primary-700-300'
                : 'text-surface-500 group-hover:text-surface-700-300 transition-colors'}
            />
            {#if !collapsed}
              <span class="font-medium">{item.label}</span>
            {/if}
          </a>
        {/each}
      </div>
    {/if}
  {/each}
</nav>
