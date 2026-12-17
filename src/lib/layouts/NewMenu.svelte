<script lang="ts">
	/**
	 * New: the shell's one create menu, used by the top bar (`form="bar"`) and by the phone tab bar's centre
	 * (`form="tab"`). The list is `visibleCreates` (what this viewer may create), grouped by app; with none there is no button.
	 * The trigger is the filled brand, tonal once the page has a main action of its own (the shell context).
	 * The bar's menu is glass (one of the three overlay glasses); the phone's is milk, because a phone keeps at
	 * most two blurred layers.
	 */
	import { _ } from 'svelte-i18n';
	import { Icon, Plus } from '#lib/icons/index.ts';
	import { AppPebble, Dropdown } from '#lib/components/ui/index.ts';
	import { APPS, type AppKey } from '#lib/config/nav.ts';
	import { APP_ICONS } from '#lib/config/nav-icons.ts';
	import { openCreate } from '#lib/hooks/use-new-param.svelte.ts';
	import { getShellContext } from './shell-context.svelte.ts';

	let {
		creates,
		form
	}: {
		creates: ReadonlyArray<{ href: string; label: string; app: AppKey }>;
		form: 'bar' | 'tab';
	} = $props();

	const shell = getShellContext();
	// by app, in the dock's order; a heading per app once there is more than one
	const groups = $derived(
		APPS.flatMap((a) => {
			const own = creates.filter((c) => c.app === a.key);
			return own.length > 0 ? [{ app: a.key, label: a.label, creates: own }] : [];
		})
	);
	// a plain click on the entry for the page the person is on is handled in place (no navigation); a modified click
	// (new tab) and a click from another page are the link's own
	function onEntry(e: MouseEvent, menu: unknown, href: string) {
		(menu as ((e: MouseEvent) => void) | undefined)?.(e);
		if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)
			return;
		e.preventDefault();
		openCreate(href);
	}
	const variant = $derived(shell.hasPrimaryAction ? 'tonal' : 'primary');
</script>

{#if creates.length > 0}
	<Dropdown.Root>
		{#if form === 'bar'}
			<Dropdown.Trigger
				{variant}
				size="md"
				class="phone:hidden @max-bar-md/bar:size-11 @max-bar-md/bar:px-0 ps-4"
			>
				<Icon icon={Plus} size="sm" />
				<span class="@max-bar-md/bar:sr-only">{$_('shell.new')}</span>
			</Dropdown.Trigger>
		{:else}
			<Dropdown.Trigger
				{variant}
				size="icon"
				aria-label={$_('shell.new')}
				class="-mt-3 size-12 flex-none rounded-full"
			>
				<Icon icon={Plus} size="md" />
			</Dropdown.Trigger>
		{/if}
		<Dropdown.Menu
			side={form === 'bar' ? 'bottom' : 'top'}
			align={form === 'bar' ? 'end' : 'center'}
			class={form === 'bar' ? 'material-glass w-56' : 'w-56'}
		>
			{#each groups as group (group.app)}
				<Dropdown.Group>
					{#if groups.length > 1}
						<Dropdown.GroupHeading>{group.label}</Dropdown.GroupHeading>
					{/if}
					{#each group.creates as c (c.href)}
						<Dropdown.Item>
							{#snippet child({ props })}
								<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- the catalogue's own resolved href -->
								<a {...props} href={c.href} onclick={(e) => onEntry(e, props.onclick, c.href)}>
									<AppPebble app={c.app} icon={APP_ICONS[c.app]} size="xs" />
									{c.label}
								</a>
							{/snippet}
						</Dropdown.Item>
					{/each}
				</Dropdown.Group>
			{/each}
		</Dropdown.Menu>
	</Dropdown.Root>
{/if}
