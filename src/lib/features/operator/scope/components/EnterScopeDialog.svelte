<script lang="ts">
	import { _ } from 'svelte-i18n';
	import { FormDialog, Select, TextField } from '#lib/components/form/index.ts';
	import StepUpField from '#lib/components/form/StepUpField.svelte';
	import type { EnterScope } from '../enter-scope.svelte.ts';
	import { enterScopeFormSchema, type EnterScopeFormValues } from '../schemas';
	import {
		composeScopeReason,
		isScopeReasonPurpose,
		SCOPE_REASON_NOTE_MAX,
		SCOPE_REASON_PURPOSES
	} from '../view-models';

	/**
	 * EnterScopeDialog: what an entry (`createEnterScope`) shows. ADR 0076 P3: for a company that is not the
	 * operator's own, a reason first, from a short pick-list plus optional details. The reason goes in the POST
	 * body to the BFF, which checks it, signs it into the scope cookie and sends it to Go on every call; it never
	 * appears in a URL. A refused reason (400 `tenant_scope_reason_required`) is said inside the dialog.
	 */
	let { entry }: { entry: EnterScope } = $props();

	const purposes = $derived(
		SCOPE_REASON_PURPOSES.map((p) => ({ value: p.id, label: $_(p.labelKey) }))
	);
	const company = $derived(entry.dialog.target?.company ?? null);
	/** "Opening <company>…" while an entry runs: busy buttons alone are not announced. */
	const opening = $derived(
		entry.entering
			? $_('pages.tenants.opening', { values: { name: entry.entering.display_name } })
			: ''
	);

	async function onSubmit(values: EnterScopeFormValues): Promise<void> {
		if (!isScopeReasonPurpose(values.purpose)) return;
		await entry.submit(composeScopeReason(values.purpose, values.note));
	}
</script>

{#snippet status(testId: string, text: string)}
	<span class="sr-only" role="status" data-testid={testId}>{text}</span>
{/snippet}

<!-- Always in the page, so the operator's own company (entered with no dialog) is announced too. While the
     dialog is open it is modal and speaks for itself (below), so this one stays quiet: one announcement. -->
{@render status('enter-scope-status-direct', entry.dialog.open ? '' : opening)}

<FormDialog
	bind:open={entry.dialog.open}
	onOpenChange={entry.dialog.onOpenChange}
	title={$_('enterScope.title', { values: { name: company?.display_name ?? '' } })}
	description={$_('enterScope.description')}
	submitLabel={$_('enterScope.submit')}
	schema={enterScopeFormSchema}
	initial={() => ({ purpose: '', note: '' })}
	{onSubmit}
	says={entry.stepUp.says}
	formId="enter-scope-form"
>
	{#snippet fields(form)}
		{@render status('enter-scope-status', opening)}
		<Select
			label={$_('enterScope.purposeLabel')}
			name="purpose"
			required
			placeholder={$_('enterScope.purposePlaceholder')}
			options={purposes}
			bind:value={form.values.purpose}
			error={form.errors.purpose}
		/>
		<TextField
			label={$_('enterScope.noteLabel')}
			name="note"
			hint={$_('enterScope.noteHint')}
			maxlength={SCOPE_REASON_NOTE_MAX}
			required={form.values.purpose === 'other'}
			autocomplete="off"
			bind:value={form.values.note}
			error={form.errors.note}
		/>
		<StepUpField stepUp={entry.stepUp} />
	{/snippet}
</FormDialog>
