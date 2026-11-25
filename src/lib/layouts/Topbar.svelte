<script lang="ts">
	/**
	 * Topbar: the floating glass capsule (spec 6.2). Left to right: the sidebar toggle (until the sidebar
	 * goes, Task 17), the brand pebble, the breadcrumb pill (`Home > app > the page's crumbs`, from the app
	 * catalogue), the search trough (opens the palette, Ctrl/Cmd+K), New (filled, tonal once the page has
	 * its own filled action; its menu is the creates the viewer may use, and it is absent when there are
	 * none), the bell slot, the mode and theme-settings buttons (until the settings panel, Task 17) and the
	 * user pill. The bar is a size container (`@container/bar`): below 1000 px of its own width the
	 * breadcrumb gives up its words (kept for assistive tech), below 700 px the search gives up its
	 * placeholder. On a phone (`phone:`, src/app.css) the bar is the page's title, search and the bell; New is the
	 * tab bar's (the sidebar toggle and the theme-settings button stay until Tasks 17 and 18 retire them).
	 * Placement is `styles/theme/layouts.css` (`[data-shell='topbar']`); this file is the look:
	 * the bar material (`material-bar`: glass over the scrolling page, opaque under Solid / the OS
	 * settings), in semantic tokens only.
	 */
	import { _ } from 'svelte-i18n';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import {
		ChevronRight,
		Command,
		Moon,
		Plus,
		Search,
		Settings,
		Sun,
		Icon
	} from '#lib/icons/index.ts';
	import { AppPebble, Button, Dropdown, Sidebar } from '#lib/components/ui/index.ts';
	import { getPreferences } from '#lib/features/preferences/index.ts';
	import { APPS, appForPath, appHref, visibleCreates } from '#lib/config/nav.ts';
	import { APP_ICONS, HOME_CRUMB_ICON } from '#lib/config/nav-icons.ts';
	import BellButton from './BellButton.svelte';
	import UserMenu from './UserMenu.svelte';
	import { quickModeTarget } from './mode-toggle.ts';
	import { getShellContext } from './shell-context.svelte.ts';
	import { CommandPalette } from '#lib/features/search/index.ts';
	import { session } from '#lib/features/auth/index.ts';

	let { onOpenCustomizer }: { onOpenCustomizer?: () => void } = $props();

	const prefs = getPreferences();
	const shell = getShellContext();

	// The palette is for every signed-in user (pages from the nav config); operators
	// additionally get tenant / people search inside it.
	const canSearch = $derived(session.isAuthenticated);

	let paletteOpen = $state(false);

	function onKeydown(e: KeyboardEvent) {
		if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
			if (!canSearch) return;
			e.preventDefault();
			paletteOpen = !paletteOpen;
		}
	}

	// light <-> dark; in `auto` the choice is not overwritten: open the customizer.
	function toggleMode() {
		const next = quickModeTarget(prefs.mode);
		if (next) prefs.set({ mode: next });
		else onOpenCustomizer?.();
	}

	// where you are: the app that owns this page; Home itself shows no further steps
	const app = $derived(appForPath(page.url.pathname));
	const inApp = $derived(app !== null && app.key !== 'home');
	const lastIsApp = $derived(shell.crumbs.length === 0);
	const homeLabel = APPS.find((a) => a.key === 'home')?.label ?? '';

	// New: the create entries of the apps the viewer may open, each one only if its own rule allows it
	const creates = $derived(visibleCreates(session.capabilities, session.inTenantContext));

	// the crumb text is the first thing to go when the bar narrows; `sr-only` keeps it for assistive tech
	// the phone bar names the page: the last crumb, else the app, else Home
	const phoneTitle = $derived(shell.crumbs.at(-1)?.label ?? (inApp && app ? app.label : homeLabel));

	const crumbText = '@max-[999px]/bar:sr-only @max-[999px]/bar:focus-within:not-sr-only';
	const crumbItem =
		'inline-flex h-9 items-center gap-1.5 rounded-full px-2 text-sm font-semibold focus-visible:ring-ring outline-none focus-visible:ring-2';
	const iconButton = 'size-11 rounded-full';
