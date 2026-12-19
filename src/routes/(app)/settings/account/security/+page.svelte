<script lang="ts">
	import { _ } from 'svelte-i18n';
	import { Card } from '#lib/components/ui/index.ts';
	import { ChangePasswordForm, TwoStepCard } from '#lib/features/auth/account.ts';
	import { session } from '#lib/features/auth/index.ts';
	import { EmailChangePanel } from '#lib/features/email-change-requests/panel.ts';
	import type { ActionData } from './$types';

	/**
	 * /settings/account/security — the password form action (changePassword) and the member's own email change request.
	 * An impersonation session and an operator inside a company cannot ask for either change (Go refuses it), so the
	 * email card is not drawn there. The second factor is the person's own: an impersonation session is refused it too.
	 */
	let { form }: { form: ActionData } = $props();

	const impersonating = $derived(session.capabilities?.impersonation !== undefined);
	const mayRequestEmail = $derived(!impersonating && !session.inTenantContext);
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

	{#if !impersonating}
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
