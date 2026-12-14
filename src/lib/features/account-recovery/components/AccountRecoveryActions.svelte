<script lang="ts">
	/**
	 * An admin's two credential actions on one account (ADR 0078), as the buttons of a detail pane's footer and the
	 * dialogs they open: change the sign-in email, or reset the password (a one-time temporary password). The Team app
	 * (a company admin, a member) and the People app (LeadKart staff, a person) both draw it and hand in their own
	 * gateway calls (`target`); whether it is offered at all is the caller's rule. The dialogs are fetched when
	 * first opened, so their code stays out of the apps' shared chunk.
	 */
	import LazyComponent from '#lib/components/layout/LazyComponent.svelte';
	import { Button } from '#lib/components/ui/index.ts';
	import { Icon, KeyRound, Mail } from '#lib/icons/index.ts';
	import { loadResetPasswordDialog } from '../lazy';
	import { changeEmailMutation, resetPasswordMutation } from '../queries';
	import type { RecoveryTarget, ResetCompany } from '../types';

	type Props = {
		/** the owning screen's gateway calls and cache keys: they name the routes */
		target: RecoveryTarget;
		/** whose account: the id the routes take (a membership or a person) */
		id: string;
		/** who, named in the dialogs */
		name: string;
		/** the address now */
		email: string;
		/** LeadKart staff's reset: the person's current companies, listed and all ticked (a login is (company, email)) */
		companies?: readonly ResetCompany[];
		/** false holds the reset (e.g. while the companies it lists are still loading, or there are none) */
		canReset?: boolean;
	};
	let { target, id, name, email, companies, canReset = true }: Props = $props();

	// the target is one owning screen's constant: the mutations are made once
	// svelte-ignore state_referenced_locally
	const changeEmail = changeEmailMutation(target);
	// svelte-ignore state_referenced_locally
	const resetPassword = resetPasswordMutation(target);

	let changingEmail = $state(false);
	let resettingPassword = $state(false);
</script>

<span class="flex flex-wrap gap-2">
	<Button variant="secondary" onclick={() => (changingEmail = true)}>
		<Icon icon={Mail} size="sm" /> Change email
	</Button>
	<Button variant="secondary" disabled={!canReset} onclick={() => (resettingPassword = true)}>
		<Icon icon={KeyRound} size="sm" /> Reset password
	</Button>
</span>
<LazyComponent
	load={() => import('./ChangeEmailDialog.svelte')}
	when={changingEmail}
	onerror={() => (changingEmail = false)}
	props={{
		open: changingEmail,
		onOpenChange: (o: boolean) => (changingEmail = o),
		id,
		name,
		currentEmail: email,
		reach: target.reach,
		mutation: changeEmail
	}}
/>
<LazyComponent
	load={loadResetPasswordDialog}
	when={resettingPassword}
	onerror={() => (resettingPassword = false)}
	props={{
		open: resettingPassword,
		onOpenChange: (o: boolean) => (resettingPassword = o),
		id,
		name,
		companies,
		mutation: resetPassword
	}}
/>
