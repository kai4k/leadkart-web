<script lang="ts">
	import { _ } from 'svelte-i18n';
	import { offers } from '#lib/api/impersonation-offered-actions.ts';
	import { Card } from '#lib/components/ui/index.ts';
	import { ChangePasswordForm, TwoStepCard } from '#lib/features/auth/account-settings-screens.ts';
	import { session } from '#lib/features/auth/index.ts';
	import { EmailChangePanel } from '#lib/features/email-change-requests/own-email-change-panel.ts';
	import type { ActionData } from './$types';

	/**
	 * /settings/account/security — the password form action (changePassword) and the member's own email change request.
	 * Go refuses an impersonation session both the email change and the second factor (the person's own), and an
	 * operator inside a company the email change, so those cards are not drawn there.
	 */
	let { form }: { form: ActionData } = $props();

	const mayTwoStep = $derived(
		(
			[
				'GET /v1/auth/me/mfa',
				'POST /v1/auth/me/mfa/enrolment',
				'POST /v1/auth/me/mfa/enrolment/confirmation',
				'POST /v1/auth/me/mfa/recovery-codes'
			] as const
		).every((op) => offers(session.capabilities, op))
	);
	const mayRequestEmail = $derived(
		offers(session.capabilities, 'POST /v1/email-change-requests') && !session.inTenantContext
	);
</script>

<svelte:head>
	<title>{$_('account.security.title')} · LeadKart</title>
</svelte:head>

<div class="stack stack-relaxed">
	<header class="stack stack-tight">
		<h2 class="h4">{$_('account.security.title')}</h2>
		<p class="body-sm text-muted-foreground">{$_('account.security.subtitle')}</p>
	</header>

	<Card.Root>
		<Card.Header>
			<Card.Title>{$_('account.security.changePassword.title')}</Card.Title>
			<Card.Description>{$_('account.security.changePassword.description')}</Card.Description>
		</Card.Header>
		<Card.Content>
			<ChangePasswordForm form={form ?? undefined} />
		</Card.Content>
	</Card.Root>

	{#if mayTwoStep}
		<TwoStepCard />
	{/if}

	{#if mayRequestEmail}
		<Card.Root>
			<Card.Header>
				<Card.Title>{$_('account.security.email.title')}</Card.Title>
				<Card.Description>{$_('account.security.email.description')}</Card.Description>
			</Card.Header>
			<Card.Content>
				<EmailChangePanel />
			</Card.Content>
		</Card.Root>
	{/if}
</div>
