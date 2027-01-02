<script lang="ts">
	/**
	 * Add or edit a lead's contact and profile. One form, two modes: `lead` set = edit that lead.
	 * Stage, temperature and owner are not here: each has its own control on the lead.
	 */
	import { resolve } from '$app/paths';
	import { ConflictError } from '#lib/api/api-errors.ts';
	import { onField } from '#lib/api/on-field.ts';
	import { FormSheet, Select, TagInput, TextField } from '#lib/components/form/index.ts';
	import { Button } from '#lib/components/ui/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { GST_STATE_OPTIONS } from '#lib/utils/gst-states.ts';
	import { gstinPan, gstinStateCode } from '#lib/utils/indian-formats.ts';
	import { createLeadMutation, updateLeadMutation } from '../queries';
	import { leadSettingsQuery } from '../settings/queries';
	import { createLeadSchema, type CrmLeadDto, type LeadChannel } from '../schemas';
	import {
		BUSINESS_TYPE_LABEL,
		CHANNEL_LABEL,
		leadPatch,
		MEDICINE_SYSTEM_LABEL,
		profileOptions,
		STATE_NOT_SET
	} from '../view-models';
	import DuplicateWarning from './DuplicateWarning.svelte';

	type Props = {
		open: boolean;
		onOpenChange: (open: boolean) => void;
		/** the lead being edited; absent = a new lead */
		lead?: CrmLeadDto;
		/** called with the new lead's id, so the page can open it */
		onCreated?: (id: string) => void;
	};
	let { open = $bindable(false), onOpenChange, lead, onCreated }: Props = $props();

	const create = createLeadMutation();
	const update = updateLeadMutation();
	useResetOnChange(() => open, create, update);

	const settings = leadSettingsQuery();
	const customFields = $derived(
		(settings.data?.custom_fields ?? []).flatMap((f) =>
			f.id && f.active ? [{ id: f.id, label: f.label }] : []
		)
	);

	const businessTypes = profileOptions(BUSINESS_TYPE_LABEL);
	const medicineSystems = profileOptions(MEDICINE_SYSTEM_LABEL);
	const channels = profileOptions(CHANNEL_LABEL);

	// 409 `duplicate_phone`: Go names the lead that holds the number when the caller may read it; the banner says why
	const failure = $derived(lead ? update.error : create.error);
	const holderOfPhone = $derived(
		failure instanceof ConflictError ? failure.existingLeadId : undefined
	);

	// the one list of GST states (GOR-I1), after "Not set": a lead may be saved without one, but not quoted
	const stateOptions = [{ value: '', label: STATE_NOT_SET }, ...GST_STATE_OPTIONS];

	async function onSubmit(values: Parameters<typeof create.mutateAsync>[0]) {
		try {
			if (lead) {
				await update.mutateAsync({ id: lead.id, req: leadPatch(values, lead) });
				return;
			}
			const made = await create.mutateAsync(values);
			onCreated?.(made.id);
		} catch (e) {
			// a state Go does not take (its list moved on) is said on the state field
			throw onField(e, { state_code_invalid: 'state_code', gstin_invalid: 'gstin' });
		}
	}
</script>

<FormSheet
	bind:open
	{onOpenChange}
	title={lead ? 'Edit lead' : 'Add lead'}
	description={lead
		? 'Change how this lead is reached and what they deal in.'
		: 'A lead you found yourself. It starts in New, held by you.'}
	submitLabel={lead ? 'Save changes' : 'Add lead'}
	schema={createLeadSchema}
	initial={() => ({
		contact_name: lead?.contact_name ?? '',
		phone_e164: lead?.phone_e164 ?? '',
		city: lead?.city ?? '',
		district: lead?.district ?? '',
		state_code: lead?.state_code ?? ('' as const),
		pincode: lead?.pincode ?? '',
		business_type: lead?.business_type ?? '',
		medicine_system: lead?.medicine_system ?? '',
		gstin: lead?.gstin ?? '',
		pan_number: lead?.pan_number ?? '',
		address_line1: lead?.address_line1 ?? '',
		address_line2: lead?.address_line2 ?? '',
		contact_person: lead?.contact_person ?? '',
		email: lead?.email ?? '',
		drug_licence_numbers: lead?.drug_licence_numbers ?? '',
		channel: (lead?.channel ?? '') as LeadChannel | '',
		campaign: lead?.campaign ?? '',
		tags: [...(lead?.tags ?? [])],
		custom_fields: { ...lead?.custom_fields }
	})}
	{onSubmit}
	formId="lead-form"
	validateOn="blur"
