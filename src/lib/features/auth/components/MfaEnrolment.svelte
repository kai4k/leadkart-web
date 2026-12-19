<script lang="ts">
	import { _ } from 'svelte-i18n';
	import { resolve } from '$app/paths';
	import type { ActionResult } from '$app/forms';
	import { announceContextChange } from '#lib/api/operator-scope.ts';
	import { OneTimeSecret } from '#lib/components/data/index.ts';
	import ActionForm from '#lib/components/form/ActionForm.svelte';
	import { Alert, AuthCard } from '#lib/components/ui/index.ts';
	import { Button } from '#lib/components/ui/button/index.ts';
	import { ShieldCheck } from '#lib/icons/index.ts';
	import type { ActionData, PageData } from '../../../../routes/(auth)/signin/setup/$types';
	import { createMfaAnswer, type MfaAnswer } from '../mfa-answer.svelte.ts';
	import MfaCodeField from '#lib/components/form/MfaCodeField.svelte';
	import QrCode from './QrCode.svelte';
	import RecoveryCodes from './RecoveryCodes.svelte';

	/**
	 * MfaEnrolment: setting up the second factor during sign-in ((auth)/signin/setup). Three screens in order: scan or
	 * type the key and prove it with a code; the ten recovery codes, shown this once; then on into the app. A reload
	 * after the codes says they were already shown.
	 */
	let { data, form }: { data: PageData; form?: ActionData } = $props();

	const codes = $derived(form && 'recoveryCodes' in form ? form.recoveryCodes : null);
	const next = $derived(
		form && 'next' in form ? form.next : data.state === 'done' ? data.next : null
	);
	const failure = $derived(form && !('recoveryCodes' in form) ? (form as MfaAnswer) : undefined);
	const answer = createMfaAnswer(() => failure);

	const NEXT_HREFS = {
		'/home': () => resolve('/(app)/home'),
		'/must-change-password': () => resolve('/(app)/must-change-password'),
		'/choose-company': () => resolve('/(auth)/choose-company')
	} as const;

	/** The key in fours, the way it is typed into an app. */
	const grouped = (secret: string): string => secret.match(/.{1,4}/g)?.join(' ') ?? secret;

	function onResult(result: ActionResult) {
		// the first code opened a session: the other tabs reload instead of collecting 409s
		if (result.type === 'success' && result.data?.next !== '/choose-company')
			announceContextChange('session');
		answer.onResult(result);
	}
</script>

{#if next}
	<AuthCard
		title={$_('auth.mfa.recovery.title')}
		subtitle={codes ? $_('auth.mfa.recovery.subtitle') : $_('auth.mfa.setup.shownOnce')}
		icon={ShieldCheck}
		note={codes ? undefined : $_('auth.mfa.setup.shownOnceHint')}
	>
		{#if codes}<RecoveryCodes {codes} />{/if}
		<Button size="lg" class="w-full" href={NEXT_HREFS[next]()}>
			{codes ? $_('auth.mfa.recovery.saved') : $_('auth.mfa.setup.continue')}
		</Button>
	</AuthCard>
{:else}
	<AuthCard title={$_('auth.mfa.setup.title')} subtitle={$_('auth.mfa.setup.subtitle')}>
		{#if data.state === 'enrol'}
			<QrCode value={data.otpauthUri} label={$_('auth.mfa.setup.qrLabel')} />
			<OneTimeSecret
				value={data.secret}
				display={grouped(data.secret)}
				label={$_('auth.mfa.setup.secretLabel')}
				copyLabel={$_('auth.mfa.setup.copySecret')}
				testId="mfa-secret"
			/>
			<ActionForm
				id="mfa-setup-form"
				action="?/confirm"
				result={answer.shown}
				scoped={false}
				wide
				submitLabel={$_('auth.mfa.setup.submit')}
				submitDisabled={answer.blocks}
				bannerValues={answer.values}
				{onResult}
			>
				{#snippet children({ fieldError })}
					<MfaCodeField error={fieldError('code')} />
				{/snippet}
			</ActionForm>
		{:else if data.state === 'unavailable'}
			<Alert variant="destructive">{$_(data.errorKey)}</Alert>
		{/if}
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
{/if}
