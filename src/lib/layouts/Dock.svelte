<script lang="ts">
	/**
	 * The dock: every app the viewer may open, a pebble and its name. Like an OS dock or a tab bar it has
	 * ONE shape on every screen: opening an app moves the highlight and nothing else. This component never
	 * reads which app is current to decide size, place or visibility; it only marks it.
	 *
	 * One component for both positions. `<html data-dock="bottom|side">`, `data-dock-autohide` and the
	 * container height (under 560 px the bottom dock tucks) change the `--dock-*` tokens in
	 * `styles/theme/layouts.css`, which also places the dock (`[data-shell='dock']`); this file is the
	 * look (glass bar, pebbles, a trough under the current app) and the keyboard:
	 *
	 *   Tab        one stop (the current app), then the arrow keys, Home and End move along the dock
	 *   g, then    h Home, l Leads, o Orders, s Stock, t Team, `,` Settings, c Companies, p People
	 *              (only apps in the dock; never while typing)
	 *   ?          the shortcut sheet
	 *
	 * Counts are neutral (`count`), red only for `urgent` (overdue or at risk); the number is in the
	 * accessible name ("Orders, 7"). A count of 0 or none shows no badge.
	 */
	import { _ } from 'svelte-i18n';
	import { goto } from '$app/navigation';
	import type { ResolvedPathname } from '$app/types';
	import { AppPebble, Badge } from '#lib/components/ui/index.ts';
	import { ChevronUp, Icon } from '#lib/icons/index.ts';
	import { appHref, type App, type AppKey } from '#lib/config/nav.ts';
	import type { Capabilities } from '#lib/features/auth/capabilities.ts';
	import { APP_ICONS } from '#lib/config/nav-icons.ts';
	import { cn } from '#lib/utils/cn.ts';
	import {
		dockChord,
		inOverlay,
		isTypingTarget,
		nextIndex,
		ROVING_KEYS,
		singleKeysOn
	} from './dock-keys.ts';
	import { useShortcuts } from '#lib/hooks/use-shortcuts.svelte.ts';
	import { FORCED_CURRENT_CUE } from './current-cue.ts';
	import { createOverflowScroll } from './overflow-scroll.svelte.ts';
	import ScrollCue from './ScrollCue.svelte';
	import LazyComponent from '#lib/components/layout/LazyComponent.svelte';

	type Counts = Partial<Record<AppKey, { n: number; urgent: boolean }>>;

	let {
		apps,
		current,
		counts = {},
		caps,
		inTenantContext,
		href: hrefOverride
	}: {
		apps: readonly App[];
		current: AppKey | null;
		counts?: Counts;
		/** the viewer: an app opens on the first page they can open (`appHref`). Required: a host cannot forget it. */
		caps: Capabilities | null | undefined;
		inTenantContext: boolean;
		/** where opening an app lands, when the host knows better than the catalogue */
		href?: (app: App) => ResolvedPathname;
	} = $props();
	const href = (app: App): ResolvedPathname =>
		hrefOverride ? hrefOverride(app) : appHref(app, caps, inTenantContext);

	/** how long after `g` the next key still counts as the chord's second key */
	const CHORD_MS = 1500;

	let nav = $state<HTMLElement | null>(null);
	const listId = $props.id();
	// the current app is in view when the dock opens, when it changes and when the bar narrows past its apps
	const scroll = createOverflowScroll({ current: () => current, sidewaysWheel: true });
	let sheetOpen = $state(false);
	// the shortcut sheet is fetched on idle or its first open: it stays out of every page's first load
	const loadShortcutSheet = () => import('./ShortcutSheet.svelte');
	let pinned = $state(false);
	let lastFocused = $state<number | null>(null);
	let chordAt = 0;
	useShortcuts(() => ['dock-move', 'dock-ends', 'help']);

	const currentIndex = $derived(
		Math.max(
			0,
			apps.findIndex((a) => a.key === current)
		)
	);
	// the one tab stop: where focus last was inside the dock, else the current app
	const stop = $derived(Math.min(lastFocused ?? currentIndex, Math.max(0, apps.length - 1)));
	const settingsAt = $derived(apps.findIndex((a) => a.key === 'settings'));

	function countOf(app: App) {
		const c = counts[app.key];
		return c && c.n > 0 ? c : null;
	}
	function nameOf(app: App): string {
		const c = countOf(app);
		if (!c) return app.label;
		return $_(c.urgent ? 'shell.dock.withUrgentCount' : 'shell.dock.withCount', {
			values: { app: app.label, count: c.n }
		});
	}

	function onNavKeydown(e: KeyboardEvent) {
		if (!ROVING_KEYS.includes(e.key) || e.ctrlKey || e.metaKey || e.altKey) return;
		const links = [...(nav?.querySelectorAll<HTMLElement>('a[data-app]') ?? [])];
		const at = links.indexOf(e.target as HTMLElement);
		if (at < 0) return;
		// the dock runs along whichever axis the tokens give it
		const vertical = nav ? getComputedStyle(nav).flexDirection === 'column' : false;
		const to = nextIndex(
			at,
			e.key as Parameters<typeof nextIndex>[1],
			links.length,
			vertical ? 'vertical' : 'horizontal'
		);
		e.preventDefault();
		// the list brings the app into view itself, clear of the arrows (`createOverflowScroll`): the browser's own focus
		// scroll would stop short under an arrow, and in WebKit cancels a smooth scroll already under way
		if (to !== at) links[to]?.focus({ preventScroll: true });
	}

	/**
	 * `g` then a letter opens an app; `?` opens the sheet. Both stay out of the way of typing. Heard in the capture
	 * phase, before any element's keys: the key after a pending `g` is the chord's (taken, chord or not), never a
	 * record's or a list's (`g c` in a lead is Companies, not Call).
	 */
	function onWindowKeydown(e: KeyboardEvent) {
		if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || isTypingTarget(e.target))
			return;
		// the person turned single-key shortcuts off (Look and feel; WCAG 2.1.4)
		if (!singleKeysOn()) return;
		// never behind an open modal, menu or list: the keys belong to it
		if (inOverlay(e.target) || inOverlay(document.activeElement)) return;
		if (e.key === '?') {
			e.preventDefault();
			sheetOpen = true;
			return;
		}
		const waiting = chordAt > 0 && Date.now() - chordAt < CHORD_MS;
		chordAt = 0;
		if (waiting) {
			const key = dockChord(e.key);
			const app = key ? apps.find((a) => a.key === key) : undefined;
			// the second key is the chord's: nothing nearer acts on it
			if (e.key.length === 1) e.preventDefault();
			// not-a-guard: the chord opens an app already in the dock; the landing page is picked, not refused
			if (app) void goto(href(app)); // lint-allow navigation-without-resolve -- href() returns ResolvedPathname
			return;
		}
		if (e.key === 'g' && !e.shiftKey) chordAt = Date.now();
	}
