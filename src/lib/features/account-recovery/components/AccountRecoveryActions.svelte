<script lang="ts">
	/**
	 * An admin's two credential actions on one account (ADR 0078), as the buttons of a detail pane's footer and the
	 * dialogs they open: change the sign-in email, or reset the password (a one-time temporary password). The Team app
	 * (a company admin, a member) and the People app (LeadKart staff, a person) both draw it and hand in the two
	 * mutations for their own routes; whether it is offered at all is the caller's rule.
	 */
	import type { ComponentProps } from 'svelte';
	import { Button } from '#lib/components/ui/index.ts';
	import { Icon, KeyRound, Mail } from '#lib/icons/index.ts';
	import ChangeEmailDialog from './ChangeEmailDialog.svelte';
	import ResetPasswordDialog from './ResetPasswordDialog.svelte';

	type Props = {
		/** whose account: the id the mutations' routes take (a membership or a person) */
		id: string;
		/** who, named in the dialogs */
		name: string;
		/** the address now */
		email: string;
		changeEmail: ComponentProps<typeof ChangeEmailDialog>['mutation'];
		resetPassword: ComponentProps<typeof ResetPasswordDialog>['mutation'];
	};
	let { id, name, email, changeEmail, resetPassword }: Props = $props();

	let changingEmail = $state(false);
	let resettingPassword = $state(false);
</script>

<span class="flex flex-wrap gap-2">
	<Button variant="secondary" onclick={() => (changingEmail = true)}>
		<Icon icon={Mail} size="sm" /> Change email
	</Button>
	<Button variant="secondary" onclick={() => (resettingPassword = true)}>
		<Icon icon={KeyRound} size="sm" /> Reset password
	</Button>
</span>
<ChangeEmailDialog
	bind:open={changingEmail}
	onOpenChange={(o) => (changingEmail = o)}
	{id}
	{name}
	currentEmail={email}
	mutation={changeEmail}
/>
<ResetPasswordDialog
	bind:open={resettingPassword}
	onOpenChange={(o) => (resettingPassword = o)}
	{id}
	{name}
	mutation={resetPassword}
/>
