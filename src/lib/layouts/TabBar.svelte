<script lang="ts">
	/**
	 * The phone tab bar (spec 6.4): the dock's phone form, whatever the dock setting says. The four apps the
	 * viewer uses most (`phonePriority`), each with its name, around a centre New; More (a sheet) only when
	 * there are more than four apps, so a viewer with two apps sees two tabs and New, never an empty More.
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
	import { AppPebble, Dropdown, Sheet } from '#lib/components/ui/index.ts';
	import { Icon, MoreHorizontal, Plus } from '#lib/icons/index.ts';
	import { appHref, visibleCreates, type App, type AppKey } from '#lib/config/nav.ts';
	import { APP_ICONS } from '#lib/config/nav-icons.ts';
	import type { Capabilities } from '#lib/features/auth/capabilities.ts';
	import { getShellBottomSlot } from './shell-bottom-slot.svelte.ts';
	import { getShellContext } from './shell-context.svelte.ts';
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

	const ITEM =
		'flex min-h-12 min-w-0 flex-[1_1_0] flex-col items-center justify-center gap-1 rounded-2xl border border-transparent px-0.5 py-1 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring aria-[current=page]:material-trough data-[on=true]:material-trough';
	const LABEL = 'max-w-full truncate text-xs leading-none font-semibold text-muted-foreground';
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
		<nav aria-label={$_('shell.dock.apps')} class="flex size-full items-center gap-0.5 px-1">
			{#each layout.before as app (app.key)}
				{@render tab(app)}
			{/each}

			{#if creates.length > 0}
				<Dropdown.Root>
					<Dropdown.Trigger
						variant={shell.hasPrimaryAction ? 'tonal' : 'primary'}
						size="icon"
						aria-label={$_('shell.new')}
						class="-mt-3 size-12 flex-none rounded-full"
					>
						<Icon icon={Plus} size="md" />
					</Dropdown.Trigger>
					<Dropdown.Menu side="top" align="center" class="w-56">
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

			{#each layout.after as app (app.key)}
				{@render tab(app)}
			{/each}

			{#if layout.more.length > 0}
				<button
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
			{/if}
		</nav>
	{/if}
</div>

{#if layout.more.length > 0}
	<Sheet.Root bind:open={moreOpen}>
		<Sheet.Content side="bottom" title={$_('shell.tabs.moreTitle')}>
			<Sheet.Body>
				<ul class="stack stack-tight pb-[max(var(--spacing-2),var(--safe-bottom))]">
					{#each layout.more as app (app.key)}
						<li>
							<a
								href={href(app)}
								data-app={app.key}
								aria-current={app.key === current ? 'page' : undefined}
								onclick={() => (moreOpen = false)}
								class="focus-visible:ring-ring aria-[current=page]:material-trough flex min-h-12 items-center gap-3 rounded-2xl px-2 py-1 text-sm font-semibold outline-none focus-visible:ring-2"
							>
								<AppPebble app={app.key} icon={APP_ICONS[app.key]} size="sm" />
								{app.label}
							</a>
						</li>
					{/each}
				</ul>
			</Sheet.Body>
		</Sheet.Content>
	</Sheet.Root>
{/if}