</script>

<svelte:window onkeydowncapture={onWindowKeydown} />

<div data-shell="dock">
	<!-- shown only while the dock can slide away (auto-hide, or a very short screen): keeps it in view -->
	<button
		type="button"
		data-dock-handle
		class="material-clay-sm"
		aria-pressed={pinned}
		aria-label={$_('shell.dock.keepInView')}
		onclick={() => (pinned = !pinned)}
	>
		<Icon icon={ChevronUp} size="sm" />
	</button>
	<!-- svelte-ignore a11y_no_noninteractive_element_interactions (the arrow keys of the links inside it bubble here) -->
	<nav
		bind:this={nav}
		data-dock-items
		tabindex="-1"
		aria-label={$_('shell.dock.apps')}
		class="material-bar flex"
		data-scroll-back={scroll.back || undefined}
		data-scroll-forward={scroll.forward || undefined}
		onkeydown={onNavKeydown}
	>
		<!-- The glass never scrolls: when the apps outrun the bar (or a short rail) this list scrolls inside it, so no
		     filtered layer sits in a scroll container (the material budget). Past an edge, a fade and an arrow say so:
		     the arrows are for a pointer (the keyboard's arrow keys bring each app into view), so no tab stop. -->
		<ScrollCue {scroll} side="back" controls={listId} label={$_('shell.dock.scrollBack')} />
		<div id={listId} data-dock-list data-scroll-inside tabindex="-1" {@attach scroll.attach}>
			<div data-scroll-track>
				{#each apps as app, i (app.key)}
					{@const count = countOf(app)}
					{#if i === settingsAt && i > 0}
						<span
							aria-hidden="true"
							class="bg-border mx-2 my-1 flex-[0_0_var(--border-thin)] self-stretch"
						></span>
					{/if}
					<!-- lint-allow navigation-without-resolve -- href() returns ResolvedPathname -->
					<a
						href={href(app)}
						data-app={app.key}
						aria-label={nameOf(app)}
						aria-current={app.key === current ? 'page' : undefined}
						tabindex={i === stop ? 0 : -1}
						onfocus={() => (lastFocused = i)}
						class={cn(
							'group relative flex min-h-(--dock-item-h) w-(--dock-item-w) min-w-(--dock-item-min-w) flex-none flex-col items-center justify-center gap-(--dock-item-gap) rounded-(--dock-item-radius) border border-transparent p-(--dock-item-pd) outline-none',
							'focus-visible:ring-ring focus-visible:ring-2 focus-visible:ring-inset',
							'aria-[current=page]:material-trough',
							FORCED_CURRENT_CUE
						)}
					>
						<AppPebble
							app={app.key}
							icon={APP_ICONS[app.key]}
							class="size-(--shell-dock-pebble) transition-transform duration-200 group-hover:-translate-y-0.5 group-active:scale-95"
						/>
						<!-- whole in the bottom dock (it scrolls); the rail's room is fixed, so there a name too long is cut -->
						<span
							data-dock-label
							class="text-muted-foreground group-aria-[current=page]:text-foreground text-xs leading-(--dock-label-line) font-semibold whitespace-nowrap"
						>
							{app.label}
						</span>
						{#if count}
							<Badge
								variant={count.urgent ? 'count-urgent' : 'count'}
								size="sm"
								aria-hidden="true"
								class="pointer-events-none absolute end-[calc(50%-var(--shell-dock-pebble)/2-0.375rem)] top-0"
							>
								{count.n > 99 ? '99+' : count.n}
							</Badge>
						{/if}
					</a>
				{/each}
			</div>
		</div>
		<ScrollCue {scroll} side="forward" controls={listId} label={$_('shell.dock.scrollForward')} />
	</nav>
</div>

<LazyComponent
	load={loadShortcutSheet}
	when={sheetOpen}
	preload
	props={{ open: sheetOpen, onOpenChange: (o: boolean) => (sheetOpen = o), apps }}
	onerror={() => (sheetOpen = false)}
/>
