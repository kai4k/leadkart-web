<script lang="ts">
	/**
	 * One company setting, drawn by the kind Go gives it: a switch, a number (rupees and percent for the
	 * paise and basis points it travels as), a choice, a set of switches, a list of days or a short code.
	 * It only reads and writes the form; whether the caller may change it is `disabled`.
	 */
	import { untrack } from 'svelte';
	import { NumberInput, Select, TextField } from '#lib/components/form/index.ts';
	import Switch from '#lib/components/form/Switch.svelte';
	import type { SettingsForm } from '../settings-form.svelte.ts';
	import {
		formatIntList,
		fromWire,
		parseIntList,
		settingErrorCopy,
		toWire,
		type SettingField
	} from '../view-models';

	let { field, form, disabled }: { field: SettingField; form: SettingsForm; disabled: boolean } =
		$props();

	const key = $derived(field.option.key);
	const error = $derived(form.errors[key] ?? null);
	const current = $derived(form.value(key));
	const max = $derived(field.max ?? field.option.max);

	// a list of whole numbers is typed as text: the draft takes it once it reads as the list Go accepts
	const rule = $derived({
		min: field.option.min,
		max: field.option.max,
		maxItems: field.option.max_items
	});
	const listOf = (value: unknown): number[] => (Array.isArray(value) ? (value as number[]) : []);
	let text = $state(untrack(() => formatIntList(listOf(current))));
	let typedError = $state<string | null>(null);
	// the draft is the list, or the text typed that does not read as one (kept, so a save is refused, not trimmed)
	$effect.pre(() => {
		if (!Array.isArray(current)) return;
		const external = formatIntList(current as number[]);
		untrack(() => {
			const typed = parseIntList(text, rule);
			if (!typed.ok || formatIntList(typed.value) !== external) text = external;
		});
	});
	function typeList(next: string) {
		text = next;
		const typed = parseIntList(next, rule);
		typedError = typed.ok ? null : settingErrorCopy(typed.code);
		form.set(key, typed.ok ? typed.value : next);
	}

	const chosen = $derived(Array.isArray(current) ? (current as string[]) : []);
	function toggle(value: string, on: boolean) {
		form.set(key, on ? [...chosen, value] : chosen.filter((v) => v !== value));
	}
</script>

{#if field.option.kind === 'bool'}
	<Switch
		label={field.label}
		hint={field.hint}
		{error}
		{disabled}
		name={key}
		checked={current === true}
		onCheckedChange={(on) => form.set(key, on)}
	/>
{:else if field.option.kind === 'int'}
	<!-- a change of unit (the advance asked under percent or fixed) is a new field, never a re-read of the old text -->
	{#key field.unit}
		<NumberInput
			label={field.label}
			hint={field.hint}
			{error}
			{disabled}
			name={key}
			prefix={field.prefix}
			suffix={field.suffix}
			precision={field.unit ? 2 : 0}
			min={fromWire(field.unit, field.option.min ?? 0)}
			max={max === undefined ? undefined : fromWire(field.unit, max)}
			bind:value={
				() => (typeof current === 'number' ? fromWire(field.unit, current) : null),
				(shown) => form.set(key, shown === null ? null : toWire(field.unit, shown))
			}
		/>
	{/key}
{:else if field.option.kind === 'enum'}
	<Select
		label={field.label}
		hint={field.hint}
		{error}
		{disabled}
		name={key}
		options={field.choices}
		bind:value={() => (typeof current === 'string' ? current : ''), (next) => form.set(key, next)}
	/>
{:else if field.option.kind === 'enum_set'}
	<fieldset
		class="stack stack-tight"
		{disabled}
		aria-describedby={error ? `${key}-error` : undefined}
	>
		<legend class="label text-foreground">{field.label}</legend>
		{#if field.hint}<p class="body-sm text-muted-foreground">{field.hint}</p>{/if}
		{#each field.choices as choice (choice.value)}
			<Switch
				label={choice.label}
				{disabled}
				checked={chosen.includes(choice.value)}
				onCheckedChange={(on) => toggle(choice.value, on)}
			/>
		{/each}
		{#if error}<p id={`${key}-error`} role="alert" class="body-sm text-destructive">{error}</p>{/if}
	</fieldset>
{:else if field.option.kind === 'int_list'}
	<TextField
		label={field.label}
		hint={field.hint}
		error={typedError ?? error}
		{disabled}
		name={key}
		inputmode="numeric"
		bind:value={() => text, typeList}
		onblur={() => {
			if (Array.isArray(current)) text = formatIntList(current as number[]);
		}}
	/>
{:else if field.option.kind === 'code'}
	<TextField
		label={field.label}
		hint={field.hint}
		{error}
		{disabled}
		name={key}
		maxlength={4}
		autocapitalize="characters"
		bind:value={
			() => (typeof current === 'string' ? current : ''),
			(next) => form.set(key, next.toUpperCase())
		}
	/>
{/if}
