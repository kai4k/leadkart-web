<script lang="ts" module>
	export interface LineColumn<Line> {
		key: keyof Line & string;
		label: string;
		/** `percent`: a figure in percent with two decimals (a quote line's discount) */
		kind: 'integer' | 'money' | 'percent' | 'text' | 'date' | 'select';
		/** a select's choices; a function when they depend on the line */
		options?:
			| Array<{ value: string; label: string }>
			| ((line: Line) => Array<{ value: string; label: string }>);
		min?: number;
		/** the most the field takes; a function when it depends on the line (the units a batch holds) */
		max?: number | ((line: Line) => number | undefined);
		/** a blank value is allowed (it is not marked required) */
		optional?: boolean;
		/**
		 * A figure that is off until typed (a quote line's rate in place of its discount): zero shows blank, a blank is
		 * stored as zero, and the field is not marked required.
		 */
		zeroIsBlank?: boolean;
		/**
		 * The field cannot be changed here (a figure the other document fixed); a function when it depends on the line
		 * (a discount while a rate is typed).
		 */
		readonly?: boolean | ((line: Line) => boolean);
		hint?: string;
		/** the line's own error on this field (a discount above the caller's limit) */
		error?: (line: Line) => string | undefined;
		/** after the field is changed: settle the rest of the line (a typed rate clears the discount) */
		onChange?: (line: Line) => void;
		/** the column is shown for the lines it applies to (a batch has no meaning on a packing material) */
		when?: (line: Line) => boolean;
	}
</script>

<script lang="ts" generics="L extends Record<string, unknown>">
	/**
	 * LineItemsEditor: the lines of a document (a purchase order, a goods receipt, a bill, a return, a challan). Each line
	 * is a tray with its name, a remove button and a grid of fields; the columns say which fields a document's line has
	 * (a whole number, an amount in rupees, a text, a calendar date). What adds a line is the caller's: a typeahead, a
	 * picker over the lines another document left open. The caller owns the values (they are the form's own array, so
	 * validation and submit see them) and the money stays in rupees as typed; the form turns it into paise on submit.
	 *
	 * One piece for every document with lines: a second form with lines uses it, it is not copied.
	 */
	import type { Snippet } from 'svelte';
	import { _ } from 'svelte-i18n';
	import { Button } from '#lib/components/ui/button/index.ts';
	import { Icon, X } from '#lib/icons/index.ts';
	import DatePicker from './DatePicker.svelte';
	import NumberInput from './NumberInput.svelte';
	import Select from './Select.svelte';
	import TextField from './TextField.svelte';
	import { lineKey } from '#lib/utils/line-errors.ts';
	import { useShortcuts } from '#lib/hooks/use-shortcuts.svelte.ts';

	type Props = {
		lines: L[];
		columns: ReadonlyArray<LineColumn<L>>;
		/** what a line is called (its item) */
		title: (line: L) => string;
		/** the small line under the title */
		sub?: (line: L) => string | undefined;
		/** names the group of lines for assistive technology ("Order lines") */
		label: string;
		/**
		 * The form field the lines are (`lines`, `allocations`). With the form's `errors`, the list's own error is said
		 * under the lines and a line's error (`<name>.<index>`, `line-errors.ts`) on that line's first field; the list's
		 * error is not repeated when a line already says it. Neither falls to the form's banner.
		 */
		name?: string;
		errors?: Readonly<Record<string, string | undefined>>;
		/** what adds a line: a typeahead, a picker */
		adder?: Snippet;
		/** what follows the lines: the totals */
		summary?: Snippet;
		/** lines may be removed (default); a document built from another's lines keeps them and zeroes what is not wanted */
		removable?: boolean;
		/** the fields of a line laid out per row (two by default; a quote line with a typed rate has three) */
		fieldsPerRow?: 2 | 3;
		testId?: string;
	};
	let {
		lines = $bindable(),
		columns,
		title,
		sub,
		label,
		name,
		errors = {},
		adder,
		summary,
		removable = true,
		fieldsPerRow = 2,
		testId = 'line-items'
	}: Props = $props();

	function set(i: number, col: LineColumn<L>, value: unknown) {
		lines[i][col.key] = value as L[keyof L & string];
		col.onChange?.(lines[i]);
	}

	const fixed = (col: LineColumn<L>, line: L): boolean =>
		typeof col.readonly === 'function' ? col.readonly(line) : (col.readonly ?? false);

	/** A number field's value as shown, and what a blank stores. */
	function numberOf(col: LineColumn<L>, line: L): number | null {
		const v = (line[col.key] as number | null | undefined) ?? null;
		return col.zeroIsBlank && v === 0 ? null : v;
	}
	const blankOf = (col: LineColumn<L>) => (col.zeroIsBlank ? 0 : col.optional ? undefined : 0);

	// a line keeps its inputs (and their state) when another line before it is removed: rows are keyed by the line's
	// own identity, not its position
	const ids = new WeakMap<object, number>();
	let nextId = 0;
	function rowId(line: L): number {
		let id = ids.get(line);
		if (id === undefined) ids.set(line, (id = nextId++));
		return id;
	}

	const errorId = $props.id();
	const lineError = (i: number): string | undefined =>
		name === undefined ? undefined : errors[lineKey(name, i)];
	// the list's own error, unless a line already says it
	const listError = $derived.by(() => {
		const own = name === undefined ? undefined : errors[name];
		return own && !lines.some((_line, i) => lineError(i) === own) ? own : undefined;
	});
	/** The column a line's error is said on: its first field shown for that line. */
	const firstColumn = (line: L) => columns.find((c) => !c.when || c.when(line));
	const errorOf = (col: LineColumn<L>, line: L, i: number): string | undefined =>
		col.error?.(line) ?? (firstColumn(line) === col ? lineError(i) : undefined);

	// Enter walks the line fields like Tab (config/shortcuts.ts, 'forms'), never submitting half a document; after the
	// last field of the last line it goes to what adds a line (the caller's adder). A key a field already used (a
	// combobox choosing an option) or one still composing (IME input) is not the editor's
	useShortcuts(() => ['line-next']);
	let fieldset = $state<HTMLFieldSetElement | null>(null);
	const CELLS =
		'[data-part="line-fields"] input:not([disabled]):not([readonly]):not([type="hidden"])';
	function onkeydown(e: KeyboardEvent) {
		if (e.key !== 'Enter' || e.defaultPrevented || e.isComposing) return;
		if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
		const cells = [...(fieldset?.querySelectorAll<HTMLElement>(CELLS) ?? [])];
		const at = cells.indexOf(e.target as HTMLElement);
		if (at < 0) return;
		e.preventDefault();
		const next =
			cells[at + 1] ??
			fieldset?.querySelector<HTMLElement>('[data-part="line-adder"] :is(input, button)');
		next?.focus();
	}
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions (Enter from a line field moves to the next one) -->
<fieldset
	bind:this={fieldset}
	class="stack min-w-0"
	{onkeydown}
	{name}
	aria-describedby={listError ? errorId : undefined}
	data-testid={testId}
