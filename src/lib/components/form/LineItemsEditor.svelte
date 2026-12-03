<script lang="ts" module>
	export interface LineColumn<Line> {
		key: keyof Line & string;
		label: string;
		/** `percent`: a figure in percent with two decimals (a quote line's discount) */
		kind: 'integer' | 'money' | 'percent' | 'text' | 'date';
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
	import TextField from './TextField.svelte';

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
		 * The form field the lines are (`lines`, `allocations`): a refusal of the list as a whole, Go's code or a line it
		 * names, is then said here (`error`) and not only in the form's banner.
		 */
		name?: string;
		error?: string | null;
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
		error,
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
</script>

<fieldset
	class="stack min-w-0"
	{name}
	aria-label={label}
	aria-describedby={error ? errorId : undefined}
	data-testid={testId}
>
	{#if adder}{@render adder()}{/if}
	{#if error}<p id={errorId} class="text-destructive text-sm" role="alert">{error}</p>{/if}

	{#each lines as line, i (rowId(line))}
		<div
			class="material-tray rounded-control grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 p-3"
			data-testid="{testId}-row"
		>
			<div class="min-w-0">
				<p class="truncate text-sm font-medium">{title(line)}</p>
				{#if sub?.(line)}<p class="text-muted-foreground text-meta truncate">{sub(line)}</p>{/if}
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
			<div class={['col-span-2 grid gap-3', fieldsPerRow === 3 ? 'grid-cols-3' : 'grid-cols-2']}>
				{#each columns as col (col.key)}
					{#if col.when && !col.when(line)}
						<!-- the column does not apply to this line -->
					{:else if col.kind === 'integer' || col.kind === 'money' || col.kind === 'percent'}
						<NumberInput
							label={col.label}
							hint={col.hint}
							error={col.error?.(line)}
							prefix={col.kind === 'money' ? '₹' : undefined}
							suffix={col.kind === 'percent' ? '%' : undefined}
							precision={col.kind === 'integer' ? 0 : 2}
							min={col.min ?? 0}
							max={typeof col.max === 'function' ? col.max(line) : col.max}
							required={!col.optional && !col.zeroIsBlank}
							disabled={fixed(col, line)}
							bind:value={() => numberOf(col, line), (v) => set(i, col, v ?? blankOf(col))}
						/>
					{:else if col.kind === 'date'}
						<DatePicker
							label={col.label}
							hint={col.hint}
							error={col.error?.(line)}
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
							error={col.error?.(line)}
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
