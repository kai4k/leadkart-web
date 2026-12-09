<script lang="ts">
	/**
	 * An admin resets someone's forgotten password (ADR 0078). LeadKart sends no email: Go answers a random temporary
	 * password ONCE, the admin reads it out by phone, and the person must choose their own at the next sign-in. Used for a
	 * company's member (`/v1/users/{id}/password-resets`) and for LeadKart staff's person (`/v1/platform/persons/{id}/...`):
	 * the caller hands in the mutation that knows which.
	 *
	 * A login is (company, email) (ADR 0079 amendment, 2026-12-09). A company admin resets their own company's login.
	 * LeadKart staff hand in the person's current `companies`: each is listed, every one ticked, and the temporary
	 * password is set on the ticked ones only (at least one).
	 *
	 * Bringing a leaver back (`/v1/users/{id}/reactivate`, re-review 2) is the same act on the wire: a fresh temporary
	 * password for this company's login, shown once. It is `mode="reactivate"` of this dialog, never a second copy: only
	 * the words differ (`COPY`).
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
	import { Button, toast } from '#lib/components/ui/index.ts';
	import { Checkbox } from '#lib/components/ui/checkbox/index.ts';
	import * as Field from '#lib/components/ui/field/index.ts';
	import { ConflictError } from '#lib/api/errors.ts';
	import { codeCopy } from '#lib/api/code-copy.ts';
	import type { ReactivateUserAnswer, TemporaryPassword } from '../schemas';

	/** What either act answers: this company's (or the ticked companies') temporary password. */
	type Answer = TemporaryPassword | ReactivateUserAnswer;
	/** Whose password, and for LeadKart staff the memberships whose login gets it (none: the caller's own company). */
	type Target = { id: string; membershipIds?: string[] };
	type Company = { id: string; name: string };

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
		mutation: { mutateAsync: (target: Target) => Promise<Answer>; reset: () => void };
		/** LeadKart staff's reset: the person's current companies (a membership id each), listed and all ticked. */
		companies?: readonly Company[];
	};
	let {
		open = $bindable(false),
		onOpenChange,
		id,
		name,
		mode = 'reset',
		mutation,
		companies = []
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
				'They come back with a temporary password, shown once. Tell it to them by phone.',
			submit: 'Reactivate',
			variant: 'primary',
			formId: 'reactivate-member-form',
			explain:
				'Every password they had here before stays refused, and they are signed out on every device. At the next sign-in they must choose a new password. The temporary password works for 24 hours; after that you reset it.',
			settled: 'user_already_active'
		}
	};
	const copy = $derived(COPY[mode]);

	// The component outlives the surface: detach the observer when it opens or closes, so the answer is dropped too.
	useResetOnChange(() => open, { reset: () => mutation.reset() });

	// staff tick the companies whose login gets the password: at least one; a company admin has none to tick
	const schema = $derived(
		z.object({
			membership_ids:
				companies.length > 0
					? z.array(z.string()).min(1, 'form.errors.pickCompany')
					: z.array(z.string())
		})
	);

	async function onSubmit(values: { membership_ids: string[] }): Promise<Answer | void> {
		try {
			return await mutation.mutateAsync(
				companies.length > 0 ? { id, membershipIds: values.membership_ids } : { id }
			);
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
	initial={() => ({ membership_ids: companies.map((c) => c.id) })}
	{onSubmit}
	validateOn="blur"
	closeOnSuccess={false}
	{done}
	formId={copy.formId}
	guardLeave={false}
>
	{#snippet fields(form)}
		<p class="body-sm text-muted-foreground">{copy.explain}</p>
		{#if companies.length > 0}
			{@const ticked = form.values.membership_ids ?? []}
			<Field.Set
				name="membership_ids"
				aria-invalid={form.errors.membership_ids ? true : undefined}
				aria-describedby={form.errors.membership_ids ? 'reset-companies-error' : undefined}
			>
				<Field.Legend variant="label">Companies</Field.Legend>
				<Field.Description>
					The temporary password signs in to the ticked companies only.
				</Field.Description>
				<Field.Group class="gap-2">
					{#each companies as c (c.id)}
						<Field.Field orientation="horizontal">
							<Checkbox
								id={`reset-company-${c.id}`}
								aria-label={c.name}
								checked={ticked.includes(c.id)}
								onCheckedChange={(on) => {
									form.values.membership_ids = on
										? [...ticked, c.id]
										: ticked.filter((t) => t !== c.id);
									form.clearIfValid('membership_ids');
								}}
							/>
							<Field.Label for={`reset-company-${c.id}`} class="font-normal">{c.name}</Field.Label>
						</Field.Field>
					{/each}
				</Field.Group>
				{#if form.errors.membership_ids}
					<Field.Error id="reset-companies-error">{form.errors.membership_ids}</Field.Error>
				{/if}
			</Field.Set>
		{/if}
	{/snippet}
</FormDialog>

{#snippet done(result: Answer)}
	<div class="stack stack-relaxed">
		<OneTimeSecret
			value={result.temporary_password}
			copyLabel="Copy temporary password"
			testId="temporary-password"
		>
			Shown only now. Give it to {name} by phone, then close this. It cannot be shown again, and it works
			for 24 hours.
		</OneTimeSecret>
		<div class="cluster">
			<Button onclick={() => onOpenChange(false)}>Done</Button>
		</div>
	</div>
{/snippet}
