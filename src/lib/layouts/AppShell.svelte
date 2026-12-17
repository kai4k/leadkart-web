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
	import { bannerIsHeading, TENANT_CONTEXT_TITLE_ID } from './tenant-context.ts';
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
	import { createScrollFocusStop } from '#lib/hooks/use-scroll-focus-stop.svelte.ts';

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
	const screenStop = createScrollFocusStop({ watchChildren: true });

	// The banners' block size on the screen (`--screen-banners-block`, a measurement in px): the screen's sticky start
	// sits under them (layouts.css), and a banner may wrap to two rows, which CSS cannot read across the tree.
	function measureBanners(banners: HTMLElement) {
		const screen = banners.parentElement;
		if (!screen) return;
		const write = () =>
			screen.style.setProperty('--screen-banners-block', `${banners.offsetHeight}px`);
		const observer = new ResizeObserver(write);
		observer.observe(banners);
		write();
		return () => {
			observer.disconnect();
			screen.style.removeProperty('--screen-banners-block');
		};
	}

	// The Look and feel dialog is opened on demand (most sessions never open it): its code and the tiles' CSS
	// load on the first ask; focus returns to what opened it when it closes.
	let LookCmp = $state<Component<{
		open: boolean;
		onOpenChange: (open: boolean) => void;
		returnFocusTo: HTMLElement | null;
	}> | null>(null);
	// The support sheet, the same way: from Contact support in the user menu and the More sheet.
	let SupportCmp = $state<Component<{
		open: boolean;
		onOpenChange: (open: boolean) => void;
		returnFocusTo: HTMLElement | null;
	}> | null>(null);
	$effect(() => {
		if (!shellContext.supportOpen || SupportCmp) return;
		void import('#lib/components/feedback/SupportSheet.svelte').then(
			(mod) => {
				SupportCmp = mod.default as unknown as typeof SupportCmp;
			},
			() => shellContext.setSupportOpen(false)
		);
	});
	$effect(() => {
		if (!shellContext.lookAndFeelOpen || LookCmp) return;
		void import('./LookAndFeel.svelte').then((mod) => {
			LookCmp = mod.default as unknown as typeof LookCmp;
		});
	});
</script>

<div data-shell="desk">
	<Topbar />

	<!-- a scroll region is keyboard-reachable while it scrolls (see `screenStop`); the ring is inside its clip -->
	<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
	<div
		{@attach screenStop.attach}
		data-shell="screen"
		tabindex={screenStop.needed ? 0 : undefined}
		class="focus-visible:ring-ring outline-none focus-visible:ring-2 focus-visible:ring-inset"
	>
		<!-- The context banners (acting in a tenant, impersonating): the first thing in the screen, not scrolled
		     away, never hidden; they read committed page data. layouts.css places them; their measured height is the
		     screen's sticky start (a banner may wrap to two rows). -->
		<div data-shell="banners" {@attach measureBanners}>
			<TenantContextBanner />
			{@render banner?.()}
		</div>
		<main
			id="main-content"
			class="flex-1 outline-none"
			tabindex="-1"
			aria-labelledby={bannerIsHeading(page.data) ? TENANT_CONTEXT_TITLE_ID : undefined}
		>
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
{#if SupportCmp}
	<SupportCmp
		open={shellContext.supportOpen}
		onOpenChange={(o) => shellContext.setSupportOpen(o)}
		returnFocusTo={shellContext.supportReturn}
	/>
{/if}
