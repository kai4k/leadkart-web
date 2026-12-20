<script lang="ts">
	/**
	 * Every form field in its three states (normal, invalid, disabled), with static demo content.
	 * Dev-only (the `(dev)` route group, English like the rest of the styleguide): no API calls.
	 * Used to LOOK at the fields in light/dark and every primary colour, and by the axe gate.
	 */
	import { CalendarDate } from '@internationalized/date';
	import {
		Combobox,
		DatePicker,
		DateRangePicker,
		NumberInput,
		RadioGroup,
		RadioItem,
		Select,
		TagInput,
		TextareaField,
		TextField,
		type DateRange,
		type LineColumn
	} from '#lib/components/form/index.ts';
	import PickList from '#lib/components/form/PickList.svelte';
	import LineAdder from '#lib/components/form/LineAdder.svelte';
	import LineItemsEditor from '#lib/components/form/LineItemsEditor.svelte';
	import PasswordField from '#lib/components/form/PasswordField.svelte';
	import MoneyChoiceFields from '#lib/components/form/MoneyChoiceFields.svelte';
	import PaymentFields from '#lib/components/form/PaymentFields.svelte';
	import RefundFields from '#lib/components/form/RefundFields.svelte';
	import TimeField from '#lib/components/form/TimeField.svelte';
	import Switch from '#lib/components/form/Switch.svelte';
	import TypeaheadField from '#lib/components/form/TypeaheadField.svelte';
	// one-reader pieces: imported by their files, not the barrel (component-barrels-one-reader.test.ts)
	import CheckboxGroup from '#lib/components/form/CheckboxGroup.svelte';
	import FileDropZone from '#lib/components/form/FileDropZone.svelte';
	import ImageField from '#lib/components/form/ImageField.svelte';
	import MoneyCell from '#lib/components/data/MoneyCell.svelte';
	import * as Field from '#lib/components/ui/field/index.ts';
	import { Checkbox } from '#lib/components/ui/checkbox/index.ts';
	import * as ToggleGroup from '#lib/components/ui/toggle-group/index.ts';
	import CatalogueSection, { row } from './CatalogueSection.svelte';

	const states = ['normal', 'invalid', 'disabled'] as const;
	type State = (typeof states)[number];
	const err = (s: State, message = 'This value is not valid.') =>
		s === 'invalid' ? message : null;

	const selectOptions = [
		{ value: 'new', label: 'New' },
		{ value: 'contacted', label: 'Contacted' },
		{ value: 'won', label: 'Won' }
	];
	const companyOptions = [
		{ id: 'acme', label: 'Acme Pharma', meta: 'Owner' },
		{ id: 'beta', label: 'Beta Labs', meta: 'Sales executive' },
		{ id: 'cura', label: 'Cura Remedies', aside: '₹ 12,500' }
	];
	let picked = $state<Record<State, string[]>>({
		normal: ['acme', 'beta'],
		invalid: [],
		disabled: ['acme']
	});

	const comboOptions = [
		{ value: 'asha', label: 'Asha Verma', description: 'Sales manager' },
		{ value: 'ravi', label: 'Ravi Nair', description: 'Sales executive' },
		{ value: 'meera', label: 'Meera Iyer', description: 'Team lead' },
		{ value: 'old', label: 'Former member', disabled: true }
	];

	interface DemoLine extends Record<string, unknown> {
		label: string;
		qty: number;
		rate: number;
		batch: string;
	}
	const LINE_COLUMNS: LineColumn<DemoLine>[] = [
		{ key: 'qty', label: 'Quantity', kind: 'integer', min: 1 },
		{ key: 'rate', label: 'Rate per unit', kind: 'money' },
		{ key: 'batch', label: 'Batch', kind: 'text', optional: true }
	];
	const demoLine = (): DemoLine[] => [
		{ label: 'Paracetamol 500 mg', qty: 100, rate: 12.5, batch: 'PB-2271' }
	];
	let lineSets = $state<Record<State, DemoLine[]>>({
		normal: demoLine(),
		invalid: [],
		disabled: demoLine()
	});

	let payments = $state<Record<State, { method: string; reference: string }>>({
		normal: { method: 'upi', reference: 'UTR 4021' },
		invalid: { method: '', reference: '' },
		disabled: { method: 'cash', reference: '' }
	});

	let refund = $state({ money: '', method: 'neft', reference: '', day: '2026-12-01' });
	let text = $state({ normal: 'Acme Pharma', invalid: 'Acme', disabled: 'Acme Pharma' });
	let password = $state({ normal: 'correct-horse', invalid: 'short', disabled: 'correct-horse' });
	let numbers = $state<Record<State, number | null>>({ normal: 12, invalid: -3, disabled: 12 });
	let notes = $state({
		normal: 'Call back on Monday.',
		invalid: '',
		disabled: 'Call back on Monday.'
	});
	let selects = $state({ normal: 'contacted', invalid: '', disabled: 'won' });
	let switches = $state({ normal: true, disabled: true });
	let radios = $state({ normal: 'email', invalid: '', disabled: 'email' });
	let checks = $state({ normal: true, invalid: false, disabled: true });
	let segment = $state('week');
	let times = $state({ normal: '10:30', invalid: '' });
	let combos = $state<Record<State, string | null>>({
		normal: 'ravi',
		invalid: null,
		disabled: 'asha'
	});
	let dates = $state<Record<State, CalendarDate | undefined>>({
		normal: new CalendarDate(2026, 11, 20),
		invalid: undefined,
		disabled: new CalendarDate(2026, 11, 20)
	});
	let ranges = $state<Record<State, DateRange>>({
		normal: { start: new CalendarDate(2026, 11, 18), end: new CalendarDate(2026, 11, 24) },
		invalid: { start: undefined, end: undefined },
		disabled: { start: new CalendarDate(2026, 11, 18), end: new CalendarDate(2026, 11, 24) }
	});
	let tags = $state<Record<State, string[]>>({
		normal: ['gold', 'north'],
		invalid: ['x'],
		disabled: ['gold', 'north']
	});
	let files = $state<Record<State, File | File[] | null>>({
		normal: null,
		invalid: null,
		disabled: null
	});
