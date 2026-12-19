<!-- src/lib/components/data/FilterBar.svelte -->
<script lang="ts" module>
	import type { Component } from 'svelte';
	import { isDateOnly } from '#lib/utils/date-only.ts';
	import type { PeriodPresetKey } from '#lib/utils/period-presets.ts';

	export type FilterBarFieldType =
		| 'select'
		| 'multi-select'
		| 'text'
		| 'date-range'
		| 'boolean'
		| 'amount-range'
		| 'number'
		| 'date'
		| 'member';

	/**
	 * The props of a `member` field's component (owner, team, requester). The component comes from the feature
	 * (`MemberFilterField` in `features/users`, a typeahead over the member picker): `src/lib/components` never imports a
	 * feature, so the list's config hands it in. `value` is the membership ids (page state, never the URL);
	 * `onName` tells the chips how a picked id reads.
	 */
	export interface MemberFieldProps {
		label: string;
		multiple: boolean;
		value: string[];
		onValueChange: (value: string[]) => void;
		onName?: (value: string, name: string) => void;
	}

	export interface FilterBarOption {
		value: string;
		label: string;
	}

	export interface FilterBarField {
		key: string;
		label: string;
		type: FilterBarFieldType;
		/** Required for `select` / `multi-select`. */
		options?: FilterBarOption[];
		/** Optional placeholder for `text` fields. */
		placeholder?: string;
		/** `text`: the most characters Go takes; longer stays in the field, says why and is not written */
		maxLength?: number;
		/** `multi-select` with no fixed options: typed values become chips (places: city, district, pincode) */
		freeEntry?: boolean;
		/** `number`: the bounds of the one whole number (a positive integer unless `min` says otherwise) */
		min?: number;
		max?: number;
		/** `date-range`: named periods beside the calendar */
		presets?: readonly PeriodPresetKey[];
		/** `date-range`: the two URL keys where Go names them differently (default `{key}_from` / `{key}_to`) */
		urlKeys?: { from: string; to: string };
		/** `member`: the feature's field, rendered from the bar's `pageFilters` (never the URL) */
		member?: { component: Component<MemberFieldProps>; multiple: boolean };
	}

	/** A paise amount in the URL: a whole number from 0. */
	const isPaise = (value: string): boolean =>
		/^\d+$/.test(value) && Number.isSafeInteger(Number(value));

	/** A free-entry value: any text with something in it. */
	const isEntry = (value: string): boolean => value.trim() !== '' && value.length <= 100;

	/** The two URL keys a `date-range` field writes: the chips read the same ones. */
	export const rangeKeys = (field: FilterBarField) =>
		field.urlKeys ?? { from: `${field.key}_from`, to: `${field.key}_to` };

	/**
	 * What the URL may hold for these fields: a listed option, a real calendar date, `true`, whole paise from 0 for an
	 * amount (`{key}_min`, `{key}_max`), a whole number in range, any typed text for a free-entry field. Pass it to
	 * `createUrlFilters(schema, { accept: filterAccept(fields) })`: a hand-edited `?status=bogus` or
	 * `?placed_from=notadate` is then read as absent, so it is never shown and never sent to the API.
	 */
	export function filterAccept(
		fields: FilterBarField[]
	): Record<string, (value: string) => boolean> {
		const accept: Record<string, (value: string) => boolean> = {};
		// two bars of one page may share a key (the orders and the quotations status): a value either takes is kept
		const add = (key: string, test: (value: string) => boolean) => {
			const before = accept[key];
			accept[key] = before ? (value) => before(value) || test(value) : test;
		};
		for (const field of fields) {
			if (field.type === 'date-range') {
				add(rangeKeys(field).from, isDateOnly);
				add(rangeKeys(field).to, isDateOnly);
			} else if (field.type === 'amount-range') {
				add(`${field.key}_min`, isPaise);
				add(`${field.key}_max`, isPaise);
			} else if (field.type === 'number') {
				const min = field.min ?? 1;
				const max = field.max ?? Number.MAX_SAFE_INTEGER;
				add(
					field.key,
					(value) => /^\d+$/.test(value) && Number(value) >= min && Number(value) <= max
				);
			} else if (field.type === 'date') {
				add(field.key, isDateOnly);
			} else if (field.type === 'text' && field.maxLength !== undefined) {
				const max = field.maxLength;
				add(field.key, (value) => value.length <= max);
			} else if (field.type === 'multi-select' && field.freeEntry) {
				add(field.key, isEntry);
			} else if ((field.type === 'select' || field.type === 'multi-select') && field.options) {
				const values = new Set(field.options.map((o) => o.value));
				add(field.key, (value) => values.has(value));
			} else if (field.type === 'boolean') {
				add(field.key, (value) => value === 'true');
			}
		}
		return accept;
	}
