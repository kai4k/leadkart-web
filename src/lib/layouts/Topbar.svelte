<script lang="ts">
	/**
	 * Topbar: the floating glass capsule (spec 6.2). Left to right: the brand pebble, the breadcrumb pill
	 * (`Home > app > the page's crumbs`, from the app catalogue), the search trough (opens the palette,
	 * Ctrl/Cmd+K), New (filled, tonal once the page has its own filled action; its menu is the creates the
	 * viewer may use, and it is absent when there are none), the bell slot and the user pill (account, quick
	 * look settings, Look and feel, sign out). The bar is a size container (`@container/bar`): below 1000 px
	 * of its own width the breadcrumb gives up its words (kept for assistive tech), below 700 px the search
	 * gives up its placeholder. On a phone (`phone:`, src/app.css) the bar is exactly the page's title, search
	 * and the bell; New and the account belong to the tab bar (New, and the More sheet).
	 * Placement is `styles/theme/layouts.css` (`[data-shell='topbar']`); this file is the look:
	 * the bar material (`material-bar`: glass over the scrolling page, opaque under Solid / the OS
	 * settings), in semantic tokens only.
	 */
	import { _ } from 'svelte-i18n';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { ChevronRight, Command, Search, Icon } from '#lib/icons/index.ts';
	import { AppPebble } from '#lib/components/ui/index.ts';
	import NewMenu from './NewMenu.svelte';
	import { APPS, appForPath, appHref, visibleCreates } from '#lib/config/nav.ts';
	import { APP_ICONS, HOME_CRUMB_ICON } from '#lib/config/nav-icons.ts';
	import NotificationBell from './NotificationBell.svelte';
	import UserMenu from './UserMenu.svelte';
	import { getShellContext } from './shell-context.svelte.ts';
	import { loadCommandPalette } from '#lib/features/search/index.ts';
	import LazyComponent from '#lib/components/layout/LazyComponent.svelte';
	import { session } from '#lib/features/auth/index.ts';
	import { inOverlay, isPlainShortcut, singleKeysOn } from '#lib/utils/typing-target.ts';
	import { goto } from '$app/navigation';
	import { useShortcuts } from '#lib/hooks/use-shortcuts.svelte.ts';
	import type { ResolvedPathname } from '$app/types';

	const shell = getShellContext();

	// The palette is for every signed-in user (pages from the nav config); operators
	// additionally get tenant / people search inside it.
	const canSearch = $derived(session.isAuthenticated);

	let paletteOpen = $state(false);

	function onKeydown(e: KeyboardEvent) {
		// n: this app's first New entry (config/shortcuts.ts), never while typing or under an overlay
		if (
			e.key === 'n' &&
			!e.shiftKey &&
			singleKeysOn() &&
			isPlainShortcut(e) &&
			!inOverlay(document.activeElement)
		) {
			const entry = creates.find((c) => c.app === app?.key);
			if (!entry) return;
			e.preventDefault();
			// not-a-guard: the entry is one visibleCreates offered this viewer
			void goto(entry.href as ResolvedPathname);
			return;
		}
		if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
			if (!canSearch) return;
			e.preventDefault();
			paletteOpen = !paletteOpen;
		}
	}

	// where you are: the app that owns this page; Home itself shows no further steps
	const app = $derived(appForPath(page.url.pathname));
	const inApp = $derived(app !== null && app.key !== 'home');
	const lastIsApp = $derived(shell.crumbs.length === 0);
	const homeLabel = APPS.find((a) => a.key === 'home')?.label ?? '';

	// New: the create entries of the apps the viewer may open, each one only if its own rule allows it
	const creates = $derived(visibleCreates(session.capabilities, session.inTenantContext));
	// Mod K, and n while this app has a create for the viewer
	useShortcuts(() => (creates.some((c) => c.app === app?.key) ? ['search', 'new'] : ['search']));

	// the crumb text is the first thing to go when the bar narrows; `sr-only` keeps it for assistive tech
	// the phone bar names the page: the last crumb, else the app, else Home
	const phoneTitle = $derived(shell.crumbs.at(-1)?.label ?? (inApp && app ? app.label : homeLabel));

	const crumbText = '@max-bar-lg/bar:sr-only @max-bar-lg/bar:focus-within:not-sr-only';
	const crumbItem =
		'inline-flex h-9 items-center gap-1.5 rounded-full px-2 text-sm font-semibold focus-visible:ring-ring outline-none focus-visible:ring-2';
</script>

<svelte:window onkeydown={onKeydown} />

