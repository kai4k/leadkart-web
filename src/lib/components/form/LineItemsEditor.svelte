<script lang="ts" module>
	export interface LineColumn<Line> {
		key: keyof Line & string;
		label: string;
		kind: 'integer' | 'money' | 'text' | 'date';
		min?: number;
		/** the most the field takes; a function when it depends on the line (the units a batch holds) */
		max?: number | ((line: Line) => number | undefined);
		/** a blank value is allowed (it is not marked required) */
		optional?: boolean;
		/** the field cannot be changed here (a figure the other document fixed) */
		readonly?: boolean;
		hint?: string;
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
		error?: string | null;
		/** what adds a line: a typeahead, a picker */
		adder?: Snippet;
		/** what follows the lines: the totals */
		summary?: Snippet;
		/** lines may be removed (default); a document built from another's lines keeps them and zeroes what is not wanted */
		removable?: boolean;
		testId?: string;
	};
	let {
		lines = $bindable(),
		columns,
		title,
		sub,
		label,
		error,
		adder,
		summary,
		removable = true,
		testId = 'line-items'
	}: Props = $props();

	function set(i: number, key: string, value: unknown) {
		lines[i][key as keyof L] = value as L[keyof L];
	}

	// a line keeps its inputs (and their state) when another line before it is removed: rows are keyed by the line's
	// own identity, not its position
	const ids = new WeakMap<object, number>();
	let nextId = 0;
	function rowId(line: L): number {
		let id = ids.get(line);
		if (id === undefined) ids.set(line, (id = nextId++));
		return id;
	}
</script>

<div class="stack" role="group" aria-label={label} data-testid={testId}>
	{#if adder}{@render adder()}{/if}
	{#if error}<p class="text-destructive text-sm" role="alert">{error}</p>{/if}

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
			<div class="col-span-2 grid grid-cols-2 gap-3">
				{#each columns as col (col.key)}
					{#if col.when && !col.when(line)}
						<!-- the column does not apply to this line -->
					{:else if col.kind === 'integer' || col.kind === 'money'}
						<NumberInput
							label={col.label}
							hint={col.hint}
							prefix={col.kind === 'money' ? '₹' : undefined}
							precision={col.kind === 'money' ? 2 : 0}
							min={col.min ?? 0}
							max={typeof col.max === 'function' ? col.max(line) : col.max}
							required={!col.optional}
							disabled={col.readonly}
							bind:value={
								() => (line[col.key] as number | null | undefined) ?? null,
								(v) => set(i, col.key, v ?? (col.optional ? undefined : 0))
							}
						/>
					{:else if col.kind === 'date'}
						<DatePicker
							label={col.label}
							hint={col.hint}
							required={!col.optional}
							readonly={col.readonly}
							bind:valueString={
								() => (line[col.key] as string | undefined) ?? '',
								(v) => set(i, col.key, v || undefined)
							}
						/>
					{:else}
						<TextField
							label={col.label}
							hint={col.hint}
							required={!col.optional}
							readonly={col.readonly}
							bind:value={
								() => (line[col.key] as string | undefined) ?? '', (v) => set(i, col.key, v)
							}
						/>
					{/if}
				{/each}
			</div>
		</div>
	{/each}

	{#if summary}{@render summary()}{/if}
</div>
