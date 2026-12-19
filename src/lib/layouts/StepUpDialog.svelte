<script lang="ts">
	import { _ } from 'svelte-i18n';
	import { z } from 'zod';
	import FormDialog from '#lib/components/form/FormDialog.svelte';
	import StepUpField from '#lib/components/form/StepUpField.svelte';
	import { createStepUp } from '#lib/features/auth/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';

	/** "Confirm it's you" on its own, for a page already open when Go's step-up window lapses. */
	type Props = { open: boolean; onClose: () => void };
	let { open, onClose }: Props = $props();

	const stepUp = createStepUp();
	stepUp.require();
	useResetOnChange(() => open, {
		reset: () => {
			stepUp.reset();
			stepUp.require();
		}
	});
</script>

<FormDialog
	{open}
	onOpenChange={(next: boolean) => {
		if (!next) onClose();
	}}
	title={$_('auth.stepUp.title')}
	description={$_('auth.stepUp.description')}
	submitLabel={$_('auth.stepUp.submit')}
	schema={z.object({})}
	initial={() => ({})}
	onSubmit={() => stepUp.submit(stepUp.code)}
	says={stepUp.says}
	formId="step-up-form"
>
	{#snippet fields()}
		<StepUpField {stepUp} />
	{/snippet}
</FormDialog>
