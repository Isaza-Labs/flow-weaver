// The single source of truth for navigation.
//
// Modelled on Nashira's registry ($lib/nav/registry there) so the two consoles
// share one map: the same groups in the same order, the same labels for the same
// destinations, the same tabbed sections, the same palette. Someone moving
// between FlowWeaver and Nashira should never have to relearn where things are.
// FlowWeaver keeps its own URLs, and the destinations that only exist here
// (Subflows, QA lab, Agents, Permissions, Artifacts) slot into the group that
// Nashira would have put them in.
//
// Shape of the model:
//   PAGES     — every navigable destination, with the role that may reach it.
//   SECTIONS  — tabbed surfaces: several pages that are edited together and should
//               therefore be navigated together.
//   SIDEBAR   — the tree, referencing pages and sections by id.
//
// Everything else in this file is derivation: the sidebar, the command palette,
// the section tab bar and the dashboard quick-access picker all read from here.

import type { IconComponent } from '$lib/components/ui';
import {
  LayoutDashboard,
  LayoutGrid,
  MessageSquare,
  Sparkles,
  ScrollText,
  FileCode,
  Bot,
  Workflow,
  Component,
  Puzzle,
  GitBranch,
  Plug,
  Blocks,
  Mail,
  Terminal,
  Activity,
  CalendarClock,
  Server,
  Boxes,
  Layers,
  Vault,
  FlaskConical,
  FileText,
  ShieldAlert,
  ShieldCheck,
  Braces,
  Gauge,
  FileClock,
  Radar,
  Users,
  SlidersHorizontal,
  BookMarked,
  CircleUser,
  Palette,
} from 'lucide-svelte';

export type NavIcon = IconComponent;

export type NavRole = 'viewer' | 'operator' | 'admin';

/** Cumulative, mirroring the API policies: admin ⊃ operator ⊃ viewer. */
const RANK: Record<NavRole, number> = { viewer: 0, operator: 1, admin: 2 };

export function canSee(userRole: string | undefined, minRole: NavRole): boolean {
  const role = (userRole ?? '') as NavRole;
  return (RANK[role] ?? -1) >= RANK[minRole];
}

export type NavGroupId =
  | 'main'
  | 'operate'
  | 'build'
  | 'agent'
  | 'connect'
  | 'govern'
  | 'resources'
  | 'personal';

export type NavSectionId = 'ai-studio' | 'integrations';

export interface NavPage {
  href: string;
  label: string;
  icon: NavIcon;
  group: NavGroupId;
  minRole: NavRole;
  /** One line for the palette and the section tab title attribute. */
  desc: string;
  /** Extra terms the palette should match on. */
  keywords?: string;
  /** The tabbed surface this page belongs to, if any. */
  section?: NavSectionId;
  /**
   * A create action the palette can offer. The page opens with `?new=1`, which the
   * listing interprets by opening its create form.
   */
  action?: { label: string; keywords?: string; minRole?: NavRole };
  /**
   * Tabs inside the page, addressed as `?tab=<value>`. The palette lists each one
   * under its own name, so a tab stays findable as the page it used to be.
   */
  tabs?: NavTab[];
}

export interface NavTab {
  /** The `?tab=` value. */
  value: string;
  /** The label on the tab strip. */
  label: string;
  /** What the palette calls it, when the tab alone would be ambiguous. */
  paletteLabel?: string;
  desc: string;
  keywords?: string;
}

export interface NavSection {
  id: NavSectionId;
  label: string;
  icon: NavIcon;
  /** Shown under the section title on every page of the surface. */
  blurb: string;
}

// ── pages ───────────────────────────────────────────────────────────────

