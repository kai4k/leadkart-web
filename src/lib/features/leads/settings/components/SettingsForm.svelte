<script lang="ts">
	/** Lead settings, saved at once; the web form values go back as held (its screens are PBI-106). */
	import { toast } from 'svelte-sonner';
	import { createRowSubmit } from '#lib/api/command-submit.ts';
	import ActionFooter from '#lib/components/form/ActionFooter.svelte';
	import FormOutcome from '#lib/components/form/FormOutcome.svelte';
	import Switch from '#lib/components/form/Switch.svelte';
	import { NumberInput, TextField } from '#lib/components/form/index.ts';
	import * as Field from '#lib/components/ui/field/index.ts';
	import { Button } from '#lib/components/ui/index.ts';
	import { useForm } from '#lib/hooks/use-form.svelte.ts';
	import { useLeaveGuard } from '#lib/hooks/use-leave-guard.svelte.ts';
	import { setLeadSettingsMutation } from '../queries';
	import {
		MAX_CUSTOM_FIELDS,
		settingsFormSchema,
		settingsValues,
		type LeadSettings
	} from '../schemas';

	let { current }: { current: LeadSettings } = $props();

	const submit = createRowSubmit(setLeadSettingsMutation(), () => current);
	// the form starts from what was read: a later refetch must not overwrite what is being typed
	// svelte-ignore state_referenced_locally
	const form = useForm(settingsFormSchema, settingsValues(current), { open: () => true });
	let saved = $state(JSON.stringify(form.values));
	const dirty = $derived(JSON.stringify(form.values) !== saved);
	useLeaveGuard(() => dirty);

	async function onSubmit(event: SubmitEvent) {
		await form.submit(event, async (body) => {
			const answer = await submit({ body });
			if (answer) form.reset(settingsValues(answer));
			saved = JSON.stringify(form.values);
			toast.success('Settings saved.');
		});
	}
</script>

<form class="stack stack-relaxed" onsubmit={onSubmit} novalidate>
	<FormOutcome error={form.bannerError} />
	<NumberInput
		label="A customer is mature after (days)"
		name="mature_after_days"
		min={1}
		max={3650}
		bind:value={form.values.mature_after_days}
		error={form.errors.mature_after_days}
	/>
	<fieldset class="stack stack-tight">
		<legend class="label text-foreground">Custom fields on a lead</legend>
		{#each form.values.custom_fields as field, i (i)}
			<div class="flex flex-wrap items-end gap-3">
				<TextField
					label="Field name"
					name="custom_fields.{i}.label"
					maxlength={40}
					required
					bind:value={field.label}
					error={form.errors[`custom_fields.${i}.label`]}
				/>
				<Switch label="In use" bind:checked={field.active} />
			</div>
		{/each}
		<div>
			<Button
				variant="secondary"
				disabled={form.values.custom_fields.length >= MAX_CUSTOM_FIELDS}
				onclick={() =>
					(form.values.custom_fields = [...form.values.custom_fields, { label: '', active: true }])}
			>
				Add field
			</Button>
		</div>
		{#if form.errors.custom_fields}
			<Field.Error>{form.errors.custom_fields}</Field.Error>
		{/if}
	</fieldset>
	<ActionFooter>
		<Button type="submit" disabled={form.isSubmitting}>Save settings</Button>
	</ActionFooter>
</form>
