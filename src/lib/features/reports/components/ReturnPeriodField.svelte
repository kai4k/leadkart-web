<script lang="ts">
	/** A GST return is read for one month or one quarter: the choice writes `from` and `to` to the URL. */
	import { _ } from 'svelte-i18n';
	import { Select } from '#lib/components/form/index.ts';
	import * as ToggleGroup from '#lib/components/ui/toggle-group/index.ts';
	import { createUrlFilters } from '#lib/hooks/use-url-filters.svelte.ts';
	import { businessDay } from '#lib/utils/business-time.ts';
	import { returnKind, returnPeriods, type ReturnKind } from '../view-models';

	let { from, to }: { from: string; to: string } = $props();

	const url = createUrlFilters<{ from: string | undefined; to: string | undefined }>({
		from: { type: 'string', label: 'From' },
		to: { type: 'string', label: 'To' }
	});
	const today = businessDay(new Date());
	const kind = $derived(returnKind(from, to));
	const options = $derived(
		returnPeriods(kind, today).map((p) => ({ value: `${p.from}_${p.to}`, label: p.label }))
	);

	function pick(value: string) {
		const [nextFrom, nextTo] = value.split('_');
		url.setMany({ from: nextFrom, to: nextTo });
	}

	/** Month and Quarter each open on the last complete one. */
	function change(next: string) {
		const last = returnPeriods(next as ReturnKind, today)[1];
		if (next && next !== kind && last) url.setMany({ from: last.from, to: last.to });
	}
</script>

<div class="flex flex-wrap items-end gap-3">
	<ToggleGroup.Root
		type="single"
		aria-label={$_('reports.returns.kind')}
		value={kind}
		onValueChange={change}
	>
		<ToggleGroup.Item value="month">{$_('reports.returns.month')}</ToggleGroup.Item>
		<ToggleGroup.Item value="quarter">{$_('reports.returns.quarter')}</ToggleGroup.Item>
	</ToggleGroup.Root>
	<div class="w-56">
		<Select
			label={$_('reports.returns.period')}
			bind:value={() => `${from}_${to}`, pick}
			{options}
		/>
	</div>
</div>
