<script lang="ts">
	import { untrack } from 'svelte';
	import { _ } from 'svelte-i18n';
	import { z } from 'zod';
	import { ApiError, StepUpRequiredError } from '#lib/api/api-errors.ts';
	import FormDialog from '#lib/components/form/FormDialog.svelte';
	import MfaCodeField from '#lib/components/form/MfaCodeField.svelte';
	import StepUpField from '#lib/components/form/StepUpField.svelte';
	import { Button } from '#lib/components/ui/button/index.ts';
	import { normaliseCode } from '../mfa';
	import {
		confirmAuthenticatorMutation,
		regenerateRecoveryCodesMutation,
		startAuthenticatorMutation
	} from '../queries';
	import { createStepUp } from '../step-up.svelte.ts';
	import MfaSecretKey from './MfaSecretKey.svelte';
	import RecoveryCodes from './RecoveryCodes.svelte';

	/**
	 * TwoStepDialog: new recovery codes, or a new authenticator. Both ask the current second factor first; a new
	 * authenticator then shows its key and takes a code from it. The ten codes are shown once, here.
	 */
	let {
		open,
		kind,
		onOpenChange
	}: { open: boolean; kind: 'codes' | 'replace'; onOpenChange: (open: boolean) => void } = $props();

	const COPY = {
		codes: {
			title: 'account.security.twoStep.dialog.codes.title',
			description: 'account.security.twoStep.dialog.codes.description',
			submit: 'account.security.twoStep.dialog.codes.submit'
		},
		replace: {
			title: 'account.security.twoStep.dialog.replace.title',
			description: 'account.security.twoStep.dialog.replace.description',
			submit: 'account.security.twoStep.dialog.replace.submit'
		}
	} as const;

	const stepUp = createStepUp();
	const regenerate = regenerateRecoveryCodesMutation();
	const start = startAuthenticatorMutation();
	const confirm = confirmAuthenticatorMutation();

	let key = $state.raw<{ secret: string; otpauth_uri: string }>();
	let code = $state('');
	let codeError = $state<string | null>(null);
	// the refusal the code field shows; never read by a template
	let said: unknown;

	// each opening starts over, and a closed dialog holds no key
	$effect.pre(() => {
		const opening = open;
		untrack(() => {
			stepUp.reset();
			key = undefined;
			code = '';
			codeError = null;
			if (opening) stepUp.require();
		});
	});

	function refuse(line: string, refusal: unknown = new Error('mfa_code')): never {
		codeError = line;
		said = refusal;
		throw refusal;
	}

	async function prove(): Promise<readonly string[] | undefined> {
		const typed = normaliseCode(code);
		if (typed?.kind !== 'totp') refuse($_('auth.errors.mfaCodeFormat'));
		codeError = null;
		try {
			return (await confirm.mutateAsync(typed.code)).recovery_codes;
		} catch (refusal) {
			// the window lapsed while the key was on screen: the code field comes back, and says so itself
			if (refusal instanceof StepUpRequiredError) return void stepUp.require();
			if (!(refusal instanceof ApiError) || refusal.code !== 'mfa_code_invalid') throw refusal;
			code = '';
			const attempts = refusal.attemptsLeft ?? 0;
			return refuse(
				attempts > 0
					? $_('auth.errors.stepUpCodeInvalidLeft', { values: { attempts } })
					: $_('errors.code.mfa_code_invalid'),
				refusal
			);
		}
	}

	/** The codes once there are some; nothing while the new key waits for its first code. */
	async function submit(): Promise<readonly string[] | undefined> {
		if (stepUp.needed) await stepUp.submit(stepUp.code);
		if (kind === 'codes')
			return (await stepUp.watch(() => regenerate.mutateAsync(undefined))).recovery_codes;
		if (key) return prove();
		key = await stepUp.watch(() => start.mutateAsync(undefined));
		return undefined;
	}
</script>

<FormDialog
	{open}
	{onOpenChange}
	title={$_(COPY[kind].title)}
	description={$_(COPY[kind].description)}
	submitLabel={key ? $_('account.security.twoStep.dialog.replace.prove') : $_(COPY[kind].submit)}
	formId="two-step-form"
	schema={z.object({})}
	initial={() => ({})}
	onSubmit={submit}
	says={(error) => stepUp.says(error) || error === said}
	closeOnSuccess={false}
>
	{#snippet fields()}
		<StepUpField {stepUp} />
		{#if key}
			<MfaSecretKey secret={key.secret} otpauthUri={key.otpauth_uri} />
			<MfaCodeField name="code" error={codeError} bind:value={code} />
		{/if}
	{/snippet}
	{#snippet done(codes)}
		<div class="stack">
			<p class="body-sm">{$_('auth.mfa.recovery.subtitle')}</p>
			{#if codes}<RecoveryCodes {codes} />{/if}
			<Button onclick={() => onOpenChange(false)}>{$_('auth.mfa.recovery.saved')}</Button>
		</div>
	{/snippet}
</FormDialog>
