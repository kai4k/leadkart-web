<script lang="ts">
	/**
	 * MemberFilterField: a list's owner, team or requester filter (the `member` kind of `FilterBar`, injected by the
	 * list's config: `src/lib/components` never imports a feature). A typeahead over the members Go lets this person
	 * pick (`createMemberPicker`, `GET /users/search`), never the company read whole. The value is membership ids, kept
	 * in page state by the bar's `PageFilters` (never the URL, CLAUDE.md rule 10); a picked member is named for its
	 * chip through `onName`, from the per-id names cache (`memberNamesQuery`) whether or not the last search lists them.
	 * With `multiple`, each pick adds one and the box empties for the next.
	 */
	import { untrack } from 'svelte';
	import { Combobox } from '#lib/components/form/index.ts';
	import type { MemberFieldProps } from '#lib/components/data/FilterBar.svelte';
	import { createMemberPicker } from '../member-picker.svelte.ts';
	import { memberNamesQuery } from '../queries';
	import { attributionName } from '../view-models-lifecycle';

	/** `purpose`: whose members Go lets this person pick (a lead's by default). */
	type Props = MemberFieldProps & { purpose?: 'lead' | 'task' };
	let { label, multiple, max, value, onValueChange, onName, purpose = 'lead' }: Props = $props();
	const full = $derived(max !== undefined && value.length >= max);

	// the purpose is fixed by the list that renders the field
	const picker = createMemberPicker(untrack(() => purpose));
	const names = memberNamesQuery(() => value);
	$effect(() => {
		const known = names.data;
		if (!known || !onName) return;
		for (const id of value) if (known.has(id)) onName(id, attributionName(known, id));
	});

	const single = $derived(multiple ? '' : (value[0] ?? ''));

	function pick(id: string) {
		if (!id) {
			if (!multiple) onValueChange([]);
			return;
		}
		const option = picker.options.find((o) => o.value === id);
		if (option) onName?.(id, option.label);
		onValueChange(multiple ? [...value.filter((v) => v !== id), id] : [id]);
	}
</script>

<Combobox
	{label}
	placeholder="Type a name"
	disabled={full}
	hint={full ? `At most ${max} are filtered at once: remove one to pick another.` : undefined}
	options={picker.options}
	value={single}
	selectedLabel={single ? names.data?.get(single)?.display_name : undefined}
	clearable={!multiple}
	onValueChange={pick}
	onInput={(q) => picker.setQuery(q)}
	loading={picker.loading}
	emptyState={picker.emptyState}
/>