>
	<legend class="sr-only">{label}</legend>
	{#if adder}<div data-part="line-adder">{@render adder()}</div>{/if}
	{#if listError}<p id={errorId} class="text-destructive text-sm" role="alert">{listError}</p>{/if}

	{#each lines as line, i (rowId(line))}
		<div
			class="material-tray rounded-control grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 p-3"
			data-testid="{testId}-row"
		>
			<div class="min-w-0">
				<p class="truncate text-sm font-medium">{title(line)}</p>
				{#if sub?.(line)}
					<p class="text-muted-foreground text-meta truncate" title={sub(line)}>{sub(line)}</p>
				{/if}
			</div>
			{#if removable}
				<Button
					variant="ghost"
					size="sm"
					aria-label={$_('form.lineItems.remove', { values: { item: title(line) } })}
					onclick={() => (lines = lines.filter((_line, j) => j !== i))}
				>
					<Icon icon={X} size="xs" />
				</Button>
			{:else}
				<span></span>
			{/if}
			<div
				data-part="line-fields"
				class={['col-span-2 grid gap-3', fieldsPerRow === 3 ? 'grid-cols-3' : 'grid-cols-2']}
			>
				{#each columns as col (col.key)}
					{#if col.when && !col.when(line)}
						<!-- the column does not apply to this line -->
					{:else if col.kind === 'integer' || col.kind === 'money' || col.kind === 'percent'}
						<NumberInput
							label={col.label}
							hint={col.hint}
							error={errorOf(col, line, i)}
							prefix={col.kind === 'money' ? '₹' : undefined}
							suffix={col.kind === 'percent' ? '%' : undefined}
							precision={col.kind === 'integer' ? 0 : 2}
							min={col.min ?? 0}
							max={typeof col.max === 'function' ? col.max(line) : col.max}
							required={!col.optional && !col.zeroIsBlank}
							disabled={fixed(col, line)}
							bind:value={() => numberOf(col, line), (v) => set(i, col, v ?? blankOf(col))}
						/>
					{:else if col.kind === 'select'}
						<Select
							label={col.label}
							hint={col.hint}
							error={errorOf(col, line, i)}
							required={!col.optional}
							options={(typeof col.options === 'function' ? col.options(line) : col.options) ?? []}
							bind:value={() => (line[col.key] as string | undefined) ?? '', (v) => set(i, col, v)}
						/>
					{:else if col.kind === 'date'}
						<DatePicker
							label={col.label}
							hint={col.hint}
							error={errorOf(col, line, i)}
							required={!col.optional}
							readonly={fixed(col, line)}
							bind:valueString={
								() => (line[col.key] as string | undefined) ?? '',
								(v) => set(i, col, v || undefined)
							}
						/>
					{:else}
						<TextField
							label={col.label}
							hint={col.hint}
							error={errorOf(col, line, i)}
							required={!col.optional}
							readonly={fixed(col, line)}
							bind:value={() => (line[col.key] as string | undefined) ?? '', (v) => set(i, col, v)}
						/>
					{/if}
				{/each}
			</div>
		</div>
	{/each}

	{#if summary}{@render summary()}{/if}
</fieldset>