>
	{#snippet fields(form)}
		<TextField
			label="Contact name"
			name="contact_name"
			bind:value={form.values.contact_name}
			required
			maxlength={200}
			error={form.errors.contact_name}
		/>
		<TextField
			label="Mobile"
			name="phone_e164"
			format="phone"
			bind:value={form.values.phone_e164}
			required
			error={form.errors.phone_e164}
		/>
		{#if holderOfPhone}
			<p class="body-sm">
				<Button
					variant="link"
					size="sm"
					href={resolve('/(app)/leads/[id=uuid]', { id: holderOfPhone })}
				>
					Open the lead with this number
				</Button>
			</p>
		{/if}
		{#if !lead}
			<DuplicateWarning phone={form.values.phone_e164} gstin={form.values.gstin} />
		{/if}
		<div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
			<TextField
				label="City"
				name="city"
				bind:value={form.values.city}
				maxlength={120}
				error={form.errors.city}
			/>
			<TextField
				label="District"
				name="district"
				bind:value={form.values.district}
				maxlength={120}
				error={form.errors.district}
			/>
			<Select
				label="State"
				name="state_code"
				hint="A quotation's GST is worked out from it."
				bind:value={form.values.state_code as string}
				options={stateOptions}
				error={form.errors.state_code}
			/>
			<TextField
				label="PIN code"
				name="pincode"
				format="pincode"
				bind:value={form.values.pincode}
				required
				error={form.errors.pincode}
			/>
		</div>
		<div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
			<Select
				label="Business type"
				name="business_type"
				bind:value={form.values.business_type as string}
				options={businessTypes}
				error={form.errors.business_type}
			/>
			<Select
				label="Medicine system"
				name="medicine_system"
				bind:value={form.values.medicine_system as string}
				options={medicineSystems}
				error={form.errors.medicine_system}
			/>
		</div>
		<div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
			<Select
				label="Channel"
				name="channel"
				bind:value={form.values.channel as string}
				options={channels}
				error={form.errors.channel}
			/>
			<TextField
				label="Campaign"
				name="campaign"
				maxlength={80}
				bind:value={form.values.campaign as string}
				error={form.errors.campaign}
			/>
		</div>
		<TagInput
			label="Tags"
			name="tags"
			maxTags={20}
			bind:value={() => form.values.tags ?? [], (tags) => (form.values.tags = tags)}
			error={form.errors.tags}
		/>
		{#each customFields as field (field.id)}
			<TextField
				label={field.label}
				name={`custom_fields.${field.id}`}
				maxlength={200}
				bind:value={
					() => form.values.custom_fields?.[field.id] ?? '',
					(typed) =>
						(form.values.custom_fields = { ...form.values.custom_fields, [field.id]: typed })
				}
				error={form.errors[`custom_fields.${field.id}`]}
			/>
		{/each}
		<fieldset class="stack stack-tight">
			<legend class="label text-foreground">Billing details</legend>
			<div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
				<TextField
					label="GSTIN"
					name="gstin"
					format="gstin"
					maxlength={15}
					bind:value={form.values.gstin as string}
					error={form.errors.gstin}
					oninput={() => {
						// the state and PAN a GSTIN holds fill their empty fields, as Go reads them
						const gstin = (form.values.gstin ?? '').toUpperCase();
						form.values.state_code ||= (gstinStateCode(gstin) ??
							'') as typeof form.values.state_code;
						form.values.pan_number ||= gstinPan(gstin) ?? '';
					}}
				/>
				<TextField
					label="PAN"
					name="pan_number"
					format="pan"
					maxlength={10}
					bind:value={form.values.pan_number as string}
					error={form.errors.pan_number}
				/>
			</div>
			<TextField
				label="Address line 1"
				name="address_line1"
				maxlength={200}
				bind:value={form.values.address_line1 as string}
				error={form.errors.address_line1}
			/>
			<TextField
				label="Address line 2"
				name="address_line2"
				maxlength={200}
				bind:value={form.values.address_line2 as string}
				error={form.errors.address_line2}
			/>
			<div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
				<TextField
					label="Contact person"
					name="contact_person"
					maxlength={200}
					bind:value={form.values.contact_person as string}
					error={form.errors.contact_person}
				/>
				<TextField
					label="Email"
					name="email"
					format="email"
					autocomplete="off"
					maxlength={254}
					bind:value={form.values.email as string}
					error={form.errors.email}
				/>
			</div>
			<TextField
				label="Drug licence numbers"
				name="drug_licence_numbers"
				maxlength={200}
				bind:value={form.values.drug_licence_numbers as string}
				error={form.errors.drug_licence_numbers}
			/>
		</fieldset>
	{/snippet}
</FormSheet>
