<script lang="ts">
	import { _ } from 'svelte-i18n';
	import { Alert, Card } from '#lib/components/ui/index.ts';
	import LazyComponent from '#lib/components/layout/LazyComponent.svelte';
	import { Button } from '#lib/components/ui/button/index.ts';
	import { formatDate } from '#lib/utils/format.ts';
	import { mfaStatusQuery } from '../queries';

	/**
	 * TwoStepCard: the caller's own second factor on /settings/account/security. Drawn for those Go asks one of, or who
	 * have one; a company member who does neither sees no card.
	 */
	const status = mfaStatusQuery();
	const mfa = $derived(status.data);

	let kind = $state<'codes' | 'replace'>('codes');
	let open = $state(false);
	// fetched at the first open, then kept so the close is animated
	let opened = $state(false);

	function show(next: typeof kind) {
		kind = next;
		opened = true;
		open = true;
	}
</script>

{#if status.isError || (mfa && (mfa.required || mfa.enrolled))}
	<Card.Root>
		<Card.Header>
			<Card.Title>{$_('account.security.twoStep.title')}</Card.Title>
			<Card.Description>{$_('account.security.twoStep.description')}</Card.Description>
		</Card.Header>
		<Card.Content>
			{#if status.isError}
				<Alert variant="destructive">{$_('account.security.twoStep.loadFailed')}</Alert>
			{:else if mfa?.enrolled}
				<div class="stack stack-tight">
					{#if mfa.confirmed_at}
						<p class="body-sm">
							{$_('account.security.twoStep.setUpOn', {
								values: { date: formatDate(mfa.confirmed_at) }
							})}
						</p>
					{/if}
					<p class="body-sm text-muted-foreground">
						{$_('account.security.twoStep.codesLeft', {
							values: { count: mfa.recovery_codes_left }
						})}
					</p>
					<div class="cluster">
						<Button variant="secondary" onclick={() => show('codes')}>
							{$_('account.security.twoStep.newCodes')}
						</Button>
						<Button variant="secondary" onclick={() => show('replace')}>
							{$_('account.security.twoStep.replace')}
						</Button>
					</div>
				</div>
			{:else}
				<p class="body-sm">{$_('account.security.twoStep.notSetUp')}</p>
			{/if}
		</Card.Content>
	</Card.Root>
{/if}

<LazyComponent
	load={() => import('./TwoStepDialog.svelte')}
	when={opened}
	onerror={() => {
		opened = false;
		open = false;
	}}
	props={{ open, kind, onOpenChange: (next: boolean) => (open = next) }}
/>