</script>

<CatalogueSection id="fields" title="Fields" panel>
	<p class="body-base text-muted-foreground">
		Each field in its normal, invalid and disabled state. Static demo content, no API calls.
	</p>

	{@render row('TextField (hint and error)')}
	<div class="grid gap-6 md:grid-cols-3">
		{#each states as s (s)}
			<TextField
				label="Company name"
				hint="As on the GST certificate."
				error={err(s, 'Enter the registered name.')}
				disabled={s === 'disabled'}
				bind:value={text[s]}
			/>
		{/each}
	</div>

	{@render row('PasswordField')}
	<div class="grid gap-6 md:grid-cols-3">
		{#each states as s (s)}
			<PasswordField
				label="Password"
				hint="At least 8 characters."
				error={err(s, 'Use at least 8 characters.')}
				disabled={s === 'disabled'}
				bind:value={password[s]}
			/>
		{/each}
	</div>

	{@render row('NumberInput')}
	<div class="grid gap-6 md:grid-cols-3">
		{#each states as s (s)}
			<NumberInput
				label="Quantity"
				hint="Whole units."
				error={err(s, 'Must be zero or more.')}
				disabled={s === 'disabled'}
				min={0}
				bind:value={numbers[s]}
			/>
		{/each}
	</div>

	{@render row('MoneyCell (the editable money cell of a DataTable; integer paise)')}
	<div class="grid gap-6 md:grid-cols-3">
		{#each states as s (s)}
			<MoneyCell
				label="Asha Rao"
				value={s === 'normal' ? 6500000 : null}
				disabled={s === 'disabled'}
				onChange={() => {}}
			/>
		{/each}
	</div>

	{@render row('TextareaField')}
	<div class="grid gap-6 md:grid-cols-3">
		{#each states as s (s)}
			<TextareaField
				label="Notes"
				name="notes-{s}"
				hint="Visible to your team."
				maxlength={200}
				error={err(s, 'Add a note.')}
				disabled={s === 'disabled'}
				bind:value={notes[s]}
			/>
		{/each}
	</div>

	{@render row('Select (native)')}
	<div class="grid gap-6 md:grid-cols-3">
		{#each states as s (s)}
			<Select
				label="Status"
				hint="Where the lead is in the pipeline."
				placeholder="Choose a status"
				options={selectOptions}
				error={err(s, 'Choose a status.')}
				disabled={s === 'disabled'}
				bind:value={selects[s]}
			/>
		{/each}
	</div>

	{@render row('Switch', 'No error line: a switch is never invalid.')}
	<div class="grid gap-6 md:grid-cols-3">
		<Switch
			label="Email alerts"
			hint="Sent to the account address."
			bind:checked={switches.normal}
		/>
		<span aria-hidden="true"></span>
		<Switch
			label="Email alerts"
			hint="Sent to the account address."
			disabled
			bind:checked={switches.disabled}
		/>
	</div>

	{@render row('RadioGroup')}
	<div class="grid gap-6 md:grid-cols-3">
		{#each states as s (s)}
			<RadioGroup
				label="Contact by"
				hint="How we reach you."
				error={err(s, 'Choose one.')}
				disabled={s === 'disabled'}
				name="contact-{s}"
				bind:value={radios[s]}
			>
				<RadioItem value="email" label="Email" />
				<RadioItem value="phone" label="Phone" hint="Business hours only." />
				<RadioItem value="post" label="Post" disabled />
			</RadioGroup>
		{/each}
	</div>

	{@render row('Segmented', 'The tray and the clay thumb (ui/segmented), here on a toggle group.')}
	<ToggleGroup.Root
		type="single"
		variant="segmented"
		bind:value={segment}
		aria-label="Segmented demo"
		data-testid="segmented-demo"
	>
		<ToggleGroup.Item value="day">Day</ToggleGroup.Item>
		<ToggleGroup.Item value="week">Week</ToggleGroup.Item>
		<ToggleGroup.Item value="month">Month</ToggleGroup.Item>
	</ToggleGroup.Root>

	{@render row('Checkbox', 'Composed from ui/checkbox and the field anatomy.')}
	<div class="grid gap-6 md:grid-cols-3">
		{#each states as s (s)}
			<Field.Field orientation="horizontal" data-invalid={s === 'invalid' ? true : undefined}>
				<Checkbox
					id="check-{s}"
					aria-invalid={s === 'invalid' ? 'true' : undefined}
					disabled={s === 'disabled'}
					bind:checked={checks[s]}
				/>
				<Field.Content>
					<Field.Label for="check-{s}">I accept the terms</Field.Label>
					{#if s === 'invalid'}
						<Field.Error>You must accept to continue.</Field.Error>
					{:else}
						<Field.Description>Required to place the order.</Field.Description>
					{/if}
				</Field.Content>
			</Field.Field>
		{/each}
	</div>

	{@render row(
		'CheckboxGroup',
		'Pick any number: a legend, a hint, one checkbox per option with an optional secondary line and trailing figure.'
	)}
	<div class="grid gap-6 md:grid-cols-3">
		{#each states as s (s)}
			<CheckboxGroup
				label="Companies"
				hint="The change applies to the ticked companies only."
				options={companyOptions}
				error={err(s, 'Tick at least one company.')}
				disabled={s === 'disabled'}
				bind:value={picked[s]}
			/>
		{/each}
	</div>

	{@render row('Combobox', 'Open it to see the popover and the filter.')}
	<div class="grid gap-6 md:grid-cols-3">
		{#each states as s (s)}
			<Combobox
				label="Assign to"
				hint="Who owns the lead."
				options={comboOptions}
				error={err(s, 'Pick an owner.')}
				disabled={s === 'disabled'}
				bind:value={combos[s]}
			/>
		{/each}
	</div>

	{@render row(
		'DatePicker',
		'Type day / month / year (en-IN) or open the calendar (the button, or Alt+ArrowDown on a segment). The value is a calendar date; the wire format is ISO YYYY-MM-DD. What you type stays as typed: 31 / 02 / 2026 is an error ("This date does not exist") and a half-typed year is not a value; neither is ever turned into another date.'
	)}
	<div class="grid gap-6 md:grid-cols-3">
		{#each states as s (s)}
			<DatePicker
				label="Follow-up date"
				hint="Reminder is sent that morning."
				error={err(s, 'Pick a date.')}
				disabled={s === 'disabled'}
				bind:value={dates[s]}
			/>
		{/each}
	</div>

	{@render row(
		'TimeField',
		'A half hour of the working day, picked from a list; the value is HH:MM.'
	)}
	<div class="grid gap-6 md:grid-cols-3">
		{#each ['normal', 'invalid'] as const as s (s)}
			<TimeField
				label="Call back from"
				error={err(s, 'Pick a time.') ?? undefined}
				bind:value={times[s]}
			/>
		{/each}
	</div>

	{@render row(
		'DateRangePicker',
		'Two typed groups, start and end, and one range calendar; an end before the start is invalid, and an impossible date is an error on its own side.'
	)}
	<div class="grid gap-6 md:grid-cols-3">
		{#each states as s (s)}
			<DateRangePicker
				label="Period"
				hint="Inclusive of both days."
				error={err(s, 'Pick a start and an end.')}
				disabled={s === 'disabled'}
				presets={['this-month', 'last-month', 'this-quarter', 'this-fy']}
				bind:value={ranges[s]}
			/>
		{/each}
	</div>

	{@render row('TagInput')}
	<div class="grid gap-6 md:grid-cols-3">
		{#each states as s (s)}
			<TagInput
				label="Tags"
				hint="Press Enter or comma to add."
				suggestions={['gold', 'north', 'retail']}
				error={err(s, 'Add at least two tags.')}
				disabled={s === 'disabled'}
				bind:value={tags[s]}
			/>
		{/each}
	</div>

	{@render row('PickList', 'Several choices from a searchable list, each with its own Remove.')}
	<div class="grid gap-6 md:grid-cols-3">
		{#each states as s (s)}
			<PickList
				label="Companies"
				name="styleguide-picks-{s}"
				options={companyOptions.map((c) => ({ value: c.id, label: c.label }))}
				value={picked[s]}
				onValueChange={(next) => (picked[s] = next)}
				labelOf={(id) => companyOptions.find((c) => c.id === id)?.label ?? id}
				error={err(s, 'Pick at least one company.')}
				disabled={s === 'disabled'}
			/>
		{/each}
	</div>

	{@render row(
		'LineItemsEditor and LineAdder',
		"A tray per line; the list's error under the lines, a line's on that line. LineAdder: choose, then Add."
	)}
	<div class="grid gap-6 md:grid-cols-3">
		{#each states as s (s)}
			<LineItemsEditor
				bind:lines={lineSets[s]}
				columns={LINE_COLUMNS}
				label="Order lines ({s})"
				name="lines"
				title={(l) => l.label}
				sub={(l) => `Batch ${l.batch}`}
				removable={s !== 'disabled'}
				errors={{ lines: err(s, 'Add at least one line.') ?? undefined }}
				testId="styleguide-lines-{s}"
			>
				{#snippet adder()}
					<LineAdder
						label="Add a line"
						placeholder="Choose a line"
						options={selectOptions}
						disabled={s === 'disabled'}
						onAdd={() => (lineSets[s] = [...lineSets[s], ...demoLine()])}
					/>
				{/snippet}
			</LineItemsEditor>
		{/each}
	</div>

	{@render row(
		'TypeaheadField',
		'A type-to-find Combobox over a createTypeahead picker, with the line that says the search failed.'
	)}
	<div class="grid gap-6 md:grid-cols-3">
		{#each states as s (s)}
			<TypeaheadField
				picker={{
					options: comboOptions,
					loading: false,
					failed: s === 'invalid',
					emptyState: 'No match',
					setQuery: () => {}
				}}
				label="Add a person"
				placeholder="Type a name"
				onPick={() => {}}
			/>
		{/each}
	</div>

	{@render row(
		'PaymentFields',
		'How a payment was made and its reference: the group every payment form shares.'
	)}
	<div class="grid gap-6 md:grid-cols-3">
		{#each states as s (s)}
			<div class="stack">
				<PaymentFields
					methods={['upi', 'neft', 'cheque', 'cash']}
					bind:method={payments[s].method}
					bind:reference={payments[s].reference}
					methodError={err(s, 'Choose a method.')}
				/>
			</div>
		{/each}
	</div>

	{@render row(
		'RefundFields',
		'How money is paid back: the method, its reference and the day (a receipt, an order, or inside a cancel).'
	)}
	<div class="stack">
		<RefundFields
			bind:method={refund.method}
			bind:reference={refund.reference}
			bind:refundedOn={refund.day}
		/>
	</div>

	{@render row(
		'MoneyChoiceFields',
		'What a cancel does with the money it frees: only the choices Go offers, none preselected; a refund asks how and when.'
	)}
	<div class="stack">
		<MoneyChoiceFields
			heading="₹500.00 has come in for this order"
			options={[
				{ value: 'keep_as_advance', label: 'Keep it as an advance for the customer' },
				{ value: 'refund', label: 'Refund it now' }
			]}
			canRefund
			bind:money={refund.money}
			bind:method={refund.method}
			bind:reference={refund.reference}
			bind:refundedOn={refund.day}
		/>
	</div>

	{@render row('FileDropZone')}
	<div class="grid gap-6 md:grid-cols-3">
		{#each states as s (s)}
			<FileDropZone
				label="Attachment"
				hint="CSV up to 5 MB."
				accept=".csv"
				error={err(s, 'Choose a file.')}
				disabled={s === 'disabled'}
				bind:value={files[s]}
			/>
		{/each}
	</div>

	{@render row('ImageField')}
	<div class="grid gap-6 md:grid-cols-3">
		{#each states as s (s)}
			<ImageField
				label="Logo"
				hint="PNG or JPEG, at most 1 MB"
				value=""
				src={null}
				error={err(s, 'Choose a picture.')}
				disabled={s === 'disabled'}
				upload={async () => ''}
				onchange={() => {}}
			/>
		{/each}
	</div>
</CatalogueSection>