export const PAGES: NavPage[] = [
  // Main — the dashboard sits alone at the top, as in Nashira.
  {
    href: '/',
    label: 'Overview',
    icon: LayoutDashboard,
    group: 'main',
    minRole: 'viewer',
    desc: 'Platform status at a glance',
    keywords: 'dashboard home status summary quick access',
  },

  // Intelligence — the agent itself, and everything that decides what it knows
  // and may do. Sits above Build on purpose: the agent is the entry point to most
  // of what follows.
  {
    href: '/ai/chat',
    label: 'Chat',
    icon: MessageSquare,
    group: 'agent',
    minRole: 'viewer',
    desc: 'Ask the agent',
    keywords: 'ai agent ask assistant conversation',
  },
  {
    // FlowWeaver's AI landing page: counts, recent conversations, built-in tools.
    href: '/ai',
    label: 'Overview',
    icon: LayoutGrid,
    group: 'agent',
    minRole: 'viewer',
    section: 'ai-studio',
    desc: 'Conversations, providers and agents at a glance',
    keywords: 'ai summary tools composition',
  },
  {
    href: '/ai/skills',
    label: 'Prompt skills',
    icon: ScrollText,
    group: 'agent',
    minRole: 'viewer',
    section: 'ai-studio',
    desc: 'Knowledge always in the agent context',
    keywords: 'system prompt persona instructions markdown',
  },
  {
    href: '/ai/specs',
    label: 'API specs',
    icon: FileCode,
    group: 'agent',
    minRole: 'viewer',
    section: 'ai-studio',
    desc: 'OpenAPI documents the agent can call',
    keywords: 'openapi swagger yaml json operations dynamic',
  },
  {
    href: '/ai/providers',
    label: 'AI providers',
    icon: Sparkles,
    group: 'agent',
    minRole: 'viewer',
    section: 'ai-studio',
    desc: 'Which model answers, and where it runs',
    keywords: 'llm openai anthropic gemini deepseek ollama custom model inference',
  },
  {
    // FlowWeaver only: named agents combining a provider, skills and tools.
    href: '/ai/agents',
    label: 'Agents',
    icon: Bot,
    group: 'agent',
    minRole: 'viewer',
    section: 'ai-studio',
    desc: 'Named roles: a provider, a model, a tool allowlist and extra prompt',
    keywords: 'agent assistant persona role model tools allowlist',
  },

  // Build — the material workflows are made of.
  {
    href: '/workflows',
    label: 'Workflows',
    icon: Workflow,
    group: 'build',
    minRole: 'viewer',
    desc: 'Automation, versioned and promoted',
    keywords: 'automation runs dag yaml promote simulate',
    action: { label: 'New workflow', keywords: 'create workflow', minRole: 'operator' },
  },
  {
    // FlowWeaver only.
    href: '/subflows',
    label: 'Subflows',
    icon: Component,
    group: 'build',
    minRole: 'viewer',
    desc: 'Workflows other workflows invoke through a subflow node',
    keywords: 'subgraph reusable nested call node',
  },
  {
    href: '/snippets',
    label: 'Snippets',
    icon: Puzzle,
    group: 'build',
    minRole: 'viewer',
    desc: 'Reusable workflow steps',
    keywords: 'steps handlers ssh rest transform python mcp ping',
  },
  {
    href: '/integrations/git',
    label: 'Git',
    icon: GitBranch,
    group: 'build',
    minRole: 'viewer',
    desc: 'Configuration in version control',
    keywords: 'git repos repository commit branch push pull diff backup',
  },

  // Integrate — systems outside FlowWeaver, and the keys to them.
  {
    href: '/integrations',
    label: 'Integrations',
    icon: Plug,
    group: 'connect',
    minRole: 'viewer',
    section: 'integrations',
    desc: 'External systems and their action catalogue',
    keywords: 'netbox servicenow external rest base url auth health',
  },
  {
    href: '/admin/mcp-servers',
    label: 'MCP servers',
    icon: Blocks,
    group: 'connect',
    minRole: 'admin',
    section: 'integrations',
    desc: 'Model Context Protocol tool servers',
    keywords: 'model context protocol tools streamable http',
  },
  {
    href: '/admin/messaging-channels',
    label: 'Messaging channels',
    icon: MessageSquare,
    group: 'connect',
    minRole: 'admin',
    section: 'integrations',
    desc: 'Two-way Slack, Teams, WhatsApp and Telegram chat with the agent',
    keywords: 'slack teams whatsapp telegram bot chat inbound bidirectional webhook identity link',
  },
  {
    href: '/email',
    label: 'Email channels',
    icon: Mail,
    group: 'connect',
    minRole: 'admin',
    section: 'integrations',
    desc: 'Named SMTP relays for workflow mail',
    keywords: 'email smtp relay starttls ssl mail sender',
  },
  {
    href: '/vendor-commands',
    label: 'Vendor commands',
    icon: Terminal,
    group: 'connect',
    minRole: 'admin',
    desc: 'One intent, the right CLI per platform',
    keywords: 'cli intent platform multivendor ios nxos eos junos',
  },

  // Operate — the day to day.
  {
    href: '/runs',
    label: 'Runs',
    icon: Activity,
    group: 'operate',
    minRole: 'viewer',
    desc: 'Every execution across every workflow, and how each one ended',
    keywords: 'runs executions history failed rolled back duration',
  },
  {
    href: '/schedules',
    label: 'Schedules',
    icon: CalendarClock,
    group: 'operate',
    minRole: 'viewer',
    desc: 'What is going to run, and what should have',
    keywords: 'schedules triggers cron webhook next run calendar',
  },
  {
    href: '/devices',
    label: 'Devices',
    icon: Server,
    group: 'operate',
    minRole: 'viewer',
    desc: 'The inventory every run targets',
    keywords: 'inventory switch router host node ssh',
  },
  {
    href: '/inventory',
    label: 'Inventory sources',
    icon: Boxes,
    group: 'operate',
    minRole: 'viewer',
    desc: 'Sync devices from NetBox',
    keywords: 'netbox sources sync cmdb import',
  },
  {
    href: '/device-pools',
    label: 'Device pools',
    icon: Layers,
    group: 'operate',
    minRole: 'viewer',
    desc: 'Grouped run targets, static or by rule',
    keywords: 'groups targets rules fleet membership',
  },
  {
    // One entry for every kind of sensitive material: it replaced the separate
    // Credentials and Secrets pages, whose URLs now redirect here.
    href: '/vault',
    label: 'Vault',
    icon: Vault,
    group: 'operate',
    minRole: 'viewer',
    desc: 'Logins, SSH keys, tokens, API keys, OAuth2 clients and secret values',
    keywords:
      'credentials secrets ssh key password token api key oauth2 pat encrypted rotation login',
    action: { label: 'New Vault entry', keywords: 'create credential secret login key token password' },
  },
  {
    // FlowWeaver only.
    href: '/qa',
    label: 'QA lab',
    icon: FlaskConical,
    group: 'operate',
    minRole: 'viewer',
    desc: 'Workflows in the qa environment and their readiness for production',
    keywords: 'qa test lab promote promotion readiness environment',
  },
  {
    href: '/admin/artifacts',
    label: 'Artifacts',
    icon: FileText,
    group: 'operate',
    minRole: 'admin',
    desc: 'Files FlowWeaver produced — reports, exports and documents',
    keywords: 'artifacts reports exports documents download retention evidence',
  },

  // Govern — who may do what, and the record of what was done.
  {
    href: '/policies',
    label: 'Policies',
    icon: ShieldAlert,
    group: 'govern',
    minRole: 'admin',
    desc: 'Guardrails on runs and promotions',
    keywords: 'guardrails deny gate rules compliance change window',
  },
  {
    // FlowWeaver only: granular capability grants.
    href: '/permissions',
    label: 'Permissions',
    icon: ShieldCheck,
    group: 'govern',
    minRole: 'admin',
    desc: 'Capability grants per user, scoped to an environment, device or resource',
    keywords: 'access grants capabilities rbac scope restrict',
  },
  {
    // Packages and uv environments, one tab each; the old /admin/python-packages
    // and /admin/python-environments redirect here.
    href: '/admin/python',
    label: 'Python',
    icon: Braces,
    group: 'govern',
    minRole: 'admin',
    desc: 'Snippet import allowlist, pip packages and uv environments',
    keywords: 'python pip uv sandbox allowlist import venv virtualenv packages',
    tabs: [
      {
        value: 'packages',
        label: 'Packages',
        paletteLabel: 'Python packages',
        desc: 'The allowlist a python snippet may import',
        keywords: 'pip pypi import allowlist allow-list modules python_snippet',
      },
      {
        value: 'environments',
        label: 'Environments',
        paletteLabel: 'Python environments',
        desc: 'Pinned package sets built with uv, for SSH and snippets',
        keywords: 'uv venv virtualenv paramiko netmiko ansible requirements ssh-legacy',
      },
    ],
  },
  {
    href: '/admin/slo',
    label: 'SLOs',
    icon: Gauge,
    group: 'govern',
    minRole: 'admin',
    desc: 'Latency, error rate, throughput and how failures were contained',
    keywords: 'slo objectives targets latency p95 error rate throughput promotion breach',
  },
  {
    href: '/admin/audit',
    label: 'Audit',
    icon: FileClock,
    group: 'govern',
    minRole: 'admin',
    desc: 'Tamper-evident trail of every mutation, plus the sign-in log',
    keywords: 'trail hash chain events who changed history login signin lockout auth',
  },
  {
    href: '/admin/traces',
    label: 'Traces',
    icon: Radar,
    group: 'govern',
    minRole: 'admin',
    desc: 'What the platform is doing, live — including everything that changed nothing',
    keywords: 'trace live tail debug worker scheduler stuck slow duration request id forensics',
  },
  {
    href: '/admin/users',
    label: 'Users',
    icon: Users,
    group: 'govern',
    minRole: 'admin',
    desc: 'Accounts, roles and lockout',
    keywords: 'accounts roles password lock identity',
  },
  {
    href: '/admin/settings',
    label: 'Settings',
    icon: SlidersHorizontal,
    group: 'govern',
    minRole: 'admin',
    desc: 'Platform behaviour you can change without a redeploy',
    keywords: 'settings toggles flags configuration',
  },

  // Help — reference material, read far more often than written.
  {
    href: '/docs',
    label: 'Docs',
    icon: BookMarked,
    group: 'resources',
    minRole: 'viewer',
    desc: 'What every part of FlowWeaver is for',
    keywords: 'documentation help manual reference guide parameters',
  },

  // Personal — pinned to the footer; personalisation is not work.
  {
    href: '/settings/password',
    label: 'Account',
    icon: CircleUser,
    group: 'personal',
    minRole: 'viewer',
    desc: 'Your password',
    keywords: 'profile password me settings change',
  },
  {
    href: '/themes',
    label: 'Themes',
    icon: Palette,
    group: 'personal',
    minRole: 'viewer',
    desc: 'Recolour the console',
    keywords: 'appearance colors palette look branding dark mode',
  },
];

