<script lang="ts">
	import { _ } from 'svelte-i18n';
	import type { ActionResult } from '$app/forms';
	import { resolve } from '$app/paths';
	import { announceSessionChange } from '#lib/features/auth/session-change.ts';
	import { AuthCard, Button, EmptyState } from '#lib/components/ui/index.ts';
	import type { ActionFormResult } from '#lib/components/form/index.ts';
	import ActionForm from '#lib/components/form/ActionForm.svelte';
	import { Building2 } from '#lib/icons/index.ts';
	import { createActionWait, type WaitExtras } from '../action-wait.svelte.ts';
	import type { CompanyOption } from '../schemas.ts';
	import type { ActionData } from '../../../../routes/(auth)/choose-company/$types';

	/**
	 * CompanyPicker (ADR 0079): the company to open, after the password of a person who works with more than one
	 * company (`signin`), or "Switch company" from a session (`switch`). The action lives at
	 * (auth)/choose-company/+page.server.ts. Each company is a full-width submit button of the one form posting its
	 * `membership_id`, so a choice works without JavaScript; the company the session is already in is off and says so.
	 * Go's refusals are the form's line; too many choices count Go's wait down, as sign-in does. A choice that ends in a
	 * redirect changed the session, so the other tabs reload (`announceSessionChange`).
	 */
	type Props = {
		companies: CompanyOption[];
		current: string | null;
		mode: 'signin' | 'switch';
		form?: ActionData | null;
	};
	let { companies, current, mode, form }: Props = $props();

	const answer = $derived<ActionFormResult<WaitExtras> | null | undefined>(form);
	const wait = createActionWait(() => answer);
	// the button pressed, so only it shows the spinner while the choice is sent
	let chosen = $state<string | null>(null);

	function onResult(result: ActionResult) {
		announceSessionChange(result);
		wait.restart(result.type === 'failure' ? result.data : null);
	}
</script>

<AuthCard
	title={$_('auth.chooseCompany.title')}
	subtitle={mode === 'switch'
		? $_('auth.chooseCompany.switchSubtitle')
		: $_('auth.chooseCompany.subtitle')}
>
	{#if companies.length === 0}
		<EmptyState
			icon={Building2}
			title={$_('auth.chooseCompany.none')}
			description={$_('auth.chooseCompany.noneHint')}
		/>
	{:else}
		<ActionForm
			id="choose-company-form"
			result={wait.shown(answer)}
			scoped={false}
			bannerValues={{ seconds: wait.remaining }}
			{onResult}
		>
			{#snippet children({ submitting })}
				<ul class="stack stack-tight" role="list">
					{#each companies as company (company.membership_id)}
						{@const isCurrent = company.membership_id === current}
						<li>
							<Button
								type="submit"
								name="membership_id"
								value={company.membership_id}
								variant="secondary"
								size="lg"
								class="w-full justify-between"
								disabled={isCurrent || submitting || wait.blocks}
								loading={submitting && chosen === company.membership_id}
								onclick={() => (chosen = company.membership_id)}
							>
								<span class="min-w-0 truncate">{company.company_name}</span>
								{#if isCurrent}<span class="caption text-muted-foreground">
										{$_('auth.chooseCompany.current')}
									</span>{/if}
							</Button>
						</li>
					{/each}
				</ul>
			{/snippet}
		</ActionForm>
	{/if}
	{#snippet footer()}
		{#if mode === 'switch'}
			<Button variant="link" size="sm" href={resolve('/(app)/home')}>
				{$_('auth.chooseCompany.back')}
			</Button>
		{:else}
			<Button variant="link" size="sm" href={resolve('/(auth)/signin')}>
				{$_('auth.chooseCompany.otherAccount')}
			</Button>
		{/if}
	{/snippet}
</AuthCard>
