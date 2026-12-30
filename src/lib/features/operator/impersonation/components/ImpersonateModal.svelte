<script lang="ts">
	import { z } from 'zod';
	import { Alert } from '#lib/components/ui/index.ts';
	import { auditReasonField } from '#lib/api/form-field-rules.ts';
	import { FormDialog, NumberInput, TextareaField } from '#lib/components/form/index.ts';
	import { createStepUp } from '#lib/features/auth/index.ts';
	import StepUpField from '#lib/components/form/StepUpField.svelte';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { startImpersonationMutation } from '../queries';
	// Type-only; deliberately bypasses the tenants barrel to avoid a cycle
	// (tenants barrel -> CompaniesApp -> impersonation -> ImpersonateModal -> tenants).
	import type { TenantDto } from '../../tenants/types';

	type Props = { open: boolean; tenant: TenantDto | null; onOpenChange: (open: boolean) => void };
	let { open = $bindable(false), tenant, onOpenChange }: Props = $props();

	/** Form-local schema: the shared audit reason (10 to 1024 after trimming), duration 1-240 min. */
	const impersonateFormSchema = z.object({
		reason: auditReasonField,
		duration_minutes: z.number().int().min(1).max(240)
	});

	// Opens the session, then the page follows the BFF to the company (its Home); a refusal is shown in the form.
	const start = startImpersonationMutation();

	// Go asks a fresh second factor to start a session: the field shows on its refusal, then the start is sent again.
	const stepUp = createStepUp();
	useResetOnChange(() => open, stepUp);

	async function onSubmit(values: z.output<typeof impersonateFormSchema>) {
		// Opened only with a tenant; a missing one is a no-op, never a request without a target.
		if (!tenant) return;
		const request = {
			target_tenant_id: tenant.id,
			reason: values.reason,
			duration_minutes: values.duration_minutes
		};
		await stepUp.watch(async () => {
			if (stepUp.needed) await stepUp.submit(stepUp.code);
			await start.mutateAsync(request);
		});
	}
</script>

<FormDialog
	bind:open
	{onOpenChange}
	size="lg"
	title={`Impersonate ${tenant?.display_name ?? 'tenant'}`}
	description="Records an audited session of your activity while acting on this tenant's behalf. All requests are logged with this session ID for the operator audit trail."
	submitLabel="Start impersonation"
	schema={impersonateFormSchema}
	initial={() => ({ reason: '', duration_minutes: 30 })}
	{onSubmit}
	says={stepUp.says}
	formId="impersonate-form"
>
	{#snippet fields(form)}
		<Alert variant="warning">
			Every action is auditable to you, with the reason below. End the session as soon as your task
			is complete.
		</Alert>
		<TextareaField
			label="Reason (required, audited, at least 10 characters)"
			name="reason"
			singleLine
			rows={3}
			maxlength={1024}
			required
			bind:value={form.values.reason}
			error={form.errors.reason}
		/>
		<NumberInput
			label="Duration (minutes, max 240)"
			name="duration_minutes"
			min={1}
			max={240}
			bind:value={
				() => form.values.duration_minutes ?? null, (v) => (form.values.duration_minutes = v ?? 0)
			}
			error={form.errors.duration_minutes}
		/>
		<StepUpField {stepUp} />
	{/snippet}
</FormDialog>