// ── sections ────────────────────────────────────────────────────────────

export const SECTIONS: NavSection[] = [
  {
    id: 'ai-studio',
    label: 'AI Studio',
    icon: Sparkles,
    blurb: 'What the agent knows, what it can call, and who gets which of it.',
  },
  {
    id: 'integrations',
    label: 'Integrations',
    icon: Plug,
    blurb: 'Every system FlowWeaver talks to, inbound catalogue or outbound message.',
  },
];

// ── the sidebar tree ────────────────────────────────────────────────────

export interface SidebarItemRef {
  /** A section renders as one entry that opens its first page. */
  kind: 'page' | 'section';
  id: string;
}

export interface SidebarGroup {
  id: NavGroupId;
  label?: string;
  items: SidebarItemRef[];
}

// Group order and labels are Nashira's — dashboard alone at the top, then
// Intelligence, Build, Integrate, Operate, Govern, Help.
export const SIDEBAR: SidebarGroup[] = [
  { id: 'main', items: [{ kind: 'page', id: '/' }] },
  {
    id: 'agent',
    label: 'Intelligence',
    items: [
      { kind: 'page', id: '/ai/chat' },
      { kind: 'section', id: 'ai-studio' },
    ],
  },
  {
    id: 'build',
    label: 'Build',
    items: [
      { kind: 'page', id: '/workflows' },
      { kind: 'page', id: '/subflows' },
      { kind: 'page', id: '/snippets' },
      { kind: 'page', id: '/integrations/git' },
    ],
  },
  {
    id: 'connect',
    label: 'Integrate',
    items: [
      { kind: 'section', id: 'integrations' },
      { kind: 'page', id: '/vendor-commands' },
    ],
  },
  {
    id: 'operate',
    label: 'Operate',
    items: [
      { kind: 'page', id: '/runs' },
      { kind: 'page', id: '/schedules' },
      { kind: 'page', id: '/devices' },
      { kind: 'page', id: '/inventory' },
      { kind: 'page', id: '/device-pools' },
      { kind: 'page', id: '/vault' },
      { kind: 'page', id: '/qa' },
      { kind: 'page', id: '/admin/artifacts' },
    ],
  },
  {
    id: 'govern',
    label: 'Govern',
    items: [
      { kind: 'page', id: '/policies' },
      { kind: 'page', id: '/permissions' },
      { kind: 'page', id: '/admin/python' },
      { kind: 'page', id: '/admin/slo' },
      { kind: 'page', id: '/admin/audit' },
      { kind: 'page', id: '/admin/traces' },
      { kind: 'page', id: '/admin/users' },
      { kind: 'page', id: '/admin/settings' },
    ],
  },
  {
    id: 'resources',
    label: 'Help',
    items: [{ kind: 'page', id: '/docs' }],
  },
];