<header
	data-shell="topbar"
	class="material-bar text-foreground @min-bar-sm/bar:gap-2 @container/bar flex items-center gap-1 px-2"
>
	<a
		href={resolve('home')}
		aria-label={$_('shell.brandHome')}
		class="focus-visible:ring-ring phone:hidden flex shrink-0 items-center rounded-full outline-none focus-visible:ring-2"
	>
		<AppPebble size="sm" />
	</a>

	<!-- the phone's bar: the page's title where the pebble and the crumb were -->
	<p
		data-phone-title
		class="phone:block hidden min-w-0 flex-1 truncate ps-1 text-base font-semibold"
	>
		{phoneTitle}
	</p>

	<nav
		aria-label={$_('shell.crumbLabel')}
		class="material-clay-sm phone:hidden flex h-11 flex-none items-center gap-0.5 rounded-full ps-1 pe-2"
	>
		{#if inApp && app}
			<a href={resolve('home')} class="{crumbItem} text-primary-text hover:bg-primary-soft">
				<Icon icon={HOME_CRUMB_ICON} size="sm" />
				<span data-crumb-text class={crumbText}>{homeLabel}</span>
			</a>
			<Icon icon={ChevronRight} size="sm" class="text-muted-foreground rtl:rotate-180" />
			{#if lastIsApp}
				<span class="{crumbItem} gap-1.5" aria-current="page">
					<Icon icon={APP_ICONS[app.key]} size="sm" />
					<span data-crumb-text class={crumbText}>{app.label}</span>
				</span>
			{:else}
				<!-- page crumbs follow: the app is a step back, not the current page -->
				<a
					href={appHref(app, session.capabilities, session.inTenantContext)}
					class="{crumbItem} text-primary-text hover:bg-primary-soft gap-1.5"
				>
					<Icon icon={APP_ICONS[app.key]} size="sm" />
					<span data-crumb-text class={crumbText}>{app.label}</span>
				</a>
			{/if}
			{#each shell.crumbs as crumb, i (i)}
				<span data-crumb-text class="{crumbText} inline-flex items-center gap-0.5">
					<Icon icon={ChevronRight} size="sm" class="text-muted-foreground rtl:rotate-180" />
					{#if crumb.href && i < shell.crumbs.length - 1}
						<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- the page resolved it when it set the crumb -->
						<a href={crumb.href} class="{crumbItem} text-primary-text hover:bg-primary-soft">
							{crumb.label}
						</a>
					{:else}
						<span
							class={crumbItem}
							aria-current={i === shell.crumbs.length - 1 ? 'page' : undefined}
						>
							{crumb.label}
						</span>
					{/if}
				</span>
			{/each}
		{:else}
			<span class={crumbItem} aria-current="page">
				<Icon icon={HOME_CRUMB_ICON} size="sm" />
				<span data-crumb-text class={crumbText}>{homeLabel}</span>
			</span>
		{/if}
	</nav>

	{#if canSearch}
		<button
			type="button"
			class="material-trough text-muted-foreground focus-visible:ring-ring phone:mx-0 phone:w-11 phone:flex-none phone:justify-center phone:p-0 mx-auto flex h-11 min-w-11 flex-[0_1_21rem] items-center gap-2 rounded-full ps-3 pe-2 text-sm outline-none focus-visible:ring-2"
			aria-label={$_('shell.searchLabel')}
			title={$_('shell.searchTitle')}
			onclick={() => (paletteOpen = true)}
		>
			<Icon icon={Search} size="sm" class="shrink-0" />
			<span class="@max-bar-md/bar:hidden min-w-0 flex-1 truncate text-start">
				{$_('shell.searchPlaceholder')}
			</span>
			<kbd
				class="border-border text-muted-foreground @max-bar-md/bar:hidden inline-flex items-center gap-0.5 rounded-sm border px-1.5 font-mono text-xs"
			>
				<Icon icon={Command} size="xs" />K
			</kbd>
		</button>
	{:else}
		<span class="mx-auto"></span>
	{/if}

	<NewMenu {creates} form="bar" />

	<NotificationBell yieldTo={paletteOpen} />

	<!-- the account, the look settings and sign-out live in the user menu; a phone has them in More -->
	<div class="phone:hidden contents">
		<UserMenu />
	</div>
</header>

<!-- the palette's chunk is fetched on idle, so Cmd/Ctrl+K opens it at once; it never loads with the page -->
<LazyComponent
	load={loadCommandPalette}
	when={paletteOpen}
	preload
	props={{ open: paletteOpen, onOpenChange: (o: boolean) => (paletteOpen = o) }}
	onerror={() => (paletteOpen = false)}
/>
