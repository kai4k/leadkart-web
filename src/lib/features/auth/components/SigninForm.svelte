<script lang="ts">
	import { onDestroy, untrack } from 'svelte';
	import { _ } from 'svelte-i18n';
	import type { ActionResult } from '$app/forms';
	import { announceSessionChange } from '#lib/features/auth/session-change.ts';
	import { SIGNIN_NOTICE_KEYS, signinNoticeOf, type SigninNotice } from '#lib/api/signin-notice.ts';
	import { Alert, AuthCard } from '#lib/components/ui/index.ts';
	import { TextField, type ActionFormResult } from '#lib/components/form/index.ts';
	import ActionForm from '#lib/components/form/ActionForm.svelte';
	import PasswordField from '#lib/components/form/PasswordField.svelte';
	import { Clock } from '#lib/icons/index.ts';
	import { createActionWait, type WaitExtras } from '../action-wait.svelte.ts';
	import { createSignInCaptcha } from '../signin-captcha.svelte.ts';
	import type { ActionData } from '../../../../routes/(auth)/signin/$types';
	import SuspendedCard, { type Suspension } from './SuspendedCard.svelte';

	/**
	 * SigninForm: the sign-in screen and the screens that are sign-in again. The action lives at
	 * (auth)/signin/+page.server.ts; the `form` prop is its last result (validation errors, a refused login, the
	 * lockout). Three outcomes (ADR 0053): a redirect to /must-change-password, a redirect to /home (or `?next=`), or a
	 * 423 with `retryAfterSeconds`, which this card counts down: the button stays off until the wait is over, and the
	 * banner shows the seconds left. Too many requests (429) and a busy service (503) count down the same way in their
	 * own words; nothing is ever retried on its own. `?email=` prefills the field (an admin-initiated invite).
	 *
	 * `notice` is why the person is here again: the page's server load took it from the one-word cookie the BFF left,
	 * once. The session ended is its own screen ("You were signed out", the same form); the password was changed, and a
	 * sign-in on another device that ended this one (one device at a time), are a line above the form; a suspended
	 * company (or person) is a screen in place of the form, with one way back.
	 */
	type Props = { form?: ActionData; notice?: unknown };
	let { form, notice }: Props = $props();

	// Said once: what the load handed over when the card appeared stays until the form answers. A later load that
	// names nothing (the cookie is gone by then) does not take the sentence away mid-read.
	const first = untrack(() => signinNoticeOf(notice));
	let said = $state<SigninNotice | null>(first);
	// the "you were signed out" screen stays what the card is until the person signs in
	const expired = first === 'session_expired';
	// the notices said as a line above the ordinary form
	const LINE_NOTICES: ReadonlySet<SigninNotice> = new Set([
		'password_changed',
		'session_replaced',
		'temporary_password_expired',
		// ADR 0079: the company choice after the password ran out (or was used): sign in again
		'company_choice_expired',
		'mfa_expired'
	]);
	let dismissed = $state(false);

	const captcha = createSignInCaptcha();
	onDestroy(() => captcha.dispose());

	// the action's answer, typed with the extras it may carry (`failForm`'s third argument): no cast to read them
	const answer = $derived<
		ActionFormResult<WaitExtras & { attemptsLeft: number }> | null | undefined
	>(captcha.explain(form));
	const wait = createActionWait(() => answer);

	async function addCaptcha(formData: FormData) {
		const { payload } = await captcha.take();
		if (payload) formData.set('captcha', payload);
	}

	/** After the page applied the result: a lockout starts (or restarts) the countdown, any other result ends it. */
	function onResult(result: ActionResult) {
		// the form's own answer is the message now
		said = null;
		dismissed = false;
		// A sign-in changes the person the browser holds: the other tabs reload instead of collecting 409s.
		announceSessionChange(result);
		// the challenge went with this try: the next one needs its own
		if (result.type !== 'redirect') captcha.renew();
		wait.restart(result.type === 'failure' ? captcha.explain(result.data) : null);
	}

	// A wrong password carries the tries left before the lockout (Go: `attempts_left`, 9..1, never 0).
	const attemptsLeft = $derived(
		typeof answer?.attemptsLeft === 'number' && answer.attemptsLeft > 0 ? answer.attemptsLeft : 0
	);
	// What a waiting line says: the seconds while they count, "try again now" after, and the plain line without a number.
	const shown = $derived(
		answer?.formErrorKey === 'auth.errors.invalidCredentials' && attemptsLeft > 0
			? { ...answer, formErrorKey: 'auth.errors.invalidCredentialsLeft' }
			: wait.shown(answer)
	);

	// Go refuses a person whose company (or own sign-in) is off only AFTER the password verified: the form's answer
	// or the notice then becomes the screen (never a line that reads like a wrong password).
	const SUSPENSIONS: ReadonlyMap<string, Suspension> = new Map([
		['auth.errors.tenantSuspended', 'company_suspended'],
		['auth.errors.tenantNotActive', 'company_inactive'],
		['auth.errors.accountSuspended', 'account']
	]);
	const NOTICE_SUSPENSIONS: ReadonlyMap<SigninNotice, Suspension> = new Map([
		['tenant_suspended', 'company_suspended'],
		['tenant_not_active', 'company_inactive']
	]);
	const suspension = $derived(
		dismissed
			? null
			: (SUSPENSIONS.get(form?.formErrorKey ?? '') ??
					(said ? NOTICE_SUSPENSIONS.get(said) : null) ??
					null)
	);
</script>

{#if suspension}
	<SuspendedCard
		kind={suspension}
		onback={() => {
			dismissed = true;
			said = null;
		}}
	/>
{:else}
	<AuthCard
		title={expired ? $_('auth.signin.expired.title') : $_('auth.signin.title')}
		subtitle={expired ? $_('auth.signin.expired.subtitle') : $_('auth.signin.subtitle')}
		icon={expired ? Clock : undefined}
		note={$_('auth.signin.note')}
	>
		<!-- The region is in the page before its text (one inserted together with its text is often not announced); it
	     takes no room of its own, so an empty one leaves no gap in the card. -->
		<div role="status" class="contents">
			{#if said && LINE_NOTICES.has(said)}<Alert variant="info" role="none">
					{$_(SIGNIN_NOTICE_KEYS[said])}
				</Alert>{/if}
		</div>
		<ActionForm
			id="signin-form"
			result={shown}
			scoped={false}
			wide
			submitLabel={$_('auth.signin.submit')}
			submitDisabled={wait.blocks}
			bannerValues={{ seconds: wait.remaining, attempts: attemptsLeft }}
			{onResult}
			prepare={addCaptcha}
			onEngage={captcha.prepare}
		>
			{#snippet children({ fieldError, value })}
				<TextField
					label={$_('auth.signin.email')}
					name="email"
					format="email"
					autocomplete="username"
					required
					value={String(value('email') ?? '')}
					error={fieldError('email')}
				/>
				<PasswordField
					label={$_('auth.signin.password')}
					name="password"
					autocomplete="current-password"
					required
					error={fieldError('password')}
				/>
			{/snippet}
		</ActionForm>
		<div role="status" class="contents">
			{#if captcha.waiting}<p class="caption text-muted-foreground">
					{$_('auth.signin.checking')}
				</p>{/if}
		</div>
	</AuthCard>
{/if}
