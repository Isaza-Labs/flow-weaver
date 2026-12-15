<script lang="ts">
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import { authStore } from '$lib/stores/auth.svelte';
  import { themeStore } from '$lib/stores/theme.svelte';
  import { prefsStore } from '$lib/stores/prefs.svelte';
  import { registerShortcut } from '$lib/utils/shortcuts';
  import { paletteEntries } from '$lib/nav/registry';
  import { Sun, Moon, Search, PanelLeft, Rows3 } from 'lucide-svelte';
  import type { IconComponent } from '$lib/components/ui';

  // Cmd/Ctrl+K jump-to-anywhere, plus the create actions — the same palette as
  // Nashira's. Destinations come from $lib/nav/registry, so a page in the sidebar
  // is in the palette by construction; actions sort first, because someone who
  // opens the palette to *do* something should not scroll past every destination.
  // FlowWeaver adds its Appearance commands at the end.
  type Command = {
    id: string;
    label: string;
    keywords?: string;
    icon?: IconComponent;
    section: string;
    run: () => void;
  };

  let open = $state(false);
  let query = $state('');
  let cursor = $state(0);
  let inputEl = $state<HTMLInputElement | null>(null);
  // Element focused before the palette opened, restored on close.
  let prevFocus: HTMLElement | null = null;

  function show() {
    prevFocus = (document.activeElement as HTMLElement) ?? null;
    open = true;
    query = '';
    cursor = 0;
    queueMicrotask(() => inputEl?.focus());
  }
  function hide() {
    open = false;
    // Return focus to wherever the user was, unless a command moved it.
    prevFocus?.focus?.();
    prevFocus = null;
  }

  const entries = $derived(paletteEntries(authStore.session?.role));

  const commands = $derived.by<Command[]>(() => [
    ...entries.map((e) => ({
      id: `${e.isAction ? 'do' : 'go'}:${e.href}`,
      label: e.label,
      keywords: `${e.group} ${e.keywords}`,
      icon: e.icon,
      section: e.group,
      run: () => goto(e.href),
    })),
    { id: 'theme-toggle', label: themeStore.mode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode', section: 'Appearance', icon: themeStore.mode === 'dark' ? Sun : Moon, run: () => themeStore.toggleMode() },
    { id: 'sidebar-collapse', label: prefsStore.sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar', section: 'Appearance', icon: PanelLeft, run: () => prefsStore.toggleSidebar() },
    { id: 'density-toggle', label: prefsStore.density === 'compact' ? 'Comfortable table density' : 'Compact table density', section: 'Appearance', icon: Rows3, run: () => prefsStore.toggleDensity() },
  ]);

  // `g` then a letter jumps without opening the palette — the same letters as
  // Nashira, pointed at FlowWeaver's equivalents. Only armed outside text entry,
  // and only for a moment, so a stray `g` cannot swallow the next key. A letter
  // whose page this role cannot reach does nothing.
  const CHORDS: Record<string, string> = {
    c: '/ai/chat',
    o: '/',
    d: '/devices',
    w: '/workflows',
    s: '/snippets',
    i: '/integrations',
    r: '/admin/artifacts',
    h: '/docs',
  };
  const CHORD_MS = 1200;
  let chordArmed = $state(false);
  let chordTimer: ReturnType<typeof setTimeout> | undefined;

  const reachable = $derived(new Set(entries.filter((e) => !e.isAction).map((e) => e.href)));
  const chordKeys = $derived(Object.keys(CHORDS).filter((k) => reachable.has(CHORDS[k])));

  function disarmChord() {
    chordArmed = false;
    if (chordTimer) clearTimeout(chordTimer);
  }

  function isTyping(target: EventTarget | null): boolean {
    const el = target as HTMLElement | null;
    if (!el) return false;
    const tag = el.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
  }

  function onWindowKeydown(e: KeyboardEvent) {
    if (open || e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target)) return;
    if (chordArmed) {
      const href = CHORDS[e.key.toLowerCase()];
      disarmChord();
      if (href && reachable.has(href)) {
        e.preventDefault();
        goto(href);
      }
      return;
    }
    if (e.key.toLowerCase() === 'g') {
      chordArmed = true;
      chordTimer = setTimeout(disarmChord, CHORD_MS);
    }
  }

  const filtered = $derived.by(() => {
    const q = query.trim().toLowerCase();
    if (!q) return commands;
    return commands.filter((c) =>
      c.label.toLowerCase().includes(q) || (c.keywords ?? '').toLowerCase().includes(q),
    );
  });

  // Keep cursor in range whenever the filtered list shrinks.
  $effect(() => {
    if (cursor >= filtered.length) cursor = Math.max(0, filtered.length - 1);
  });

  const activeId = $derived(filtered[cursor]?.id);

  // Keep the highlighted row in view as the cursor moves with the keyboard.
  $effect(() => {
    if (!open || !activeId) return;
    queueMicrotask(() =>
      document.getElementById(`palette-opt-${activeId}`)?.scrollIntoView({ block: 'nearest' }),
    );
  });

  function runAt(index: number) {
    const cmd = filtered[index];
    if (!cmd) return;
    // Closing restores focus to prevFocus; null it first so a navigating
    // command isn't yanked back to the old element.
    prevFocus = null;
    open = false;
    queueMicrotask(() => cmd.run());
  }

  function handleKey(e: KeyboardEvent) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      cursor = Math.min(cursor + 1, filtered.length - 1);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      cursor = Math.max(cursor - 1, 0);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      runAt(cursor);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      hide();
    } else if (e.key === 'Tab') {
      // Single-input modal — keep focus on the search field.
      e.preventDefault();
    }
  }

  onMount(() => {
    const offCmdK = registerShortcut({
      id: 'palette-open-cmdk',
      label: 'Open command palette',
      key: 'k',
      ctrlOrMeta: true,
      allowInInput: true,
      handler: () => (open ? hide() : show()),
    });
    const offSlash = registerShortcut({
      id: 'palette-open-slash',
      label: 'Quick search',
      key: '/',
      handler: () => show(),
    });
    return () => {
      offCmdK();
      offSlash();
    };
  });