// ── derivation ──────────────────────────────────────────────────────────

const BY_HREF = new Map(PAGES.map((p) => [p.href, p]));
const BY_SECTION = new Map(SECTIONS.map((s) => [s.id, s]));

export function pageByHref(href: string): NavPage | undefined {
  return BY_HREF.get(href);
}

export function section(id: NavSectionId): NavSection | undefined {
  return BY_SECTION.get(id);
}

/** The pages of a tabbed surface, in declaration order — that is the tab order. */
export function sectionPages(id: NavSectionId): NavPage[] {
  return PAGES.filter((p) => p.section === id);
}

function matchesPath(pathname: string, href: string): boolean {
  if (href === '/') return pathname === '/';
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * The page a path belongs to: the longest href that contains it. Longest, because
 * FlowWeaver nests destinations — `/integrations/git` is Git, not Integrations, and
 * `/ai/chat` is Chat, not the AI Studio overview at `/ai`.
 */
export function pageForPath(pathname: string): NavPage | undefined {
  let best: NavPage | undefined;
  for (const p of PAGES) {
    if (matchesPath(pathname, p.href) && (!best || p.href.length > best.href.length)) best = p;
  }
  return best;
}

/** Whether `href` is the destination the current path belongs to. */
export function isPathActive(pathname: string, href: string): boolean {
  return pageForPath(pathname)?.href === href;
}

/** Which tabbed surface a path belongs to, nested routes included. */
export function sectionForPath(pathname: string): NavSection | undefined {
  const page = pageForPath(pathname);
  return page?.section ? BY_SECTION.get(page.section) : undefined;
}

export function canViewPage(page: NavPage, userRole: string | undefined): boolean {
  return canSee(userRole, page.minRole);
}

export interface ResolvedSidebarItem {
  href: string;
  label: string;
  icon: NavIcon;
  /** Every href this item should light up for. */
  owns: string[];
}

export interface ResolvedSidebarGroup {
  id: NavGroupId;
  label?: string;
  items: ResolvedSidebarItem[];
}

/** The sidebar for one role: groups and items the user may actually reach. */
export function sidebarFor(role: string | undefined): ResolvedSidebarGroup[] {
  const out: ResolvedSidebarGroup[] = [];

  for (const group of SIDEBAR) {
    const items: ResolvedSidebarItem[] = [];

    for (const ref of group.items) {
      if (ref.kind === 'page') {
        const page = BY_HREF.get(ref.id);
        if (!page || !canViewPage(page, role)) continue;
        items.push({ href: page.href, label: page.label, icon: page.icon, owns: [page.href] });
        continue;
      }

      const sec = BY_SECTION.get(ref.id as NavSectionId);
      if (!sec) continue;
      const pages = sectionPages(sec.id).filter((p) => canViewPage(p, role));
      if (pages.length === 0) continue;
      // The entry opens the first page the user can reach, and stays lit for any
      // page in the surface — the tab bar handles movement within it.
      items.push({
        href: pages[0].href,
        label: sec.label,
        icon: sec.icon,
        owns: pages.map((p) => p.href),
      });
    }

    if (items.length > 0) out.push({ id: group.id, label: group.label, items });
  }

  return out;
}

export function footerPages(role: string | undefined): NavPage[] {
  return PAGES.filter((p) => p.group === 'personal' && canViewPage(p, role));
}

// ── palette ─────────────────────────────────────────────────────────────

export interface PaletteEntry {
  href: string;
  label: string;
  group: string;
  keywords: string;
  icon: NavIcon;
  /** Create actions land on the page with the new-item form already open. */
  isAction?: boolean;
}

export const GROUP_LABEL: Record<NavGroupId, string> = {
  main: 'Go to',
  operate: 'Operate',
  build: 'Build',
  agent: 'Intelligence',
  connect: 'Integrate',
  govern: 'Govern',
  resources: 'Help',
  personal: 'Personal',
};

/** How a page is named outside its section: "AI Studio · API specs". */
export function qualifiedLabel(page: NavPage): string {
  const sectionLabel = page.section ? BY_SECTION.get(page.section)?.label : undefined;
  // A section's namesake page ("Integrations" inside Integrations) needs no prefix.
  return sectionLabel && sectionLabel !== page.label ? `${sectionLabel} · ${page.label}` : page.label;
}

export function paletteEntries(role: string | undefined): PaletteEntry[] {
  const nav: PaletteEntry[] = [];
  const actions: PaletteEntry[] = [];

  for (const page of PAGES) {
    if (!canViewPage(page, role)) continue;

    nav.push({
      href: page.href,
      label: qualifiedLabel(page),
      group: GROUP_LABEL[page.group],
      icon: page.icon,
      keywords: `${page.desc} ${page.keywords ?? ''} ${page.href}`,
    });

    if (page.action && canSee(role, page.action.minRole ?? page.minRole)) {
      actions.push({
        href: `${page.href}?new=1`,
        label: page.action.label,
        group: 'Actions',
        icon: page.icon,
        keywords: `${page.action.keywords ?? ''} ${page.label} new create add`,
        isAction: true,
      });
    }

    // Each tab is findable under its own name, landing on that tab.
    for (const tab of page.tabs ?? []) {
      nav.push({
        href: `${page.href}?tab=${tab.value}`,
        label: tab.paletteLabel ?? `${page.label} · ${tab.label}`,
        group: GROUP_LABEL[page.group],
        icon: page.icon,
        keywords: `${tab.desc} ${tab.keywords ?? ''} ${page.label} ${tab.label}`,
      });
    }
  }

  // Actions first: someone who opens the palette to *do* something should not
  // scroll past thirty destinations to find it.
  return [...actions, ...nav];
}

// ── dashboard quick access ──────────────────────────────────────────────

export type NavDest = {
  href: string;
  label: string;
  icon: NavIcon;
  group: string;
  minRole: NavRole;
};

// The destinations the dashboard's quick-access picker offers. Icons are component
// refs (not JSON-serializable), so the dashboard persists only the `href` and
// resolves label + icon here at render time via destByHref().
export const NAV_DESTS: NavDest[] = PAGES.filter((p) => p.group !== 'personal').map((p) => ({
  href: p.href,
  label: qualifiedLabel(p),
  icon: p.icon,
  group: GROUP_LABEL[p.group],
  minRole: p.minRole,
}));

const DEST_BY_HREF = new Map(NAV_DESTS.map((d) => [d.href, d]));

export function destByHref(href: string): NavDest | undefined {
  return DEST_BY_HREF.get(href);
}
