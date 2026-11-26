<script lang="ts">
	/**
	 * ActivityFilters: narrow a company's audit feed by WHO did it and WHEN (ADR 0076 A3: Go's `actor`, `from`, `to`).
	 * The page owns the values and the roster (the audit feature does not know who the members are); a member who has
	 * left stays in the list, because their trail does too.
	 */
	import { DateRangePicker, Select, type SelectOption } from '#lib/components/form/index.ts';
	import type { DayRange } from '#lib/utils/day-range.ts';

	type Props = {
		/** Every member of the company (membership id and label), leavers included. */
		actors: ReadonlyArray<SelectOption>;
		actor: string;
		range: DayRange;
		onActorChange: (actor: string) => void;
		onRangeChange: (range: DayRange) => void;
		/** The "Who did it" list was reached (focus or pointer): the page loads the roster only now. */
		onActorsNeeded?: () => void;
	};
	let { actors, actor, range, onActorChange, onRangeChange, onActorsNeeded }: Props = $props();
</script>

<div class="cluster" data-testid="activity-filters">
	<Select
		label="Who did it"
		placeholder="Everyone"
		options={actors}
		value={actor}
		onfocus={onActorsNeeded}
		onpointerdown={onActorsNeeded}
		onchange={(e) => onActorChange(e.currentTarget.value)}
	/>
	<DateRangePicker label="When" valueString={range} onValueStringChange={onRangeChange} />
</div>
