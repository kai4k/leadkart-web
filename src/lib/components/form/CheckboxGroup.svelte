<!-- src/lib/components/form/CheckboxGroup.svelte -->
<!--
	CheckboxGroup — pick any number from a list: a fieldset named by its legend, described by the hint
	and the error, one `ui/checkbox` per option, each named by its own visible label (a real
	<label for=...>, the larger click target). The value is the picked option ids.

	An option may carry a secondary line (`meta`), a trailing figure (`aside`, e.g. an amount) and an
	`ariaLabel` when its visible label is not a full name on its own. `empty` renders in place of the
	list when there are no options; `children` renders under the list (a running total, a note).

	  <CheckboxGroup label="Companies" options={companies} bind:value={picked} error={form.errors.ids} />
-->
<script module lang="ts">
	/** One option of a {@link CheckboxGroup}. */
	export type CheckboxOption = {
		id: string;
		label: string;
		/** A secondary line under the label. */
		meta?: string;
		/** A trailing figure, aligned to the end of the row. */
		aside?: string;
		/** The checkbox's accessible name when the visible label is not enough on its own. */
		ariaLabel?: string;
	};
</script>

<script lang="ts">
	import type { Snippet } from 'svelte';
	import * as Field from '#lib/components/ui/field/index.ts';
	import { Checkbox } from '#lib/components/ui/checkbox/index.ts';
	import { cn } from '#lib/utils/cn.ts';

	type Props = {
		label: string;
		hint?: string;
		error?: string | null;
		options: readonly CheckboxOption[];
		value?: string[];
		onValueChange?: (value: string[]) => void;
		disabled?: boolean;
		testId?: string;
		class?: string;
		/** Shown in place of the list when there are no options. */
		empty?: Snippet;
		/** Shown under the list. */
		children?: Snippet;
	};

	let {
		label,
		hint,
		error,
		options,
		value = $bindable([]),
		onValueChange,
		disabled = false,
		testId,
		class: className = '',
		empty,
		children
	}: Props = $props();

	const uid = $props.id();
	const hintId = $derived(`checks-${uid}-hint`);
	const errorId = $derived(`checks-${uid}-error`);
	const describedBy = $derived(
		[error ? errorId : null, hint ? hintId : null].filter(Boolean).join(' ') || undefined
	);

	function toggle(id: string, on: boolean) {
		value = on ? [...value, id] : value.filter((v) => v !== id);
		onValueChange?.(value);
	}
</script>

<Field.Set
	class={cn('gap-2', className)}
	aria-invalid={error ? true : undefined}
	aria-describedby={describedBy}
	data-testid={testId}
>
	<Field.Legend variant="label">{label}</Field.Legend>
	{#if hint}
		<Field.Description id={hintId}>{hint}</Field.Description>
	{/if}
	{#each options as o (o.id)}
		<Field.Field orientation="horizontal" class="items-start gap-3">
			<Checkbox
				id={`checks-${uid}-${o.id}`}
				checked={value.includes(o.id)}
				onCheckedChange={(on) => toggle(o.id, on === true)}
				{disabled}
				aria-label={o.ariaLabel}
				aria-invalid={error ? 'true' : undefined}
			/>
			<Field.Content>
				<Field.Label for={`checks-${uid}-${o.id}`} class="font-normal">{o.label}</Field.Label>
				{#if o.meta}<span class="text-meta text-muted-foreground">{o.meta}</span>{/if}
			</Field.Content>
			{#if o.aside}<span class="tabular-nums">{o.aside}</span>{/if}
		</Field.Field>
	{:else}
		{@render empty?.()}
	{/each}
	{@render children?.()}
	{#if error}
		<Field.Error id={errorId}>{error}</Field.Error>
	{/if}
</Field.Set>