</script>

<svelte:window onkeydown={onWindowKeydown} />

{#if chordArmed && !open}
  <div
    class="fixed bottom-4 left-1/2 -translate-x-1/2 z-[72] px-3 py-1.5 text-xs text-surface-700-300 bg-surface-100-900 border border-surface-300-700 rounded-lg shadow-xl"
    role="status"
  >
    <kbd class="font-mono px-1 rounded bg-surface-200-800/60">g</kbd> … press {chordKeys.join(' · ')}
  </div>
{/if}

{#if open}
  <div
    class="fixed inset-0 z-[70] flex items-start justify-center pt-[15vh] px-4 bg-surface-950/70 backdrop-blur-sm"
    role="presentation"
    onclick={(e) => { if (e.target === e.currentTarget) hide(); }}
  >
    <div
      class="w-full max-w-lg bg-surface-100-900 border border-surface-300-700 rounded-xl shadow-2xl overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
    >
      <div class="flex items-center gap-2 px-3 h-11 border-b border-surface-200-800/60">
        <Search size={14} class="text-surface-500" />
        <input
          bind:this={inputEl}
          bind:value={query}
          onkeydown={handleKey}
          placeholder="Type a command or search…"
          class="flex-1 bg-transparent outline-none text-sm placeholder:text-surface-500"
          aria-label="Command search"
          role="combobox"
          aria-expanded="true"
          aria-controls="palette-listbox"
          aria-activedescendant={activeId ? `palette-opt-${activeId}` : undefined}
        />
        <span class="text-[10px] font-mono text-surface-500 px-1.5 py-0.5 rounded bg-surface-200-800/50">ESC</span>
      </div>
      <div id="palette-listbox" role="listbox" aria-label="Commands" class="max-h-[50vh] overflow-y-auto py-1.5">
        {#if filtered.length === 0}
          <div class="px-4 py-8 text-center text-sm text-surface-500">No commands match.</div>
        {:else}
          {#each filtered as cmd, i (cmd.id)}
            {@const sectionChanged = i === 0 || filtered[i - 1].section !== cmd.section}
            {#if sectionChanged}
              <div class="px-3 pt-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-surface-500">{cmd.section}</div>
            {/if}
            <button
              type="button"
              id="palette-opt-{cmd.id}"
              role="option"
              aria-selected={cursor === i}
              tabindex="-1"
              onmousemove={() => (cursor = i)}
              onclick={() => runAt(i)}
              class="w-full flex items-center gap-2.5 px-3 h-8 text-sm text-left cursor-pointer
                {cursor === i ? 'bg-primary-500/15 text-primary-100' : 'text-surface-700-300 hover:bg-surface-200-800/40'}"
            >
              {#if cmd.icon}
                <cmd.icon size={14} class={cursor === i ? 'text-primary-300' : 'text-surface-500'} />
              {/if}
              <span class="flex-1 truncate">{cmd.label}</span>
            </button>
          {/each}
        {/if}
      </div>
      <div class="flex items-center justify-between gap-3 px-3 py-1.5 text-[10px] text-surface-500 border-t border-surface-200-800/60 bg-surface-200-800/20">
        <span>↑↓ navigate · ↵ run</span>
        <span>⌘K / Ctrl+K to toggle · g + letter to jump</span>
      </div>
    </div>
  </div>
{/if}