</script>

<svelte:window onkeydown={onKeydown} />

<header
	data-shell="topbar"
	class="@container/bar material-bar text-foreground flex items-center gap-1 px-2 @min-[560px]/bar:gap-2"
>
	<Sidebar.Trigger class="{iconButton} [:root[data-layout=horizontal]_&]:lg:hidden" />
	<a
		href={resolve('dashboard')}
		aria-label={$_('shell.brandHome')}
		class="focus-visible:ring-ring phone:hidden flex shrink-0 items-center rounded-full outline-none focus-visible:ring-2"
	>
		<AppPebble size="sm" />
	</a>

	<!-- the phone's bar: the page's title where the pebble and the crumb were -->
	<p
		data-phone-title
		class="hidden phone:block min-w-0 flex-1 truncate ps-1 text-base font-semibold"
	>
		{phoneTitle}
	</p>

	<nav
		aria-label={$_('shell.crumbLabel')}
		class="material-clay-sm phone:hidden flex h-11 flex-none items-center gap-0.5 rounded-full ps-1 pe-2"
	>
		{#if inApp && app}
			<a href={resolve('dashboard')} class="{crumbItem} text-primary-text hover:bg-primary-soft">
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
						<a href={crumb.href} class="{crumbItem} text-primary-text hover:bg-primary-soft"
							>{crumb.label}</a
						>
					{:else}
						<span
							class={crumbItem}
							aria-current={i === shell.crumbs.length - 1 ? 'page' : undefined}>{crumb.label}</span
						>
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
			<span class="min-w-0 flex-1 truncate text-start @max-[699px]/bar:hidden"
				>{$_('shell.searchPlaceholder')}</span
			>
			<kbd
				class="border-border text-muted-foreground inline-flex items-center gap-0.5 rounded-sm border px-1.5 font-mono text-xs @max-[699px]/bar:hidden"
			>
				<Icon icon={Command} size="xs" />K
			</kbd>
		</button>
	{:else}
		<span class="mx-auto"></span>
	{/if}

	{#if creates.length > 0}
		<Dropdown.Root>
			<Dropdown.Trigger
				variant={shell.hasPrimaryAction ? 'tonal' : 'primary'}
				size="md"
				class="phone:hidden ps-4 @max-[699px]/bar:size-11 @max-[699px]/bar:px-0"
			>
				<Icon icon={Plus} size="sm" />
				<span class="@max-[699px]/bar:sr-only">{$_('shell.new')}</span>
			</Dropdown.Trigger>
			<Dropdown.Menu align="end" class="material-glass w-56">
				{#each creates as c (c.href)}
					<Dropdown.Item>
						{#snippet child({ props })}
							<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- the catalogue's own resolved href -->
							<a {...props} href={c.href}>
								<AppPebble app={c.app} icon={APP_ICONS[c.app]} size="xs" />
								{c.label}
							</a>
						{/snippet}
					</Dropdown.Item>
				{/each}
			</Dropdown.Menu>
		</Dropdown.Root>
	{/if}

	<BellButton count={0} urgent={false} />

	<Button
		variant="ghost"
		size="icon"
		class="{iconButton} phone:hidden"
		aria-label={$_('shell.toggleMode')}
		onclick={toggleMode}
	>
		<!-- CSS picks the icon (the mode is an <html> attribute): right at first paint, no JS -->
		<Icon icon={Moon} size="md" class="dark:hidden" />
		<Icon icon={Sun} size="md" class="hidden dark:block" />
	</Button>
	<Button
		variant="ghost"
		size="icon"
		class={iconButton}
		aria-label={$_('shell.openCustomizer')}
		onclick={() => onOpenCustomizer?.()}
	>
		<Icon icon={Settings} size="md" />
	</Button>
	<UserMenu />
</header>

<CommandPalette bind:open={paletteOpen} onOpenChange={(o) => (paletteOpen = o)} />
