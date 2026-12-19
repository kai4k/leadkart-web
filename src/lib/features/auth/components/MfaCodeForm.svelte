<script lang="ts">
	import { _ } from 'svelte-i18n';
	import { resolve } from '$app/paths';
	import type { ActionResult } from '$app/forms';
	import ActionForm from '#lib/components/form/ActionForm.svelte';
	import { AuthCard } from '#lib/components/ui/index.ts';
	import { Button } from '#lib/components/ui/button/index.ts';
	import { createMfaAnswer, type MfaAnswer } from '../mfa-answer.svelte.ts';
	import { announceSessionChange } from '../session-change.ts';
	import MfaCodeField from '#lib/components/form/MfaCodeField.svelte';

	/** MfaCodeForm: the second step of a sign-in. The action is (auth)/signin/verify/+page.server.ts. */
	let { form }: { form?: MfaAnswer | null } = $props();

	const answer = createMfaAnswer(() => form);
	let recovery = $state(false);

	function onResult(result: ActionResult) {
		announceSessionChange(result);
		answer.onResult(result);
	}
</script>

<AuthCard
	title={$_('auth.mfa.verify.title')}
	subtitle={recovery ? $_('auth.mfa.verify.recoverySubtitle') : $_('auth.mfa.verify.subtitle')}
>
	<ActionForm
		id="mfa-verify-form"
		result={answer.shown}
		scoped={false}
		wide
		submitLabel={$_('auth.mfa.verify.submit')}
		submitDisabled={answer.blocks}
		bannerValues={answer.values}
		{onResult}
	>
		{#snippet children({ fieldError })}
			<MfaCodeField allowRecovery bind:recovery error={fieldError('code')} />
		{/snippet}
	</ActionForm>
	{#snippet footer()}
		<Button
			variant="link"
			size="sm"
			href={resolve('/(auth)/signin')}
			data-sveltekit-preload-data={false}
		>
			{$_('auth.mfa.backToSignIn')}
		</Button>
	{/snippet}
</AuthCard>
