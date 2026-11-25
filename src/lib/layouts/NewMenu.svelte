<script lang="ts">
	/**
	 * New: the shell's one create menu, used by the top bar (`form="bar"`) and by the phone tab bar's centre
	 * (`form="tab"`). The list is `visibleCreates` (what this viewer may create); with none there is no button.
	 * The trigger is the filled brand, tonal once the page has a main action of its own (the shell context).
	 * The bar's menu is glass (one of the three overlay glasses); the phone's is milk, because a phone keeps at
	 * most two blurred layers.
	 */
	import { _ } from 'svelte-i18n';
	import { Icon, Plus } from '#lib/icons/index.ts';
	import { AppPebble, Dropdown } from '#lib/components/ui/index.ts';
	import type { AppKey } from '#lib/config/nav.ts';
	import { APP_ICONS } from '#lib/config/nav-icons.ts';
	import { getShellContext } from './shell-context.svelte.ts';

	let {
		creates,
		form
	}: {
		creates: ReadonlyArray<{ href: string; label: string; app: AppKey }>;
		form: 'bar' | 'tab';
	} = $props();

	const shell = getShellContext();
	const variant = $derived(shell.hasPrimaryAction ? 'tonal' : 'primary');
</script>

{#if creates.length > 0}
	<Dropdown.Root>
		{#if form === 'bar'}
			<Dropdown.Trigger
				{variant}
				size="md"
				class="phone:hidden ps-4 @max-[699px]/bar:size-11 @max-[699px]/bar:px-0"
			>
				<Icon icon={Plus} size="sm" />
				<span class="@max-[699px]/bar:sr-only">{$_('shell.new')}</span>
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
