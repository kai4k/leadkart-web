<script lang="ts">
	import { untrack } from 'svelte';
	import { _ } from 'svelte-i18n';
	import { resolve } from '$app/paths';
	import { AuthCard, Button } from '#lib/components/ui/index.ts';
	import { ActionForm, TextField } from '#lib/components/form/index.ts';
	import { createCountdown } from '#lib/hooks/index.ts';
	import { KeyRound, Mail } from '#lib/icons/index.ts';
	import type { ActionData } from '../../../../routes/(auth)/forgot-password/$types';

	/**
	 * ForgotPasswordForm: the action lives at (auth)/forgot-password/+page.server.ts. The answer is identical for
	 * "email exists" and "email doesn't" (Auth0 / Okta canon: no account enumeration), so the "Check your email" screen
	 * that follows says "if" and never "we sent it to your account". It names the address the person typed (the page
	 * holds it; nothing comes back from the server), counts a pause before the link may be sent again, and offers the
	 * way back to sign-in. "Send it again" returns to the form with the address filled in.
	 */
	type Props = { form?: ActionData };
	let { form }: Props = $props();

	/** The pause before "send it again" (the link itself works for an hour). */
	const RESEND_SECONDS = 60;

	let email = $state(
		untrack(() =>
			String((form as { values?: { email?: unknown } } | undefined)?.values?.email ?? '')
		)
	);
	let again = $state(false);
	const resend = createCountdown();

	/** The seconds Go asked to wait (`Retry-After`, passed by the action as `retryAfterSeconds`), when a real number. */
	const waitOf = (answer: unknown): number => {
		const seconds = (answer as { retryAfterSeconds?: unknown } | null | undefined)
			?.retryAfterSeconds;
		return typeof seconds === 'number' && Number.isFinite(seconds) && seconds > 0
			? Math.ceil(seconds)
			: 0;
	};
	// a refused request (rate limited) waits out Go's number on the form itself
	const refusal = createCountdown();

	const submitted = $derived(Boolean(form && 'submitted' in form && form.submitted));
	// every answer that says "sent" (the first and each resend) restarts the pause and shows the screen
	$effect(() => {
		// reads `form` itself (a new object per answer), not `submitted`, which stays true across a resend
		if (form && 'submitted' in form && form.submitted) {
			again = false;
			resend.start(waitOf(form) || RESEND_SECONDS);
		} else {
			refusal.start(waitOf(form));
		}
	});
</script>

{#if submitted && !again}
	<AuthCard
		title={$_('auth.checkEmail.title')}
		subtitle={$_('auth.checkEmail.body', { values: { email } })}
		icon={Mail}
	>
		<Button variant="secondary" size="lg" class="w-full" href={resolve('signin')}
			>{$_('auth.forgotPassword.backToSignin')}</Button
		>
		{#snippet footer()}
			{#if resend.remaining > 0}
				<span role="status"
					>{$_('auth.checkEmail.wait', { values: { seconds: resend.remaining } })}</span
				>
			{:else}
				{$_('auth.checkEmail.nothing')}
				<button
					type="button"
					class="text-primary-text underline underline-offset-2 hover:no-underline"
					onclick={() => (again = true)}>{$_('auth.checkEmail.again')}</button
				>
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
			result={form}
			scoped={false}
			wide
			submitLabel={$_('auth.forgotPassword.submit')}
			submitDisabled={refusal.remaining > 0}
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
				>{$_('auth.signin.title')}</a
			>
		{/snippet}
	</AuthCard>
{/if}
