<script lang="ts">
	import { onMount } from 'svelte';
	import { _ } from 'svelte-i18n';
	import { TextField } from '#lib/components/form/index.ts';
	import { Button } from '#lib/components/ui/button/index.ts';

	/**
	 * MfaCodeField: the one field a second-factor code is typed into (sign-in, enrolment, "Confirm it's you"). The
	 * authenticator's six digits by default; with `allowRecovery` a button under it swaps to a recovery code. The
	 * button needs the page to run, so it is not drawn before: the server takes either shape from the same field.
	 */
	type Props = {
		name?: string;
		error?: string | null;
		value?: string;
		allowRecovery?: boolean;
		/** Whether a recovery code is being typed (the screen around may say so). */
		recovery?: boolean;
	};

	let {
		name = 'code',
		error,
		value = '',
		allowRecovery = false,
		recovery = $bindable(false)
	}: Props = $props();

	let running = $state(false);
	onMount(() => {
		running = true;
	});
</script>

<div class="stack stack-tight">
	<!-- a new input per kind: the other kind's half-typed code does not carry over -->
	{#key recovery}
		<TextField
			label={recovery ? $_('auth.mfa.recoveryCode') : $_('auth.mfa.code')}
			{name}
			{value}
			error={error ?? undefined}
			inputmode={recovery ? 'text' : 'numeric'}
			autocomplete={recovery ? 'off' : 'one-time-code'}
			autocapitalize="none"
			autocorrect="off"
			spellcheck={false}
			required
		/>
	{/key}
	{#if allowRecovery && running}
		<Button variant="link" size="sm" class="self-start" onclick={() => (recovery = !recovery)}>
			{recovery ? $_('auth.mfa.useApp') : $_('auth.mfa.useRecovery')}
		</Button>
	{/if}
</div>
