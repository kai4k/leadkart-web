<script lang="ts">
	/**
	 * SortMenu: the order of a list, in `ListToolbar` beside Filters (the one sort contract, spec §5). A dropdown whose
	 * trigger says the order in use ("Sort: Newest first"); the menu is a radio group named "Sort" holding the
	 * options the list offers now (`sort.spec`), the current one checked. Picking one is `sort.set` (one replace
	 * navigation). The same menu on phones: the toolbar wraps, the menu stays.
	 */
	import { _ } from 'svelte-i18n';
	import type { ListSort } from '#lib/hooks/use-list-sort.svelte.ts';
	import { Dropdown } from '#lib/components/ui/index.ts';
	import { ArrowUpDown, Icon } from '#lib/icons/index.ts';

	let { sort }: { sort: ListSort } = $props();
</script>

<Dropdown.Root>
	<Dropdown.Trigger variant="secondary" size="sm" data-testid="sort-menu">
		<Icon icon={ArrowUpDown} size="xs" />
		{$_('list.sortBy', { values: { label: sort.label } })}
	</Dropdown.Trigger>
	<Dropdown.Menu align="end" aria-label={$_('list.sort')}>
		<Dropdown.RadioGroup
			aria-label={$_('list.sort')}
			value={sort.value}
			onValueChange={(v) => sort.set(v)}
		>
			{#each sort.spec.options as option (option.value)}
				<Dropdown.RadioItem value={option.value} closeOnSelect>{option.label}</Dropdown.RadioItem>
			{/each}
		</Dropdown.RadioGroup>
	</Dropdown.Menu>
</Dropdown.Root>
