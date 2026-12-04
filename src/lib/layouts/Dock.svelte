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
	import { untrack } from 'svelte';
	import { _ } from 'svelte-i18n';
	import { goto } from '$app/navigation';
	import type { ResolvedPathname } from '$app/types';
	import { AppPebble, Badge } from '#lib/components/ui/index.ts';
	import { ChevronLeft, ChevronRight, ChevronUp, Icon } from '#lib/icons/index.ts';
	import { appHref, type App, type AppKey } from '#lib/config/nav.ts';
	import type { Capabilities } from '#lib/features/auth/capabilities.ts';
	import { APP_ICONS } from '#lib/config/nav-icons.ts';
	import { cn } from '#lib/utils/cn.ts';
	import { dockChord, inOverlay, isTypingTarget, nextIndex, ROVING_KEYS } from './dock-keys.ts';
	import { FORCED_CURRENT_CUE } from './current-cue.ts';
	import { createDockScroll } from './dock-scroll.svelte.ts';
	import ShortcutSheet from './ShortcutSheet.svelte';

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
	const scroll = createDockScroll();
	let sheetOpen = $state(false);
	let pinned = $state(false);
	let lastFocused = $state<number | null>(null);
	let chordAt = 0;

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

	// the current app is in view when the dock opens or the app changes (never while the person scrolls the list)
	$effect(() => {
		void current;
		const el = nav?.querySelector<HTMLElement>('a[aria-current="page"]');
		if (el && untrack(() => scroll.back || scroll.forward)) scroll.reveal(el, 'at once');
	});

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
		// the dock brings the app into view itself, clear of the arrows (`onfocus`): the browser's own focus scroll
		// would stop short under an arrow, and in WebKit cancels a smooth scroll already under way
		if (to !== at) links[to]?.focus({ preventScroll: true });
	}

	/** `g` then a letter opens an app; `?` opens the sheet. Both stay out of the way of typing. */
	function onWindowKeydown(e: KeyboardEvent) {
		if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || isTypingTarget(e.target))
			return;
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
			if (app) {
				e.preventDefault();
				// not-a-guard: the chord opens an app already in the dock; the landing page is picked, not refused
				void goto(href(app));
			}
			return;
		}
		if (e.key === 'g' && !e.shiftKey) chordAt = Date.now();
	}
</script>

<svelte:window onkeydown={onWindowKeydown} />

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
		{@render scroller('back', ChevronLeft, -1)}
		<div id={listId} data-dock-list data-scroll-inside tabindex="-1" {@attach scroll.attach}>
			{#each apps as app, i (app.key)}
				{@const count = countOf(app)}
				{#if i === settingsAt && i > 0}
					<span aria-hidden="true" class="mx-2 my-1 flex-[0_0_1px] self-stretch bg-border"></span>
				{/if}
				<a
					href={href(app)}
					data-app={app.key}
					aria-label={nameOf(app)}
					aria-current={app.key === current ? 'page' : undefined}
					tabindex={i === stop ? 0 : -1}
					onfocus={(e) => {
						lastFocused = i;
						// after the browser's own focus scroll (a Tab in), which would cancel a smooth one started now
						const app = e.currentTarget;
						requestAnimationFrame(() => scroll.reveal(app));
					}}
					class={cn(
						'group relative flex w-(--dock-item-w) min-w-(--dock-item-min-w) min-h-(--dock-item-h) flex-none flex-col items-center justify-center gap-(--dock-item-gap) rounded-(--dock-item-radius) border border-transparent p-(--dock-item-pd) outline-none',
						'focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
						'aria-[current=page]:material-trough',
						FORCED_CURRENT_CUE
					)}
				>
					<AppPebble
						app={app.key}
						icon={APP_ICONS[app.key]}
						class="size-(--shell-dock-pebble) transition-transform duration-200 group-hover:-translate-y-0.5 group-active:scale-95"
					/>
					<span
						class="whitespace-nowrap text-xs leading-(--dock-label-line) font-semibold text-muted-foreground group-aria-[current=page]:text-foreground"
						>{app.label}</span
					>
					{#if count}
						<Badge
							variant={count.urgent ? 'count-urgent' : 'count'}
							size="sm"
							aria-hidden="true"
							class="pointer-events-none absolute top-0 end-[calc(50%-var(--shell-dock-pebble)/2-0.375rem)]"
						>
							{count.n > 99 ? '99+' : count.n}
						</Badge>
					{/if}
				</a>
			{/each}
		</div>
		{@render scroller('forward', ChevronRight, 1)}
	</nav>
</div>

{#snippet scroller(side: 'back' | 'forward', glyph: typeof ChevronLeft, direction: -1 | 1)}
	<button
		type="button"
		data-dock-scroll={side}
		class="material-clay-sm text-muted-foreground transition-transform outline-none hover:text-foreground active:scale-95 focus-visible:ring-2 focus-visible:ring-ring"
		tabindex="-1"
		aria-controls={listId}
		aria-label={$_(side === 'back' ? 'shell.dock.scrollBack' : 'shell.dock.scrollForward')}
		hidden={!scroll[side]}
		onclick={() => scroll.page(direction)}
	>
		<Icon icon={glyph} size="sm" class="rtl:-scale-x-100" />
	</button>
{/snippet}

<ShortcutSheet bind:open={sheetOpen} {apps} />
