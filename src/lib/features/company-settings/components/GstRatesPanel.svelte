<script lang="ts">
	/**
	 * The company's GST rates: what a product's rate is picked from. Each is a GST 2.0 slab (0, 5, 18 or 40%) that the
	 * company confirmed by name and date; LeadKart does not check a rate against the law. A rate is never deleted:
	 * products and documents refer to it, so it is deactivated (and reactivated) with a reason. Reading needs
	 * `company_settings.read`; adding and switching need `company_settings.tax.manage` (Go asks a reason for each).
	 */
	import ActiveListSection from '#lib/components/data/ActiveListSection.svelte';
	import { ReasonConfirmDialog } from '#lib/components/feedback/index.ts';
	import {
		DatePicker,
		FormDialog,
		Select,
		TextareaField,
		TextField
	} from '#lib/components/form/index.ts';
	import { Button } from '#lib/components/ui/index.ts';
	import { P, session } from '#lib/features/auth/index.ts';
	import { createDialogState } from '#lib/hooks/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { Clock, Percent } from '#lib/icons/index.ts';
	import { businessDay } from '#lib/utils/business-time.ts';
	import { fromDateOnly } from '#lib/utils/date-only.ts';
	import { addGstRateMutation, gstRatesQuery, setGstRateActiveMutation } from '../queries';
	import { gstRateFormSchema } from '../schemas';
	import {
		GST_SLAB_OPTIONS,
		gstRateBody,
		gstRateRows,
		gstRatesEmpty,
		gstRatesSettingUp,
		gstToggleCopy,
		type GstRateRow
	} from '../view-models-gst-rates';

	const rates = gstRatesQuery();
	const add = addGstRateMutation();
	const toggle = setGstRateActiveMutation();
	const canManage = $derived(session.can(P.companySettingsTaxManage));
	// while Go seeds a new company's rates, a slab added by hand would race the seed (a `duplicate`, or two at one slab)
	const settingUp = $derived(rates.data !== undefined && gstRatesSettingUp(rates.data));

	let adding = $state(false);
	useResetOnChange(() => adding, add);
	const switching = createDialogState<GstRateRow>();
	const switchCopy = $derived(switching.target ? gstToggleCopy(switching.target) : null);

	// a rate is confirmed on a day that has come (Go: `in_future`), in India
	const today = $derived(businessDay(new Date()));
	const refused = {
		failed: 'The rate could not be changed. Try again.',
		forbidden: 'You may not change GST rates.',
		notFound: 'This rate is no longer listed. Refresh the page.'
	};
</script>

<ActiveListSection
	title="GST rates"
	data-testid="gst-rates"
	intro="A product's GST is picked from these. Your company confirms each rate; a rate in use is deactivated, never removed."
	query={rates}
	noun="GST rates"
	rows={(list) => gstRateRows(list.items)}
	manage={canManage}
	addLabel="Add rate"
	addDisabled={settingUp}
	onAdd={() => (adding = true)}
	onToggle={(row) => switching.show(row)}
	empty={(list) => {
		const copy = gstRatesEmpty(list, canManage);
		return { ...copy, icon: copy.settingUp ? Clock : Percent };
	}}
>
	{#snippet emptyAction(list)}
		{#if gstRatesSettingUp(list)}
			<Button
				variant="secondary"
				size="sm"
				loading={rates.isFetching}
				onclick={() => rates.refetch()}
			>
				Refresh
			</Button>
		{/if}
	{/snippet}
</ActiveListSection>

<FormDialog
	open={adding}
	onOpenChange={(o) => (adding = o)}
	title="Add a GST rate"
	description="GST is 0%, 5%, 18% or 40%. Name who confirmed the rate for your company and when; the reason goes on the record."
	submitLabel="Add rate"
	schema={gstRateFormSchema}
	initial={() => ({ rate_bps: '', label: '', confirmed_by: '', confirmed_on: today, reason: '' })}
	onSubmit={async (v) => {
		await add.mutateAsync({ body: gstRateBody(v) });
	}}
	formId="gst-rate-form"
	validateOn="blur"
>
	{#snippet fields(form)}
		<Select
			label="Rate"
			name="rate_bps"
			bind:value={() => form.values.rate_bps ?? '', (v) => (form.values.rate_bps = v)}
			options={GST_SLAB_OPTIONS}
			placeholder="Pick a slab"
			required
			error={form.errors.rate_bps}
		/>
		<TextField
			label="Name"
			name="label"
			hint="What a person picks it by on a product, for example GST 18%."
			maxlength={40}
			required
			bind:value={() => form.values.label ?? '', (v) => (form.values.label = v)}
			error={form.errors.label}
		/>
		<div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
			<TextField
				label="Confirmed by"
				name="confirmed_by"
				maxlength={120}
				required
				bind:value={() => form.values.confirmed_by ?? '', (v) => (form.values.confirmed_by = v)}
				error={form.errors.confirmed_by}
			/>
			<DatePicker
				label="Confirmed on"
				valueString={form.values.confirmed_on}
				onValueStringChange={(v) => (form.values.confirmed_on = v)}
				maxValue={fromDateOnly(today)}
				required
				error={form.errors.confirmed_on}
			/>
		</div>
		<TextareaField
			label="Reason"
			name="reason"
			singleLine
			rows={2}
			maxlength={500}
			required
			bind:value={() => form.values.reason ?? '', (v) => (form.values.reason = v)}
			error={form.errors.reason}
		/>
	{/snippet}
</FormDialog>

{#if switchCopy}
	<ReasonConfirmDialog
		bind:open={switching.open}
		onOpenChange={switching.onOpenChange}
		title={switchCopy.title}
		description={switchCopy.description}
		confirmLabel={switchCopy.confirmLabel}
		variant={switching.target?.active ? 'danger' : 'default'}
		messages={refused}
		onConfirm={async (reason) => {
			const row = switching.target;
			if (row) await toggle.mutateAsync({ id: row.id, active: !row.active, reason });
		}}
	/>
{/if}
