<script lang="ts">
	/**
	 * An admin resets someone's forgotten password (ADR 0078). LeadKart sends no email: Go answers a random temporary
	 * password ONCE, the admin reads it out by phone, and the person must choose their own at the next sign-in. Used for a
	 * company's member (`/v1/users/{id}/password-resets`) and for LeadKart staff's person (`/v1/platform/persons/{id}/...`):
	 * the caller hands in the mutation that knows which.
	 *
	 * Bringing a leaver back (`/v1/users/{id}/reactivate`, re-review 2) is the same act on the wire: a fresh temporary
	 * password, shown once (none for a person Active in another company: `person_existed`, they keep their sign-in). It is `mode="reactivate"` of this dialog, never a second copy: only the words differ (`COPY`).
	 * If the member was already brought back meanwhile (409 `user_already_active`) nothing was issued: a neutral toast,
	 * the dialog closes, and the caller's mutation has re-read the member.
	 *
	 * The password is a one-time secret. It is only ever the surface's result (`closeOnSuccess={false}` + `done`): the form
	 * surface drops it on close and on open, the mutation is built with `gcTime: 0` and reset here on every open or close,
	 * so it never reaches the query cache, `page.state`, a URL, a log or a toast.
	 */
	import { z } from 'zod';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { FormDialog } from '#lib/components/form/index.ts';
	import { OneTimeSecret } from '#lib/components/data/index.ts';
	import { Alert, Button, toast } from '#lib/components/ui/index.ts';
	import { ConflictError } from '#lib/api/errors.ts';
	import { codeCopy } from '#lib/api/code-copy.ts';
	import type { ReactivateUserAnswer, TemporaryPassword } from '../schemas';

	/** What either act answers: a reset's password, or a reactivation's (none when the person keeps their sign-in). */
	type Answer = TemporaryPassword | ReactivateUserAnswer;

	type Mode = 'reset' | 'reactivate';
	type Props = {
		open: boolean;
		onOpenChange: (open: boolean) => void;
		/** Whose password it resets (a membership or person id, whichever the mutation's routes take). */
		id: string;
		/** Who it is for, named in the title and the hand-over line. */
		name: string;
		/** `reset` a forgotten password (default); `reactivate` a leaver, who comes back with a fresh one. */
		mode?: Mode;
		/** The caller's mutation (it knows the routes): `mutateAsync` answers the password, `reset` detaches. */
		mutation: { mutateAsync: (id: string) => Promise<Answer>; reset: () => void };
	};
	let {
		open = $bindable(false),
		onOpenChange,
		id,
		name,
		mode = 'reset',
		mutation
	}: Props = $props();

	/** What differs between the two acts: only words, one place. */
	const COPY: Record<
		Mode,
		{
			title: (name: string) => string;
			description: string;
			submit: string;
			variant: 'primary' | 'destructive';
			formId: string;
			explain: string;
			/** The conflict that means "already done": nothing was issued; said calmly, and the dialog closes. */
			settled?: string;
		}
	> = {
		reset: {
			title: (who) => `Reset ${who}'s password`,
			description: 'A temporary password is shown once. Tell it to them by phone.',
			submit: 'Reset password',
			variant: 'destructive',
			formId: 'reset-password-form',
			explain:
				'Their current password stops working and they are signed out on every device. At the next sign-in they must choose a new password. The temporary password works for 24 hours; after that you reset it again.'
		},
		reactivate: {
			title: (who) => `Reactivate ${who}`,
			description:
				'They come back with a temporary password, shown once, unless they already sign in to another company. Tell it to them by phone.',
			submit: 'Reactivate',
			variant: 'primary',
			formId: 'reactivate-member-form',
			explain:
				'Every password they had before stays refused, and they are signed out on every device. At the next sign-in they must choose a new password. The temporary password works for 24 hours; after that you reset it. A person who already has a sign-in keeps it instead: no password is issued.',
			settled: 'user_already_active'
		}
	};
	const copy = $derived(COPY[mode]);

	// The component outlives the surface: detach the observer when it opens or closes, so the answer is dropped too.
	useResetOnChange(() => open, { reset: () => mutation.reset() });

	const schema = z.object({});

	async function onSubmit(): Promise<Answer | void> {
		try {
			return await mutation.mutateAsync(id);
		} catch (err) {
			// the act was already done meanwhile: nothing was issued and the caller's mutation has read the member again;
			// say it calmly and let go
			const { settled } = copy;
			if (settled && err instanceof ConflictError && err.code === settled) {
				const line = codeCopy(settled);
				if (line) toast(line);
				onOpenChange(false);
				return;
			}
			throw err;
		}
	}
</script>

<FormDialog
	bind:open
	{onOpenChange}
	title={copy.title(name)}
	description={copy.description}
	submitLabel={copy.submit}
	submitVariant={copy.variant}
	{schema}
	initial={() => ({})}
	{onSubmit}
	closeOnSuccess={false}
	{done}
	formId={copy.formId}
	guardLeave={false}
>
	{#snippet fields()}
		<p class="body-sm text-muted-foreground">{copy.explain}</p>
	{/snippet}
</FormDialog>

{#snippet done(result: Answer)}
	<div class="stack stack-relaxed">
		{#if result.temporary_password && !('person_existed' in result && result.person_existed)}
			<OneTimeSecret
				value={result.temporary_password}
				copyLabel="Copy temporary password"
				testId="temporary-password"
			>
				Shown only now. Give it to {name} by phone, then close this. It cannot be shown again, and it
				works for 24 hours.
			</OneTimeSecret>
		{:else}
			<!-- the person keeps the sign-in they have (another company, ADR 0079): nothing was issued -->
			<Alert variant="success" data-testid="keeps-sign-in">
				{name} is back. They sign in with their existing password.
			</Alert>
		{/if}
		<div class="cluster">
			<Button onclick={() => onOpenChange(false)}>Done</Button>
		</div>
	</div>
{/snippet}
