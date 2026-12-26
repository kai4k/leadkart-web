<!-- src/lib/components/data/FilterChips.svelte -->
<script lang="ts" module>
	/** The page-state chip shape lives with `createPageFilters`, which makes them. */
	import type { PageFilterChip as Chip } from '#lib/hooks/use-page-filters.svelte.ts';
	export type PageFilterChip = Chip;
</script>

<script
	lang="ts"
	generics="TFilters extends import('#lib/hooks/use-url-filters.svelte.ts').UrlFiltersBase"
>
	import { _ } from 'svelte-i18n';
	import type { UrlFilters } from '#lib/hooks/use-url-filters.svelte.ts';
	import { formatMoney } from '#lib/utils/format.ts';
	import { Icon, X } from '#lib/icons/index.ts';
	import { Button } from '#lib/components/ui/button/index.ts';
	import { cn } from '#lib/utils/cn.ts';
	import { rangeKeys, type FilterBarField } from './FilterBar.svelte';

	/**
	 * FilterChips — horizontal flex of removable chips, one per active
	 * filter value. Multi-value filters expand to one chip per value
	 * so each is independently removable.
	 *
	 * A projection of `urlFilters.activeChips` plus the page's own `extra` chips (page state, see
	 * `PageFilterChip`); "Clear all" clears both. No state of its own.
	 *
	 * With `fields` (the filter bar's, as `ListToolbar` passes them), the chips are that bar's: a chip reads the
	 * option's label, never the value the URL holds (a role's name, not its id), a URL filter the bar does not hold
	 * (a status with chips of its own) gets no chip, and "Clear all" clears the bar's filters only, in one navigation.
	 */
	type Props = {
		/** the URL filters; a list with page-state filters only leaves it out */
		urlFilters?: UrlFilters<TFilters>;
		/** chips of filters kept in page state, not the URL */
		extra?: readonly PageFilterChip[];
		/** the filter bar's fields: the chips are theirs, read by their option labels */
		fields?: readonly FilterBarField[];
		class?: string;
	};

	let { urlFilters, extra = [], fields, class: className = '' }: Props = $props();

	// the URL keys of the bar's fields (a date range's are `rangeKeys`, an amount range writes `{key}_min` and
	// `{key}_max`; a member field is page state, its chips come as `extra`) and each select's labels
	const urlKeysOf = (f: FilterBarField): string[] => {
		if (f.type === 'date-range') return Object.values(rangeKeys(f));
		if (f.type === 'amount-range') return [`${f.key}_min`, `${f.key}_max`];
		if (f.type === 'member') return [];
		return [f.key];
	};
	const fieldKeys = $derived(fields ? new Set(fields.flatMap(urlKeysOf)) : null);
	// the amount keys: their chips read rupees, the URL holds paise
	const amountKeys = $derived(
		new Set(
			(fields ?? [])
				.filter((f) => f.type === 'amount-range')
				.flatMap((f) => [`${f.key}_min`, `${f.key}_max`])
		)
	);
	const chipValue = (key: string, value: string): string =>
		amountKeys.has(key) ? formatMoney(Number(value)) : (optionLabels.get(key)?.get(value) ?? value);
	const optionLabels = $derived(
		new Map(
			(fields ?? []).map((f) => [f.key, new Map((f.options ?? []).map((o) => [o.value, o.label]))])
		)
	);

	const chips = $derived([
		...(urlFilters?.activeChips ?? [])
			.filter((chip) => fieldKeys?.has(chip.key) ?? true)
			.map((chip) => ({
				id: `${chip.key}:${chip.value}`,
				label: chip.label,
				value: chipValue(chip.key, chip.value),
				remove: () => urlFilters?.clearValue(chip.key as keyof TFilters & string, chip.value)
			})),
		// two members read the same until their names load (or share a name): the position keeps the key unique
		...extra.map((chip, i) => ({
			id: `page:${i}:${chip.key}:${chip.value}`,
			label: chip.label,
			value: chip.value,
			remove: chip.onRemove
		}))
	]);

	function clearAll() {
		if (urlFilters && fieldKeys) {
			const schema = urlFilters.schema;
			const keys = [...fieldKeys].filter((k) => k in schema);
			urlFilters.setMany(Object.fromEntries(keys.map((k) => [k, undefined])) as Partial<TFilters>);
		} else urlFilters?.clearAll();
		for (const chip of extra) chip.onRemove();
	}
</script>

{#if chips.length > 0}
	<div class={cn('cluster cluster-tight items-center', className)}>
		{#each chips as chip (chip.id)}
			<span
				class={cn(
					'cluster cluster-tight items-center',
					'bg-muted text-foreground label rounded-full px-3 py-1'
				)}
			>
				<span class="caption text-muted-foreground">{chip.label}:</span>
				<span class="label">{chip.value}</span>
				<button
					type="button"
					class="text-muted-foreground hover:text-foreground focus-visible:ring-ring -me-1 inline-flex h-4 w-4 items-center justify-center rounded focus-visible:ring-2 focus-visible:outline-none"
					aria-label={$_('common.filter.remove', {
						values: { label: chip.label, value: chip.value }
					})}
					onclick={chip.remove}
				>
					<Icon icon={X} size="xs" />
				</button>
			</span>
		{/each}

		{#if chips.length >= 2}
			<Button variant="ghost" size="sm" onclick={clearAll}>
				{$_('list.clearAll')}
			</Button>
		{/if}
	</div>
{/if}
