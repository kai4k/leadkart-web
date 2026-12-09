<script lang="ts" generics="Row">
	/**
	 * Values: for each value set of the kind (roles by name, a manager by name), every distinct value of its column in
	 * the file with how many rows carry it, and what the company has that it means: a pick from a list, or a search
	 * (the members). A value left unmatched is sent as written; Go says whether its rows need a fix. "Check rows" opens
	 * Review with Go's dry run, once every list the file's values need has loaded (until then a value would read
	 * unmatched and be sent as written).
	 */
	import { untrack } from 'svelte';
	import ActionFooter from '#lib/components/form/ActionFooter.svelte';
	import { Combobox, Select } from '#lib/components/form/index.ts';
	import { Button } from '#lib/components/ui/index.ts';
	import type { ImportDraft } from '../draft.svelte.ts';
	import type { PickerLike, ValueSet } from '../types.ts';
	import { valueRows } from '../view-models.ts';

	type Props = { draft: ImportDraft<Row>; onNext: () => void };
	let { draft, onNext }: Props = $props();

	const NOT_MATCHED = { value: '', label: 'Not matched' };
	const sectionId = $props.id();

	// each search target's picker, made once while the step mounts (a picker is a query)
	const pickers: Record<string, PickerLike> = Object.fromEntries(
		untrack(() => draft.kind.valueSets).flatMap((set) =>
			set.target.kind === 'search' ? [[set.key, set.target.picker(() => draft.fileValues)]] : []
		)
	);
	// the label of each value matched through a search, kept when picked: the next search need not list it any more
	let chosen = $state<Record<string, string>>({});

	const sets = $derived(
		draft.kind.valueSets
			.map((set) => ({ set, values: valueRows(draft, set) }))
			.filter(({ values }) => values.length > 0)
	);

	const loading = (set: ValueSet): boolean =>
		set.target.kind === 'options' && (set.target.loading?.() ?? false);
	// a list still loading holds the check: its values would read unmatched
	const waiting = $derived(sets.some(({ set }) => loading(set)));

	function choose(set: ValueSet, value: string, target: string): void {
		const picker = pickers[set.key];
		const label = picker?.options.find((option) => option.value === target)?.label;
		if (label) chosen = { ...chosen, [`${set.key}:${target}`]: label };
		draft.setValue(set.key, value, target);
	}
</script>

<div class="flex min-h-0 flex-1 flex-col gap-(--space-fit-md)">
	<div class="stack min-h-0 flex-1 overflow-y-auto">
		{#each sets as { set, values }, i (set.key)}
			<section aria-labelledby="{sectionId}-{i}" class="stack stack-tight">
				<h2 id="{sectionId}-{i}" class="h6">{set.label}</h2>
				{#if loading(set)}
					<p role="status" class="body-sm text-muted-foreground">
						Loading {set.label.toLowerCase()}…
					</p>
				{/if}
				<div
					aria-busy={loading(set)}
					class="grid gap-(--space-fit-sm) sm:grid-cols-2 xl:grid-cols-3"
				>
					{#each values as row (row.key)}
						{#if set.target.kind === 'options'}
							<Select
								label={row.value}
								hint={row.rows}
								options={[...set.target.options(), NOT_MATCHED]}
								disabled={loading(set)}
								bind:value={() => row.target, (target) => choose(set, row.value, target)}
							/>
						{:else}
							{@const picker = pickers[set.key]}
							<Combobox
								label={row.value}
								hint={row.rows}
								placeholder={NOT_MATCHED.label}
								options={picker?.options ?? []}
								value={row.target}
								selectedLabel={chosen[`${set.key}:${row.target}`]}
								onValueChange={(target) => choose(set, row.value, target)}
								onInput={picker?.setQuery}
								loading={picker?.loading}
								emptyState={picker?.emptyState}
								clearable
							/>
						{/if}
					{/each}
				</div>
			</section>
		{:else}
			<p class="body-sm text-muted-foreground">Nothing in this file needs matching.</p>
		{/each}
	</div>

	<ActionFooter>
		<Button variant="secondary" onclick={draft.back}>Back</Button>
		<Button onclick={onNext} disabled={waiting}>Check rows</Button>
	</ActionFooter>
</div>
