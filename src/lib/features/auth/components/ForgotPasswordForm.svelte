<script lang="ts">
	import { untrack } from 'svelte';
	import { _ } from 'svelte-i18n';
	import { resolve } from '$app/paths';
	import { AuthCard, Button } from '#lib/components/ui/index.ts';
	import { ActionForm, TextField, type ActionFormResult } from '#lib/components/form/index.ts';
	import { createCountdown } from '#lib/hooks/index.ts';
	import { KeyRound, Mail } from '#lib/icons/index.ts';
	import type { ActionData } from '../../../../routes/(auth)/forgot-password/$types';
	import { createActionWait, type WaitExtras } from '../action-wait.svelte.ts';

	/**
	 * ForgotPasswordForm: the action lives at (auth)/forgot-password/+page.server.ts. The answer is identical for
	 * "email exists" and "email doesn't" (Auth0 / Okta canon: no account enumeration), so the "Check your email" screen
	 * that follows says "if" and never "we sent it to your account". It names the address the person typed (the
	 * answer echoes what was typed, so a page without JavaScript names it too), counts a pause before the link may be
	 * sent again, and offers the way back to sign-in. "Send it again" is a link to this page; with JavaScript it
	 * returns to the form with the address filled in. A refused request (too many) counts Go's wait down on the form,
	 * in the words sign-in uses (`createActionWait`).
	 */
	type Props = { form?: ActionData };
	let { form }: Props = $props();

	/** The pause before "send it again" (the link itself works for an hour). */
	const RESEND_SECONDS = 60;

	// the action's answer, typed with the extras it may carry: no cast to read them
	const answer = $derived<
		(ActionFormResult<WaitExtras> & { submitted?: boolean }) | null | undefined
	>(form);

	let email = $state(untrack(() => String(answer?.values?.email ?? '')));
	let again = $state(false);
	const resend = createCountdown();
	const refusal = createActionWait(() => answer);

	const submitted = $derived(answer?.submitted === true);
	// every answer that says "sent" (the first and each resend) restarts the pause and shows the screen
	$effect(() => {
		// reads the answer itself (a new object per answer), not `submitted`, which stays true across a resend
		if (answer?.submitted === true) {
			again = false;
			resend.start(RESEND_SECONDS);
		} else {
			refusal.restart(answer);
		}
	});
</script>

{#if submitted && !again}
	<AuthCard
		title={$_('auth.checkEmail.title')}
		subtitle={$_('auth.checkEmail.body', { values: { email } })}
		icon={Mail}
	>
		<Button variant="secondary" size="lg" class="w-full" href={resolve('signin')}>
			{$_('auth.forgotPassword.backToSignin')}
		</Button>
		{#snippet footer()}
			{#if resend.remaining > 0}
				<span role="status">
					{$_('auth.checkEmail.wait', { values: { seconds: resend.remaining } })}
				</span>
			{:else}
				{$_('auth.checkEmail.nothing')}
				<!-- a link, so it works without JavaScript; with it, back to the form with the address kept -->
				<a
					href={resolve('forgot-password')}
					class="text-primary-text underline underline-offset-2 hover:no-underline"
					onclick={(e) => {
						e.preventDefault();
						again = true;
					}}
				>
					{$_('auth.checkEmail.again')}
				</a>
			{/if}
		{/snippet}
	</AuthCard>
{:else}
	<AuthCard
		title={$_('auth.forgotPassword.title')}
		subtitle={$_('auth.forgotPassword.subtitle')}
		icon={KeyRound}
	>
		<ActionForm
			id="forgot-password-form"
			result={refusal.shown(answer)}
			scoped={false}
			wide
			submitLabel={$_('auth.forgotPassword.submit')}
			submitDisabled={refusal.blocks}
			bannerValues={{ seconds: refusal.remaining }}
		>
			{#snippet children({ fieldError })}
				<TextField
					label={$_('auth.forgotPassword.email')}
					name="email"
					format="email"
					autocomplete="username"
					required
					bind:value={email}
					error={fieldError('email')}
				/>
			{/snippet}
		</ActionForm>
		{#snippet footer()}
			{$_('auth.forgotPassword.knowIt')}
			<a
				href={resolve('signin')}
				class="text-primary-text underline underline-offset-2 hover:no-underline"
			>
				{$_('auth.signin.title')}
			</a>
		{/snippet}
	</AuthCard>
{/if}
