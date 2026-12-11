<script lang="ts">
	/**
	 * EditableCell: in-place edit of one value inside a `DataTable` cell (the import wizard's Review step). The value
	 * shows as a ghost button named by the value it shows, then `label` ("asha@…, Edit email, row 17": the visible text
	 * is in the name, WCAG 2.5.3); it opens a popover (milk), named by `label`, holding the caller's
	 * `editor` and Save / Cancel. Enter saves, Escape cancels, and focus returns to the cell either way. The edit is a
	 * draft: cancelling, or the value changing underneath, never leaks into the next edit. `error` marks the cell
	 * `aria-invalid` in the `destructive` text token and is read by the cell's `aria-describedby`. `hint` (what was done
	 * with the value: an import's note) marks the cell with the info mark, describes it the same way when there is no
	 * error, and is said in the popover; a disabled cell, which never opens, shows it beside the value.
	 */
	import type { Snippet } from 'svelte';
	import { _ } from 'svelte-i18n';
	import { Button, buttonVariants } from '#lib/components/ui/button/index.ts';
	import * as Popover from '#lib/components/ui/popover/index.ts';
	import { cn } from '#lib/utils/cn.ts';
	import { Icon, Info } from '#lib/icons/index.ts';

	type Props = {
		/** what the cell is: "Edit email, row 17" (the cell's name after its value, and the popover's name) */
		label: string;
		value: string;
		error?: string | null;
		/** what was done with the value (an import's note); said after an error */
		hint?: string | null;
		onSave: (next: string) => void;
		/** the field; call `set` as the value changes */
		editor: Snippet<[{ value: string; set: (v: string) => void }]>;
		disabled?: boolean;
	};
	let {
		label,
		value,
		error = null,
		hint = null,
		onSave,
		editor,
		disabled = false
	}: Props = $props();

	const id = $props.id();
	let open = $state(false);
	let draft = $state('');

	function onOpenChange(next: boolean) {
		if (next) draft = value;
	}
	function save() {
		open = false;
		if (draft !== value) onSave(draft);
	}
	function onkeydown(event: KeyboardEvent) {
		// Enter saves from a field; on a button (Save, Cancel) it is that button's own press
		if (event.key !== 'Enter' || event.defaultPrevented) return;
		if (event.target instanceof HTMLButtonElement || event.target instanceof HTMLTextAreaElement)
			return;
		event.preventDefault();
		save();
	}
</script>

<Popover.Root bind:open {onOpenChange}>
	<Popover.Trigger
		{disabled}
		aria-invalid={error ? 'true' : undefined}
		aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
		data-slot="editable-cell"
		class={cn(
			buttonVariants({ variant: 'ghost', size: 'sm' }),
			'h-auto min-h-9 max-w-full justify-start px-2 py-1 text-start font-normal',
			error && 'text-destructive'
		)}
	>
		<span class="truncate">{value === '' ? '—' : value}</span>{#if hint && !error}<Icon
				icon={Info}
				size="xs"
				class="text-muted-foreground shrink-0"
			/>{/if}<span class="sr-only">, {label}</span>
	</Popover.Trigger>
	{#if error}
		<span id="{id}-error" class="sr-only">{error}</span>
	{:else if hint}
		<span id="{id}-hint" class={disabled ? 'text-meta text-muted-foreground' : 'sr-only'}>
			{hint}
		</span>
	{/if}
	<Popover.Content align="start" class="w-80" aria-label={label} {onkeydown}>
		{@render editor({ value: draft, set: (v) => (draft = v) })}
		{#if error}
			<p class="text-destructive text-meta">{error}</p>
		{/if}
		{#if hint}
			<p class="text-muted-foreground text-meta">{hint}</p>
		{/if}
		<div class="flex justify-end gap-2">
			<Popover.Close class={buttonVariants({ variant: 'ghost', size: 'sm' })}>
				{$_('common.cancel')}
			</Popover.Close>
			<Button size="sm" onclick={save}>{$_('common.save')}</Button>
		</div>
	</Popover.Content>
</Popover.Root>
