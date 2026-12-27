<script lang="ts">
	/**
	 * MultiSelect: a labelled popover with a filterable checklist (`Popover` + `Command`), for a filter that takes
	 * several of a fixed set. The trigger is named after the field and says how many are chosen; an option is a
	 * `role="option"` row that toggles and keeps the list open, so several can be picked in a row. `aria-selected` is
	 * the CHOSEN state (the highlighted option is the `aria-activedescendant` of the input); a value that is no option
	 * is not counted and is dropped on the next pick. At `max` chosen (25, Go's cap, `too_many_values`) the unchosen
	 * options are disabled and the list says so.
	 */
	import { _ } from 'svelte-i18n';
	import { LIST_FILTER_MAX_VALUES } from '#lib/hooks/use-url-filters.svelte.ts';
	import { fieldControlClass } from './field-control.ts';
	import { checkboxBox } from '#lib/components/ui/checkbox/index.ts';
	import * as Command from '#lib/components/ui/command/index.ts';
	import * as Popover from '#lib/components/ui/popover/index.ts';
	import { Check, ChevronDown, Icon } from '#lib/icons/index.ts';
	import { cn } from '#lib/utils/cn.ts';

	type Props = {
		label: string;
		options: ReadonlyArray<{ value: string; label: string }>;
		value: ReadonlyArray<string>;
		onValueChange: (value: string[]) => void;
		max?: number;
		id?: string;
	};
	let { label, options, value, onValueChange, max = LIST_FILTER_MAX_VALUES, id }: Props = $props();

	const uid = $props.id();
	const fieldId = $derived(id ?? `multi-${uid}`);
	const chosen = $derived(value.filter((v) => options.some((o) => o.value === v)));
	const full = $derived(chosen.length >= max);

	function toggle(option: string) {
		if (chosen.includes(option)) onValueChange(chosen.filter((v) => v !== option));
		else if (!full) onValueChange([...chosen, option]);
	}
</script>

<div class="stack stack-tight">
	<span class="label text-foreground" id="{fieldId}-label">{label}</span>
	<Popover.Root>
		<Popover.Trigger
			id={fieldId}
			aria-labelledby="{fieldId}-label {fieldId}"
			class={cn(fieldControlClass, 'justify-between gap-2 text-start')}
		>
			<span class="truncate">
				{chosen.length > 0
					? $_('dataList.filterCount', { values: { count: chosen.length } })
					: $_('common.filter.any')}
			</span>
			<Icon icon={ChevronDown} size="sm" class="text-muted-foreground shrink-0" />
		</Popover.Trigger>
		<Popover.Content
			align="start"
			aria-label={label}
			class="w-(--bits-popover-anchor-width) min-w-56 gap-0 p-0"
		>
			<Command.Root class="p-1">
				<Command.Input
					aria-label={$_('form.combobox.filter')}
					placeholder={$_('form.combobox.search')}
				/>
				<Command.List aria-label={label} aria-multiselectable="true">
					<Command.Empty>{$_('form.combobox.empty')}</Command.Empty>
					{#each options as opt (opt.value)}
						{@const on = chosen.includes(opt.value)}
						<Command.Item
							value={opt.value}
							disabled={full && !on}
							keywords={[opt.label]}
							onSelect={() => toggle(opt.value)}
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
						{$_('dataList.filterLimit', { values: { max } })}
					</p>
				{/if}
			</Command.Root>
		</Popover.Content>
	</Popover.Root>
</div>
