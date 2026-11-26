<script lang="ts">
	/**
	 * AppShell: the Pebble World desk (spec 6.1). One structure for everyone; the only look settings that
	 * reach it are `<html data-dock>` and `data-dock-autohide` (written at SSR; `styles/theme/layouts.css`
	 * turns them into geometry, so a change never re-renders a component).
	 *
	 *   [data-shell=desk]      the fixed full-viewport layer: the palette wallpaper, and the `desk` size
	 *                          container every size of the shell is a clamp() of
	 *     Topbar               the glass capsule
	 *     [data-shell=screen]  the one scroller, clipped at the bar's bottom edge and the dock's top edge
	 *       banners            tenant context + impersonation, stuck to the top of the clip
	 *       main#main-content > PageContainer > page
	 *       Footer             at the end of the column, not fixed
	 *     Dock                 glass, bottom or side; the phone has TabBar instead (one occupant, CSS decides)
	 *     TabBar
	 *   Look and feel          a milk dialog, loaded when first asked for (user menu / More sheet)
	 */
	import type { Component, Snippet } from 'svelte';
	import { page } from '$app/state';
	import Topbar from './Topbar.svelte';
	import TenantContextBanner from './TenantContextBanner.svelte';
	import Dock from './Dock.svelte';
	import TabBar from './TabBar.svelte';
	import PageContainer from './PageContainer.svelte';
	import { PreferencesSync, hasServerCopy } from '#lib/features/preferences/index.ts';
	import Footer from './Footer.svelte';
	import {
		createShellContext,
		resetShellOnNavigate,
		setShellContext
	} from './shell-context.svelte.ts';
	import { createShellBottomSlot, setShellBottomSlot } from './shell-bottom-slot.svelte.ts';
	import { appForPath, visibleApps } from '#lib/config/nav.ts';
	import { session } from '#lib/features/auth/index.ts';

	let { children, banner }: { children: Snippet; banner?: Snippet } = $props();

	// what a page tells the top bar (its own filled action, its crumbs)
	const shellContext = createShellContext();
	setShellContext(shellContext);
	resetShellOnNavigate(shellContext);
	// the phone's one bottom place: the tab bar, or the bulk-action bar while rows are selected
	setShellBottomSlot(createShellBottomSlot());

	// the apps this viewer may open, in the catalogue's order; the dock never reads which one is current to
	// decide anything but the highlight
	const apps = $derived(visibleApps(session.capabilities, session.inTenantContext));
	const current = $derived(appForPath(page.url.pathname)?.key ?? null);
	const serverCopy = $derived(hasServerCopy(session.capabilities));

	// The screen is the one scroller. A scrolling region must be reachable by keyboard (WCAG 2.1.1), and a
	// page whose content already has controls reaches it through them; one with none (a dashboard of
	// numbers) does not. So the screen takes a tab stop only while it actually scrolls, and a person
	// who has no controls to Tab to can still focus it and use the arrow keys. It watches itself and
	// its children (the page, the banners, the footer): the content grows without the screen resizing.
	let screen = $state<HTMLElement | null>(null);
	let scrolls = $state(false);
	$effect(() => {
		const el = screen;
		if (!el || typeof ResizeObserver === 'undefined') return;
		const measure = () => {
			scrolls = el.scrollHeight > el.clientHeight || el.scrollWidth > el.clientWidth;
		};
		const resize = new ResizeObserver(measure);
		const watch = () => {
			resize.disconnect();
			resize.observe(el);
			for (const child of el.children) resize.observe(child);
			measure();
		};
		const children = new MutationObserver(watch);
		children.observe(el, { childList: true });
		watch();
		return () => {
			resize.disconnect();
			children.disconnect();
		};
	});

	// The Look and feel dialog is opened on demand (most sessions never open it): its code and the tiles' CSS
	// load on the first ask; focus returns to what opened it when it closes.
	let LookCmp = $state<Component<{
		open: boolean;
		onOpenChange: (open: boolean) => void;
		returnFocusTo: HTMLElement | null;
	}> | null>(null);
	$effect(() => {
		if (!shellContext.lookAndFeelOpen || LookCmp) return;
		void import('./LookAndFeel.svelte').then((mod) => {
			LookCmp = mod.default as unknown as typeof LookCmp;
		});
	});
</script>

<div data-shell="desk">
	<Topbar />

	<!-- a scroll region is keyboard-reachable while it scrolls (see `scrolls`); the ring is inside its clip -->
	<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
	<div
		bind:this={screen}
		data-shell="screen"
		tabindex={scrolls ? 0 : undefined}
		class="focus-visible:ring-ring outline-none focus-visible:ring-2 focus-visible:ring-inset"
	>
		<!-- The context banners (acting in a tenant, impersonating): the first thing in the screen, not scrolled
		     away, never hidden; they read committed page data. layouts.css places them. -->
		<div data-shell="banners">
			<TenantContextBanner />
			{@render banner?.()}
		</div>
		<main id="main-content" class="flex-1 outline-none" tabindex="-1">
			<PageContainer>
				{@render children()}
			</PageContainer>
		</main>
		<Footer />
	</div>

	{#if apps.length > 0}
		<Dock {apps} {current} caps={session.capabilities} inTenantContext={session.inTenantContext} />
	{/if}
	<TabBar {apps} {current} caps={session.capabilities} inTenantContext={session.inTenantContext} />
	<PreferencesSync {serverCopy} />
</div>

{#if LookCmp}
	<LookCmp
		open={shellContext.lookAndFeelOpen}
		onOpenChange={(o) => shellContext.setLookAndFeelOpen(o)}
		returnFocusTo={shellContext.lookAndFeelReturn}
	/>
{/if}
