<script lang="ts">
	/**
	 * An admin resets someone's forgotten password (ADR 0078). LeadKart sends no email: Go answers a random temporary
	 * password ONCE, the admin reads it out by phone, and the person must choose their own at the next sign-in. Used for a
	 * company's member (`/v1/users/{id}/password-resets`) and for LeadKart staff's person (`/v1/platform/persons/{id}/...`):
	 * the caller hands in the mutation that knows which.
	 *
	 * The password is a one-time secret. It is only ever the surface's result (`closeOnSuccess={false}` + `done`): the form
	 * surface drops it on close and on open, the mutation is built with `gcTime: 0` and reset here on every open or close,
	 * so it never reaches the query cache, `page.state`, a URL, a log or a toast.
	 */
	import { z } from 'zod';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { FormDialog } from '#lib/components/form/index.ts';
	import { Alert, Button } from '#lib/components/ui/index.ts';
	import CopyButton from '#lib/components/ui/CopyButton.svelte';
	import type { TemporaryPassword } from '../schemas';

	type Props = {
		open: boolean;
		onOpenChange: (open: boolean) => void;
		/** Whose password it resets (a membership or person id, whichever the mutation's routes take). */
		id: string;
		/** Who it is for, named in the title and the hand-over line. */
		name: string;
		/** The caller's `resetPasswordMutation` (it knows the routes): `mutateAsync` answers the password, `reset` detaches. */
		mutation: { mutateAsync: (id: string) => Promise<TemporaryPassword>; reset: () => void };
	};
	let { open = $bindable(false), onOpenChange, id, name, mutation }: Props = $props();

	// The component outlives the surface: detach the observer when it opens or closes, so the answer is dropped too.
	useResetOnChange(() => open, { reset: () => mutation.reset() });

	const schema = z.object({});

	async function onSubmit(): Promise<TemporaryPassword> {
		return mutation.mutateAsync(id);
	}
</script>

<FormDialog
	bind:open
	{onOpenChange}
	title={`Reset ${name}'s password`}
	description="A temporary password is shown once. Tell it to them by phone."
	submitLabel="Reset password"
	submitVariant="destructive"
	{schema}
	initial={() => ({})}
	{onSubmit}
	closeOnSuccess={false}
	{done}
	formId="reset-password-form"
	guardLeave={false}
>
	{#snippet fields()}
		<p class="body-sm text-muted-foreground">
			Their current password stops working and they are signed out on every device. At the next
			sign-in they must choose a new password. The temporary password works for 24 hours; after that
			you reset it again.
		</p>
	{/snippet}
</FormDialog>

{#snippet done(result: TemporaryPassword)}
	<div class="stack stack-relaxed">
		<Alert variant="tray" tone="neutral">
			Shown only now. Give it to {name} by phone, then close this. It cannot be shown again, and it works
			for 24 hours.
		</Alert>
		<div class="cluster material-trough rounded-md px-3 py-2">
			<code class="font-mono body-lg select-all break-all" data-testid="temporary-password"
				>{result.temporary_password}</code
			>
			<CopyButton value={result.temporary_password} label="Copy temporary password" />
		</div>
		<div class="cluster">
			<Button onclick={() => onOpenChange(false)}>Done</Button>
		</div>
	</div>
{/snippet}
