<script lang="ts">
	/**
	 * The phone tab bar (spec 6.4): the dock's phone form, whatever the dock setting says. The four apps the
	 * viewer uses most (`phonePriority`), each with its name, around a centre New; then More (a sheet): the
	 * apps beyond the four, and the account (Account, Look and feel, Sign out), because the phone's top bar
	 * is only the title, search and the bell. So a viewer with two apps sees two tabs, New and a More that is
	 * never empty (Sign out is two taps away).
	 *
	 * Like the dock it has ONE shape on every screen: opening an app moves the highlight and nothing else.
	 * Placement is `styles/theme/layouts.css` (`[data-shell='tabbar']`: shown on a phone only, and it sets
	 * the band the screen keeps clear, the same band token the dock uses); this file is the look (the bar
	 * material, pebbles, a trough under the current app).
	 *
	 * While rows are selected the bulk-action bar takes this bar's place (`shellBottomSlot`): the tabs
	 * leave, the bulk bar's content fills the same capsule, and the tabs come back when the selection ends.
	 * One glass layer either way.
	 *
	 * New is the top bar's New: the same create list (`visibleCreates`), filled, or tonal when the page has a
	 * main action of its own. Its menu is milk, not glass: a phone keeps at most two blurred layers.
	 */
	import { _ } from 'svelte-i18n';
	import type { ResolvedPathname } from '$app/types';
	import { AppPebble, Badge, Sheet } from '#lib/components/ui/index.ts';
	import { Bell, Icon, MoreHorizontal } from '#lib/icons/index.ts';
	import { appHref, visibleCreates, type App, type AppKey } from '#lib/config/nav.ts';
	import { APP_ICONS } from '#lib/config/nav-icons.ts';
	import type { Capabilities } from '#lib/features/auth/capabilities.ts';
	import { session } from '#lib/features/auth/index.ts';
	import { getShellBottomSlot } from './shell-bottom-slot.svelte.ts';
	import { getShellContext } from './shell-context.svelte.ts';
	import { ACCOUNT_ENTRIES, isLinkEntry, type ActionEntry } from './account-entries.ts';
	import { FORCED_CURRENT_CUE } from './current-cue.ts';
	import NewMenu from './NewMenu.svelte';
	import { tabLayout } from './tab-bar.ts';

	let {
		apps,
		current,
		caps,
		inTenantContext,
		href: hrefOverride
	}: {
		/** Already filtered to what the viewer may open. */
		apps: readonly App[];
		current: AppKey | null;
		/** The viewer: an app opens on the first page they can open (`appHref`), and New lists what they may create. */
		caps: Capabilities | null | undefined;
		inTenantContext: boolean;
		/** Where opening an app lands, when the host knows better than the catalogue. */
		href?: (app: App) => ResolvedPathname;
	} = $props();

	const slot = getShellBottomSlot();
	const shell = getShellContext();
	const href = (app: App): ResolvedPathname =>
		hrefOverride ? hrefOverride(app) : appHref(app, caps, inTenantContext);

	const layout = $derived(tabLayout(apps));
	// the same list as the top bar's New, from the same function; none the viewer may use, no button
	const creates = $derived(caps ? visibleCreates(caps, inTenantContext) : []);
	const moreCurrent = $derived(layout.more.some((a) => a.key === current));
	const bulk = $derived(slot?.occupant === 'bulk' && slot.content !== null);

	let root = $state<HTMLElement | null>(null);
	let moreButton = $state<HTMLElement | null>(null);
	let moreOpen = $state(false);

	// CSS decides whether this is a phone (the bar is `display: none` otherwise); the slot learns it from the box
	$effect(() => {
		if (!root || !slot || typeof ResizeObserver === 'undefined') return;
		const el = root;
		const report = () => slot.setPhone(el.getClientRects().length > 0);
		const observer = new ResizeObserver(report);
		observer.observe(el);
		report();
		return () => {
			observer.disconnect();
			slot.setPhone(false);
		};
	});

	// A name is never cut (spec 6.4): a cell is as wide as its name (`min-w-max`, the name does not wrap) and the
	// spare room is shared out, so "Companies" shows whole at 360 px beside five other cells.
	// Its height is derived from these (`--tabbar-h` in layouts.css reads the same tokens): padding, gap and the
	// label line are tokens, not numbers here.
	const ITEM = [
		'flex min-w-max flex-[1_1_auto] flex-col items-center justify-center gap-(--tabbar-cell-gap) rounded-2xl border border-transparent px-1 py-(--tabbar-cell-pad) outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring aria-[current=page]:material-trough data-[on=true]:material-trough',
		FORCED_CURRENT_CUE
	].join(' ');
	const LABEL = 'text-xs leading-none font-semibold whitespace-nowrap text-muted-foreground';
	const ROW =
		'focus-visible:ring-ring flex min-h-12 w-full items-center gap-3 rounded-2xl px-2 py-1 text-start text-sm font-semibold outline-none focus-visible:ring-2';
	/** An account entry flagged `danger` (account-entries.ts) reads as destructive: the user menu's variant, here as ink. */
	const DANGER = 'text-destructive';
	const email = $derived(session.principal?.email ?? '');

	/** The sheet closes, then the bell's overlay opens (opened in the same tick, the sheet's focus return would take it). */
	function openInbox(): void {
		moreOpen = false;
		setTimeout(() => shell.setInboxOpen(true), 0);
	}

	/** An account entry that runs something: the sheet closes first, the entry gets the More button back. */
	function run(entry: ActionEntry): void {
		moreOpen = false;
		entry.run(shell, moreButton);
	}