</script>

<script
	lang="ts"
	generics="TFilters extends import('#lib/hooks/use-url-filters.svelte.ts').UrlFiltersBase"
>
	import { _ } from 'svelte-i18n';
	import { LIST_FILTER_MAX_VALUES, type UrlFilters } from '#lib/hooks/use-url-filters.svelte.ts';
	import type { PageFilters, PageFiltersBase } from '#lib/hooks/use-page-filters.svelte.ts';
	import Select from '#lib/components/form/Select.svelte';
	import NumberInput from '#lib/components/form/NumberInput.svelte';
	import TagInput from '#lib/components/form/TagInput.svelte';
	import DatePicker from '#lib/components/form/DatePicker.svelte';
	import TextField from '#lib/components/form/TextField.svelte';
	import DateRangePicker from '#lib/components/form/DateRangePicker.svelte';
	import { fieldControlClass } from '#lib/components/form/field-control.ts';
	import { Button } from '#lib/components/ui/button/index.ts';
	import { Checkbox, checkboxBox } from '#lib/components/ui/checkbox/index.ts';
	import * as Command from '#lib/components/ui/command/index.ts';
	import * as Popover from '#lib/components/ui/popover/index.ts';
	import { Check, ChevronDown, ChevronUp, Icon } from '#lib/icons/index.ts';
	import { Label } from '#lib/components/ui/label/index.ts';
	import { cn } from '#lib/utils/cn.ts';
	import { paiseToRupees, rupeesToPaise } from '#lib/utils/money.ts';

	/**
	 * FilterBar — collapsible grid of filter controls wired to a `UrlFilters` instance; the URL stays
	 * the single source of truth, so every change is one `urlFilters` call.
	 *
	 * - `select`: the labelled native `Select` field.
	 * - `multi-select`: a popover with a filterable checklist (`Popover` + `Command`). The trigger is
	 *   named after the field and says how many are chosen; an option is a `role="option"` row that
	 *   toggles and keeps the list open, so several can be picked in a row. `aria-selected` is the
	 *   CHOSEN state (the highlighted option is the `aria-activedescendant` of the input); a value that
	 *   is no option is not counted and is dropped on the next pick. At 25 chosen (Go's cap, `too_many_values`) the
	 *   unchosen options are disabled and the list says so.
	 * - `date-range`: `DateRangePicker` (typed or picked); the URL keys are `{key}_from` and `{key}_to` (or
	 *   the field's `urlKeys`), written together in ONE navigation. A URL value that is no calendar date is not handed to the picker.
	 * - `text`: `TextField` (over `maxLength` it says so and is not written). `boolean`: a checkbox.
	 * - `amount-range`: two rupee fields ("Amount from", "Amount to"); the URL keys `{key}_min` and `{key}_max` hold
	 *   whole paise (Go's `<f>_min`, `<f>_max`). Each bound is the other's limit: an end below the start stays in
	 *   its field, says why and is not written (Go's `invalid_<f>_range`).
	 * - `number`: one whole number within `min`/`max` ("expiring within N days"); a number out of range stays in the
	 *   field, says why, and is never written.
	 * - `date`: one day (`DatePicker`), `YYYY-MM-DD` in the URL ("not contacted since").
	 * - `multi-select` with `freeEntry`: typed values (`TagInput`), each a repeated URL value and a chip; the 26th
	 *   stays in the field and says why.
	 * - `member`: the feature's injected field over `pageFilters` (page state; never the URL, CLAUDE.md rule 10).
	 */

	type Props = {
		fields: FilterBarField[];
		/** the URL filters every field but a `member` one writes (a bar of member fields only has none) */
		urlFilters?: UrlFilters<TFilters>;
		/** the page-state filters the `member` fields write */
		pageFilters?: PageFilters<PageFiltersBase>;
		/** Externally controlled open/close state. */
		open?: boolean;
		class?: string;
	};

	let {
		fields,
		urlFilters,
		pageFilters,
		open = $bindable(false),
		class: className = ''
	}: Props = $props();

	type Key = keyof TFilters & string;
	type Value = TFilters[Key];

	function valueOf(key: string): string {
		const v = urlFilters?.filters[key as keyof TFilters];
		return typeof v === 'string' ? v : '';
	}

	/** The chosen values that are options of the field: an unknown value in the URL is not a choice. */
	function multiValueOf(field: FilterBarField): string[] {
		const v = urlFilters?.filters[field.key as keyof TFilters];
		const known = new Set((field.options ?? []).map((o) => o.value));
		return Array.isArray(v) ? v.filter((value) => known.has(value)) : [];
	}

	function setScalar(key: string, value: string) {
		urlFilters?.setFilter(key as Key, value as Value);
	}

	function setText(field: FilterBarField, value: string) {
		if (field.maxLength !== undefined && value.length > field.maxLength) return;
		setScalar(field.key, value);
	}

	function toggleMulti(field: FilterBarField, value: string) {
		const current = multiValueOf(field);
		const chosen = current.includes(value);
		if (!chosen && current.length >= LIST_FILTER_MAX_VALUES) return;
		const next = chosen ? current.filter((v) => v !== value) : [...current, value];
		urlFilters?.setFilter(field.key as Key, next as unknown as Value);
	}

	function setRange(field: FilterBarField, range: { start: string; end: string }) {
		const { from, to } = rangeKeys(field);
		urlFilters?.setMany({ [from]: range.start, [to]: range.end } as Partial<TFilters>);
	}

	// A URL value that is no calendar date (`notadate`, `2026-02-30`) is no date for the picker either.
	const dateOf = (key: string): string => {
		const v = valueOf(key);
		return isDateOnly(v) ? v : '';
	};
	function rangeOf(field: FilterBarField): { start: string; end: string } {
		const { from, to } = rangeKeys(field);
		return { start: dateOf(from), end: dateOf(to) };
	}

	// an amount bound: whole paise in the URL, rupees in the field
	function rupeesOf(key: string): number | null {
		const v = valueOf(key);
		return isPaise(v) ? paiseToRupees(Number(v)) : null;
	}
	function setRupees(key: string, rupees: number | null) {
		urlFilters?.setFilter(
			key as Key,
			(rupees === null ? undefined : String(rupeesToPaise(rupees))) as Value
		);
	}

	function numberOf(field: FilterBarField): number | null {
		const v = valueOf(field.key);
		return /^\d+$/.test(v) ? Number(v) : null;
	}

	function entriesOf(key: string): string[] {
		const v = urlFilters?.filters[key as keyof TFilters];
		return Array.isArray(v) ? v : [];
	}

	function membersOf(key: string): string[] {
		const v = pageFilters?.values[key];
		return Array.isArray(v) ? v : v ? [v] : [];
	}
	function setMembers(field: FilterBarField, ids: string[]) {
		if (!pageFilters) return;
		// one member is a string key, several an array (the page filters' schema says which)
		pageFilters.set(field.key, field.member?.multiple ? ids : ids.at(-1));
	}
