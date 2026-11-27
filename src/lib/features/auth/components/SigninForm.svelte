<script lang="ts">
	import { untrack } from 'svelte';
	import { _ } from 'svelte-i18n';
	import type { ActionResult } from '$app/forms';
	import { resolve } from '$app/paths';
	import { announceSessionChange } from '#lib/features/auth/session-change.ts';
	import { SIGNIN_NOTICE_KEYS, signinNoticeOf, type SigninNotice } from '#lib/api/signin-notice.ts';
	import { Alert, AuthCard } from '#lib/components/ui/index.ts';
	import { ActionForm, PasswordField, TextField } from '#lib/components/form/index.ts';
	import { createCountdown } from '#lib/hooks/index.ts';
	import { Clock } from '#lib/icons/index.ts';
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
	 * once. The session ended is its own screen ("You were signed out", the same form); the password was changed is a
	 * line above the form; a suspended company (or person) is a screen in place of the form, with one way back.
	 */
	type Props = { form?: ActionData; notice?: unknown };
	let { form, notice }: Props = $props();

	// Said once: what the load handed over when the card appeared stays until the form answers. A later load that
	// names nothing (the cookie is gone by then) does not take the sentence away mid-read.
	const first = untrack(() => signinNoticeOf(notice));
	let said = $state<SigninNotice | null>(first);
	// the "you were signed out" screen stays what the card is until the person signs in
	const expired = first === 'session_expired';
	let dismissed = $state(false);

	/** The seconds Go asked to wait, when it said a real number (never zero, negative or NaN). */
	const waitOf = (seconds: unknown): number =>
		typeof seconds === 'number' && Number.isFinite(seconds) && seconds > 0 ? Math.ceil(seconds) : 0;

	// A first paint (no JavaScript yet, or a native POST) already shows the server's number: seeded from the form.
	const wait = createCountdown(
		untrack(() => waitOf((form as { retryAfterSeconds?: unknown } | undefined)?.retryAfterSeconds))
	);

	/** After the page applied the result: a lockout starts (or restarts) the countdown, any other result ends it. */
	function onResult(result: ActionResult) {
		// the form's own answer is the message now
		said = null;
		dismissed = false;
		// A sign-in changes the person the browser holds: the other tabs reload instead of collecting 409s.
		announceSessionChange(result);
		wait.start(
			result.type === 'failure'
				? waitOf((result.data as { retryAfterSeconds?: unknown })?.retryAfterSeconds)
				: 0
		);
	}

	// The lines that count seconds (a lockout, too many requests, a busy service), each with the plain line it
	// gives way to when Go sent no usable number.
	const WAIT_LINES: ReadonlyMap<string, string> = new Map([
		['auth.errors.accountLocked', 'auth.signin.lockedLater'],
		['auth.errors.rateLimitedWait', 'auth.errors.rateLimited'],
		['auth.errors.serviceBusyWait', 'errors.code.service_busy']
	]);
	// What a waiting line says: the seconds while they count, "try again now" after, and the plain line without a number.
	const shown = $derived.by(() => {
		// A wrong password carries the tries left before the lockout (Go: `attempts_left`, 9..1, never 0).
		const left = (form as { attemptsLeft?: unknown } | undefined)?.attemptsLeft;
		if (
			form?.formErrorKey === 'auth.errors.invalidCredentials' &&
			typeof left === 'number' &&
			left > 0
		)
			return { ...form, formErrorKey: 'auth.errors.invalidCredentialsLeft' };
		const plain = form?.formErrorKey ? WAIT_LINES.get(form.formErrorKey) : undefined;
		if (!form || plain === undefined || wait.remaining > 0) return form;
		return { ...form, formErrorKey: wait.elapsed ? 'auth.signin.canRetryNow' : plain };
	});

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
			{#if said === 'password_changed'}<Alert variant="info" role="none"
					>{$_(SIGNIN_NOTICE_KEYS[said])}</Alert
				>{/if}
		</div>
		<ActionForm
			id="signin-form"
			result={shown}
			scoped={false}
			wide
			submitLabel={$_('auth.signin.submit')}
			submitDisabled={wait.remaining > 0}
			bannerValues={{
				seconds: wait.remaining,
				attempts: (form as { attemptsLeft?: number } | undefined)?.attemptsLeft ?? 0
			}}
			{onResult}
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
		{#snippet footer()}
			<a
				href={resolve('forgot-password')}
				class="text-primary-text underline underline-offset-2 hover:no-underline"
				>{$_('auth.signin.forgotPassword')}</a
			>
		{/snippet}
	</AuthCard>
{/if}
