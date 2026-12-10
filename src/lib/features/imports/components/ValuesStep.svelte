<script lang="ts" generics="Row">
	/**
	 * Values: for each value set of the kind (roles by name, a manager by name), every distinct value of its column in
	 * the file with how many rows carry it, and what the company has that it means: a pick from a list, or a search
	 * (the members). What a value left unmatched means is the kind's (the team kind flags a row naming a role the
	 * company does not have). "Check rows" opens Review with Go's dry run once every list the file's values need has
	 * loaded and no search is still running (until then a value would read unmatched). A list read by a query shows the
	 * shared states (`QueryState`): loading, a failure with Try again when a retry may help; a refetch that failed over
	 * a list already loaded keeps it, and the check.
	 */
	import { untrack } from 'svelte';
	import ActionFooter from '#lib/components/form/ActionFooter.svelte';
	import { Combobox, Select } from '#lib/components/form/index.ts';
	import { QueryState } from '#lib/components/feedback/index.ts';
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

	// a list with nothing loaded yet (still loading, or failed before its first answer) holds the check, and so does a
	// search still running: their values would read unmatched. A failed refetch over a loaded list holds nothing.
	const listMissing = (set: ValueSet): boolean => {
		const query = set.target.kind === 'options' ? set.target.query : undefined;
		return query !== undefined && (query.isPending || (query.isError && query.data === undefined));
	};
	const waiting = $derived(
		sets.some(({ set }) => listMissing(set) || (pickers[set.key]?.loading ?? false))
	);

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
				{#if set.target.kind === 'options' && set.target.query}
					<QueryState query={set.target.query} noun={set.plural}>
						{@render matches(set, values)}
					</QueryState>
				{:else}
					{@render matches(set, values)}
				{/if}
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

{#snippet matches(set: ValueSet, values: ReturnType<typeof valueRows>)}
	<div class="grid gap-(--space-fit-sm) sm:grid-cols-2 xl:grid-cols-3">
		{#each values as row (row.key)}
			{#if set.target.kind === 'options'}
				<Select
					label={row.value}
					hint={row.rows}
					options={[...set.target.options(), NOT_MATCHED]}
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
{/snippet}