</script>

{#snippet multiSelect(field: FilterBarField)}
	{@const chosen = multiValueOf(field)}
	{@const full = chosen.length >= LIST_FILTER_MAX_VALUES}
	<div class="stack stack-tight">
		<span class="label text-foreground" id="filterbar-{field.key}-label">{field.label}</span>
		<Popover.Root>
			<Popover.Trigger
				id="filterbar-{field.key}"
				aria-labelledby="filterbar-{field.key}-label filterbar-{field.key}"
				class={cn(fieldControlClass, 'justify-between gap-2 text-start')}
			>
				<span class="truncate">
					{chosen.length > 0
						? $_('dataList.filterCount', { values: { count: chosen.length } })
						: $_('common.filter.any')}
				</span>
				<Icon icon={ChevronDown} size="sm" class="text-muted-foreground shrink-0" />
			</Popover.Trigger>
			<Popover.Content align="start" class="w-(--bits-popover-anchor-width) min-w-56 gap-0 p-0">
				<Command.Root class="p-1">
					<Command.Input
						aria-label={$_('form.combobox.filter')}
						placeholder={$_('form.combobox.search')}
					/>
					<Command.List aria-label={field.label} aria-multiselectable="true">
						<Command.Empty>{$_('form.combobox.empty')}</Command.Empty>
						{#each field.options ?? [] as opt (opt.value)}
							{@const on = chosen.includes(opt.value)}
							<Command.Item
								value={opt.value}
								disabled={full && !on}
								keywords={[opt.label]}
								onSelect={() => toggleMulti(field, opt.value)}
							>
								<!-- bits-ui writes aria-selected for the HIGHLIGHTED item; in a checklist it must say CHOSEN. -->
								<!-- The box is the checkbox's own recipe (`checkboxBox`, shared with ui/checkbox). -->
								{#snippet child({ props })}
									<div {...props} aria-selected={on}>
										<span class={checkboxBox} data-checked={on ? '' : undefined} aria-hidden="true">
											{#if on}<Icon icon={Check} size="xs" />{/if}
										</span>
										<span>{opt.label}</span>
									</div>
								{/snippet}
							</Command.Item>
						{/each}
					</Command.List>
					{#if full}
						<p class="caption text-muted-foreground px-2 py-1.5">
							{$_('dataList.filterLimit', { values: { max: LIST_FILTER_MAX_VALUES } })}
						</p>
					{/if}
				</Command.Root>
			</Popover.Content>
		</Popover.Root>
	</div>
{/snippet}

{#if open}
	<div class={cn('border-border bg-card stack stack-tight rounded-md border p-4', className)}>
		<div class="grid grid-cols-[repeat(auto-fill,minmax(min(100%,13rem),1fr))] gap-4">
			{#each fields as field (field.key)}
				{#if field.type === 'select' && field.options}
					<Select
						label={field.label}
						value={valueOf(field.key)}
						options={[{ value: '', label: $_('common.filter.any') }, ...field.options]}
						onchange={(e) => setScalar(field.key, (e.currentTarget as HTMLSelectElement).value)}
					/>
				{:else if field.type === 'multi-select' && field.options && !field.freeEntry}
					{@render multiSelect(field)}
				{:else if field.type === 'text'}
					<TextField
						label={field.label}
						value={valueOf(field.key)}
						placeholder={field.placeholder}
						maxlength={field.maxLength}
						oninput={(e) => setText(field, (e.currentTarget as HTMLInputElement).value)}
					/>
				{:else if field.type === 'date-range'}
					<DateRangePicker
						label={field.label}
						valueString={rangeOf(field)}
						onValueStringChange={(v) => setRange(field, v)}
						presets={field.presets}
					/>
				{:else if field.type === 'amount-range'}
					<div class="grid grid-cols-2 gap-2">
						<NumberInput
							label={$_('common.filter.from', { values: { label: field.label } })}
							prefix="₹"
							min={0}
							max={rupeesOf(`${field.key}_max`) ?? undefined}
							precision={2}
							bind:value={
								() => rupeesOf(`${field.key}_min`), (v) => setRupees(`${field.key}_min`, v)
							}
						/>
						<NumberInput
							label={$_('common.filter.to', { values: { label: field.label } })}
							prefix="₹"
							min={rupeesOf(`${field.key}_min`) ?? 0}
							precision={2}
							bind:value={
								() => rupeesOf(`${field.key}_max`), (v) => setRupees(`${field.key}_max`, v)
							}
						/>
					</div>
				{:else if field.type === 'number'}
					<NumberInput
						label={field.label}
						min={field.min ?? 1}
						max={field.max}
						bind:value={
							() => numberOf(field), (v) => setScalar(field.key, v === null ? '' : String(v))
						}
					/>
				{:else if field.type === 'date'}
					<DatePicker
						label={field.label}
						valueString={dateOf(field.key)}
						onValueStringChange={(v) => setScalar(field.key, v)}
					/>
				{:else if field.type === 'multi-select' && field.freeEntry}
					<TagInput
						label={field.label}
						placeholder={field.placeholder}
						maxTags={LIST_FILTER_MAX_VALUES}
						bind:value={
							() => entriesOf(field.key), (v) => urlFilters?.setFilter(field.key as Key, v as Value)
						}
					/>
				{:else if field.type === 'member' && field.member && pageFilters}
					{@const MemberField = field.member.component}
					<MemberField
						label={field.label}
						multiple={field.member.multiple}
						value={membersOf(field.key)}
						onValueChange={(ids) => setMembers(field, ids)}
						onName={(id, name) => pageFilters.name(id, name)}
					/>
				{:else if field.type === 'boolean'}
					<div class="flex items-center gap-2">
						<Checkbox
							id="filterbar-{field.key}"
							checked={valueOf(field.key) === 'true'}
							onCheckedChange={(checked) => setScalar(field.key, checked ? 'true' : '')}
						/>
						<Label for="filterbar-{field.key}">{field.label}</Label>
					</div>
				{/if}
			{/each}
		</div>

		<div class="cluster cluster-spread pt-2">
			<Button variant="ghost" size="sm" onclick={() => (open = false)}>
				<Icon icon={ChevronUp} size="xs" />
				{$_('dataList.hideFilters')}
			</Button>
			<Button
				variant="ghost"
				size="sm"
				onclick={() => {
					urlFilters?.clearAll();
					pageFilters?.clearAll();
				}}
			>
				{$_('dataList.resetFilters')}
			</Button>
		</div>
	</div>
{:else}
	<Button
		variant="ghost"
		size="sm"
		class={cn('self-start', className)}
		onclick={() => (open = true)}
	>
		<Icon icon={ChevronDown} size="xs" />
		{$_('dataList.showFilters')}
	</Button>
{/if}
