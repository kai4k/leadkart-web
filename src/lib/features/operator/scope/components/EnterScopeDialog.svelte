<script lang="ts">
	import { _ } from 'svelte-i18n';
	import { FormDialog, Select, TextField } from '#lib/components/form/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { session } from '#lib/features/auth/index.ts';
	import { toast } from '#lib/components/ui/index.ts';
	import { describeError } from '#lib/api/errors.ts';
	import { enterScopeMutation } from '../queries';
	import { enterScopeFormSchema, type EnterScopeFormValues } from '../schemas';
	import {
		composeScopeReason,
		isOwnCompany,
		isScopeReasonPurpose,
		SCOPE_REASON_NOTE_MAX,
		SCOPE_REASON_PURPOSES,
		type EnterScopeTarget
	} from '../view-models';

	/**
	 * EnterScopeDialog: the ONE way an operator enters a company (tenants list, person page, command palette).
	 * ADR 0076 P3: a reason first, from a short pick-list plus optional details. The reason goes in the POST
	 * body to the BFF, which checks it, signs it into the scope cookie and sends it to Go on every call; it never
	 * appears in a URL. A refused reason (400 `tenant_scope_reason_required`) is said inside the dialog.
	 */
	type Props = {
		open: boolean;
		tenant: EnterScopeTarget | null;
		onOpenChange: (open: boolean) => void;
	};
	let { open = $bindable(false), tenant, onOpenChange }: Props = $props();

	const mutation = enterScopeMutation();
	// The component outlives the dialog: detach the observer when it opens or closes (a late failure then toasts).
	useResetOnChange(() => open, mutation);

	const purposes = $derived(
		SCOPE_REASON_PURPOSES.map((p) => ({ value: p.id, label: $_(p.labelKey) }))
	);

	// Go asks for a reason only for a company that is not the operator's own: their own opens straight away, with
	// the slug alone (the BFF decides "own" again by tenant id and refuses a reasonless entry anywhere else).
	const own = $derived(isOwnCompany(tenant, session.capabilities?.tenant_slug));
	let entering = false;
	$effect(() => {
		if (!open || !own || !tenant || entering) return;
		entering = true;
		const { slug } = tenant;
		void mutation
			.mutateAsync({ slug })
			.catch((error: unknown) => toast.error(describeError(error)))
			.finally(() => {
				entering = false;
				onOpenChange(false);
			});
	});

	async function onSubmit(values: EnterScopeFormValues): Promise<void> {
		// Opened only with a company; a missing one is a no-op, never a request without a target.
		if (!tenant || !isScopeReasonPurpose(values.purpose)) return;
		await mutation.mutateAsync({
			slug: tenant.slug,
			reason: composeScopeReason(values.purpose, values.note)
		});
	}
</script>

{#if !own}
	<FormDialog
		bind:open
		{onOpenChange}
		title={$_('enterScope.title', { values: { name: tenant?.display_name ?? '' } })}
		description={$_('enterScope.description')}
		submitLabel={$_('enterScope.submit')}
		schema={enterScopeFormSchema}
		initial={() => ({ purpose: '', note: '' })}
		{onSubmit}
		formId="enter-scope-form"
	>
		{#snippet fields(form)}
			<!-- always in the page, filled while the entry runs: the busy button alone is not announced -->
			<span class="sr-only" role="status" data-testid="enter-scope-status"
				>{mutation.isPending
					? $_('pages.tenants.opening', { values: { name: tenant?.display_name ?? '' } })
					: ''}</span
			>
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
		{/snippet}
	</FormDialog>
{/if}
