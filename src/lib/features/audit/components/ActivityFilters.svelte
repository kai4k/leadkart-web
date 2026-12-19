<script lang="ts" module>
	import { Combobox, DateRangePicker, type ComboboxOption } from '#lib/components/form/index.ts';

	/** What the page's member picker gives the "Who did it" field. */
	export interface ActorPicker {
		options: ReadonlyArray<ComboboxOption>;
		loading: boolean;
		emptyState: string;
		setQuery: (q: string) => void;
	}
</script>

<script lang="ts">
	/**
	 * ActivityFilters: narrow a company's audit feed by WHO did it and WHEN (ADR 0076 A3: Go's `actor`, `from`, `to`).
	 * "Who did it" is a typeahead over Go's directory search (a member who left is found too, because their trail
	 * stays): the company is never read whole into a list. The page owns the values and the picker (the audit feature
	 * does not know who the members are).
	 */
	import { _ } from 'svelte-i18n';
	import type { DayRange } from '#lib/utils/day-range.ts';
	import { DAY_PRESETS } from '#lib/utils/period-presets.ts';

	type Props = {
		picker: ActorPicker;
		actor: string;
		/** The chosen actor's name (they need not be among the hits of the last search). */
		actorLabel?: string;
		range: DayRange;
		onActorChange: (actor: string) => void;
		onRangeChange: (range: DayRange) => void;
	};
	let { picker, actor, actorLabel, range, onActorChange, onRangeChange }: Props = $props();
</script>

<div class="cluster" data-testid="activity-filters">
	<Combobox
		label={$_('audit.filters.who')}
		placeholder={$_('audit.filters.everyone')}
		options={picker.options}
		value={actor}
		selectedLabel={actorLabel}
		onValueChange={onActorChange}
		onInput={picker.setQuery}
		loading={picker.loading}
		emptyState={picker.emptyState}
		clearable
	/>
	<DateRangePicker
		label={$_('audit.filters.when')}
		presets={DAY_PRESETS}
		valueString={range}
		onValueStringChange={onRangeChange}
	/>
</div>