</script>

{#snippet tab(app: App)}
	<a
		href={href(app)}
		data-app={app.key}
		aria-label={app.label}
		aria-current={app.key === current ? 'page' : undefined}
		class="group {ITEM}"
	>
		<AppPebble
			app={app.key}
			icon={APP_ICONS[app.key]}
			class="size-(--tabbar-pebble) transition-transform duration-200 group-active:scale-95"
		/>
		<span class="{LABEL} group-aria-[current=page]:text-foreground">{app.label}</span>
	</a>
{/snippet}

<div
	bind:this={root}
	data-shell="tabbar"
	data-occupant={bulk ? 'bulk' : 'tabs'}
	class="material-bar"
>
	{#if bulk && slot?.content}
		<!-- the bulk bar's own count, actions and clear, in the tab bar's place -->
		{@render slot.content()}
	{:else}
		<!-- below 360 px the cells no longer fit: the bar scrolls inside itself like the dock, every name whole -->
		<nav
			data-scroll-inside
			aria-label={$_('shell.dock.apps')}
			class="flex size-full items-center gap-0.5 overflow-x-auto overflow-y-hidden px-1 py-(--tabbar-pad)"
		>
			{#each layout.before as app (app.key)}
				{@render tab(app)}
			{/each}

			<NewMenu {creates} form="tab" />

			{#each layout.after as app (app.key)}
				{@render tab(app)}
			{/each}

			<!-- always there on a phone: the account, Look and feel and Sign out live in it (the top bar has none) -->
			<button
				bind:this={moreButton}
				type="button"
				data-more
				data-on={moreCurrent}
				aria-haspopup="dialog"
				aria-expanded={moreOpen}
				class="group {ITEM}"
				onclick={() => (moreOpen = true)}
			>
				<span
					class="material-clay-sm inline-grid size-(--tabbar-pebble) place-items-center rounded-full"
				>
					<Icon icon={MoreHorizontal} size="sm" />
				</span>
				<span class="{LABEL} group-data-[on=true]:text-foreground">{$_('shell.tabs.more')}</span>
			</button>
		</nav>
	{/if}
</div>

<Sheet.Root bind:open={moreOpen}>
	<Sheet.Content side="bottom" title={$_('shell.tabs.moreTitle')}>
		<Sheet.Body>
			<div class="stack stack-tight pb-[max(var(--spacing-2),var(--safe-bottom))]">
				{#if layout.more.length > 0}
					<ul class="stack stack-tight">
						{#each layout.more as app (app.key)}
							<li>
								<a
									href={href(app)}
									data-app={app.key}
									aria-current={app.key === current ? 'page' : undefined}
									onclick={() => (moreOpen = false)}
									class="{ROW} aria-[current=page]:material-trough {FORCED_CURRENT_CUE}"
								>
									<AppPebble app={app.key} icon={APP_ICONS[app.key]} size="sm" />
									{app.label}
								</a>
							</li>
						{/each}
					</ul>
				{/if}
				<!-- the inbox, one tap from More: the same overlay as the bell, which the sheet hands over to -->
				<button
					type="button"
					data-more-inbox
					class={ROW}
					aria-label={shell.unreadCount > 0
						? $_('shell.notificationsNew', { values: { count: shell.unreadCount } })
						: $_('shell.notifications')}
					onclick={openInbox}
				>
					<Icon icon={Bell} size="sm" />
					{$_('notifications.title')}
					{#if shell.unreadCount > 0}
						<Badge variant="count" size="sm" aria-hidden="true" class="ms-auto">
							{shell.unreadCount > 99 ? '99+' : shell.unreadCount}
						</Badge>
					{/if}
				</button>
				<section aria-label={$_('shell.userMenu.label')} class="stack stack-tight">
					{#if email}
						<p class="truncate px-2 text-xs text-muted-foreground">
							{$_('shell.userMenu.signedInAs')}
							<span class="font-medium text-foreground">{email}</span>
						</p>
					{/if}
					{#each ACCOUNT_ENTRIES as entry (entry.key)}
						{#if isLinkEntry(entry)}
							<a
								href={entry.href()}
								onclick={() => (moreOpen = false)}
								class={[ROW, entry.danger && DANGER]}
							>
								<Icon icon={entry.icon} size="sm" />
								{$_(entry.labelKey)}
							</a>
						{:else}
							<button
								type="button"
								class={[ROW, entry.danger && DANGER]}
								onclick={() => run(entry)}
							>
								<Icon icon={entry.icon} size="sm" />
								{$_(entry.labelKey)}
							</button>
						{/if}
					{/each}
				</section>
			</div>
		</Sheet.Body>
	</Sheet.Content>
</Sheet.Root>
