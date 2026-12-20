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
	 * ActivityFilters: narrow a company's audit feed by WHO did it, WHEN, which MODULES and which RECORDS (ADR 0076 A3;
	 * Go's `actor`, `from`, `to`, `module`, `record_id`).
	 * "Who did it" is a typeahead over Go's directory search (a member who left is found too, because their trail
	 * stays): the company is never read whole into a list. The page owns the values and the picker (the audit feature
	 * does not know who the members are).
	 */
	import { _ } from 'svelte-i18n';
	import MultiSelect from '#lib/components/form/MultiSelect.svelte';
	import TagInput from '#lib/components/form/TagInput.svelte';
	import { AUDIT_MODULE_LABELS, AUDIT_MODULES, type AuditModule } from '../types';
	import { isRecordId, MAX_RECORD_IDS } from '../view-models';
	import type { DayRange } from '#lib/utils/day-range.ts';
	import { DAY_PRESETS } from '#lib/utils/period-presets.ts';

	type Props = {
		picker: ActorPicker;
		actor: string;
		/** The chosen actor's name (they need not be among the hits of the last search). */
		actorLabel?: string;
		range: DayRange;
		modules: AuditModule[];
		recordIds: string[];
		onModulesChange: (modules: AuditModule[]) => void;
		onRecordIdsChange: (recordIds: string[]) => void;
		onActorChange: (actor: string) => void;
		onRangeChange: (range: DayRange) => void;
	};
	let {
		picker,
		actor,
		actorLabel,
		range,
		modules,
		recordIds,
		onActorChange,
		onRangeChange,
		onModulesChange,
		onRecordIdsChange
	}: Props = $props();

	const moduleOptions = $derived(
		AUDIT_MODULES.map((value) => ({ value, label: $_(AUDIT_MODULE_LABELS[value]) })).sort((a, b) =>
			a.label.localeCompare(b.label)
		)
	);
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
	<MultiSelect
		id="activity-module"
		label={$_('audit.filters.module')}
		options={moduleOptions}
		value={modules}
		onValueChange={(v) => onModulesChange(v as AuditModule[])}
	/>
	<div data-testid="activity-record">
		<TagInput
			label={$_('audit.filters.record')}
			placeholder={$_('audit.filters.recordPlaceholder')}
			maxTags={MAX_RECORD_IDS}
			validateTag={(tag) => (isRecordId(tag) ? null : $_('audit.filters.notRecordId'))}
			bind:value={() => recordIds, onRecordIdsChange}
		/>
	</div>
</div>
