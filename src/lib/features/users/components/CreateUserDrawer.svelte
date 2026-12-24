<!-- src/lib/features/users/components/CreateUserDrawer.svelte -->
<script lang="ts">
	import { passwordPolicyHint, type PolicyRules } from '#lib/utils/password-policy.ts';
	import { session } from '#lib/features/auth/index.ts';
	import { oneShot } from '#lib/utils/one-shot.ts';
	import { _ } from 'svelte-i18n';
	import type { z } from 'zod';
	import { codeCopy } from '#lib/api/code-copy.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { Alert, Button } from '#lib/components/ui/index.ts';
	import { Combobox, FormSheet, TextareaField, TextField } from '#lib/components/form/index.ts';
	import PasswordField from '#lib/components/form/PasswordField.svelte';
	import { createUserMutation } from '#lib/features/users/queries.ts';
	import { createDirectoryPicker } from '#lib/features/users/directory-picker.svelte.ts';
	import { createUserRequestSchema } from '#lib/features/users/schemas.ts';
	import { createUserOutcome } from '#lib/features/users/view-models.ts';

	type Props = {
		open: boolean;
		onOpenChange: (open: boolean) => void;
		/**
		 * The policy of the company the password is FOR when it is not the caller's own: an operator acting in a tenant
		 * scope adds into the scoped company (Go user_create.go checks the target company's policy). Absent = the
		 * caller's own company.
		 */
		passwordPolicy?: PolicyRules;
		/**
		 * Offered only to a caller who may bring a member back: when the person is an inactive member already (409
		 * `user_already_member`, which names no member) the sheet says so and this takes them to the inactive members,
		 * searched by the email typed, where the member pane's own Reactivate lives (one flow; the pane says why when this
		 * caller may not bring that member back). Absent: the refusal promises no action.
		 */
		onReturning?: (email: string) => void;
	};

	let { open = $bindable(false), onOpenChange, passwordPolicy, onReturning }: Props = $props();

	/** Held by the form surface: dropped on close, on open, and when stale. */
	type Added = ReturnType<typeof createUserOutcome>;

	const mutation = createUserMutation();
	// Who the new member may report to: a member still with the company (a switched-off one may manage) found by Go's
	// directory search as the name is typed, never the whole company read on open (RW3-M4). Go decides rank and depth
	// (`manager_not_eligible`).
	const managers = createDirectoryPicker(() => ({
		status: 'all',
		keep: (m) => m.status !== 'left'
	}));
	// the policy of the company the person is added to: the scoped company's (an operator in a tenant scope), else the
	// caller's own, both as the server provides them
	const hint = $derived(
		passwordPolicyHint(passwordPolicy ?? session.capabilities?.password_policy, $_)
	);
	// The component outlives the surface: detach the observer(s) when it opens or closes, so a late failure toasts.
	useResetOnChange(() => open, mutation);

	// the banner on screen says "this person is a member already": read from the line shown now, never from a
	// flag an earlier refusal left behind
	const saysReturning = (banner: string | null) =>
		banner !== null && banner === codeCopy('user_already_member');

	async function onSubmit(values: z.output<typeof createUserRequestSchema>): Promise<Added> {
		return createUserOutcome(await mutation.mutateAsync(oneShot(values)));
	}
</script>

<FormSheet
	bind:open
	{onOpenChange}
	title="Add team member"
	description="They sign in with this email and the initial password you set. Roles can be assigned after creation."
	submitLabel="Create user"
	schema={createUserRequestSchema}
	initial={() => ({
		email: '',
		password: '',
		first_name: '',
		last_name: '',
		manager_id: '',
		manager_reason: '',
		mobile: ''
	})}
	{onSubmit}
	closeOnSuccess={false}
	{done}
	formId="create-user-form"
	validateOn="blur"
>
	{#snippet fields(form)}
		{#if onReturning && saysReturning(form.bannerError)}
			<div class="cluster">
				<Button type="button" variant="secondary" onclick={() => onReturning(form.values.email)}>
					Find them in Team
				</Button>
			</div>
		{/if}
		<TextField
			label="Email"
			name="email"
			format="email"
			bind:value={form.values.email}
			required
			error={form.errors.email}
		/>
		<TextField
			label="First name"
			name="first_name"
			bind:value={form.values.first_name}
			required
			maxlength={100}
			error={form.errors.first_name}
		/>
		<TextField
			label="Last name"
			name="last_name"
			bind:value={form.values.last_name}
			required
			maxlength={100}
			error={form.errors.last_name}
		/>
		<!-- lane OW: a mobile set here is the admin's, so customers imported for this number are assigned to the member -->
		<TextField
			label="Mobile (optional)"
			name="mobile"
			format="phone"
			bind:value={() => form.values.mobile ?? '', (v) => (form.values.mobile = v)}
			hint="Customers imported with this number are assigned to them."
			error={form.errors.mobile}
		/>
		<PasswordField
			label="Initial password"
			name="password"
			autocomplete="new-password"
			bind:value={form.values.password}
			required
			{hint}
			error={form.errors.password}
		/>
		<p class="caption text-muted-foreground">
			The user must change this at first sign-in, and it works for 24 hours; after that you reset
			it.
		</p>
		<!-- ADR 0076 G4d: placed under that manager by the rules of "Reports to"; a refusal adds nobody.
			A creator who may not search the directory (403) gets no field, not a silent "No manager" list. -->
		{#if !managers.failed}
			<Combobox
				label="Reports to (optional)"
				name="manager_id"
				placeholder="No manager"
				options={managers.options}
				value={form.values.manager_id}
				onValueChange={(v) => (form.values.manager_id = v)}
				onInput={managers.setQuery}
				loading={managers.loading}
				emptyState={managers.emptyState}
				error={form.errors.manager_id}
				clearable
			/>
		{/if}
		{#if form.values.manager_id}
			<TextareaField
				label="Reason (optional, kept in the member's reporting history)"
				name="manager_reason"
				bind:value={() => form.values.manager_reason ?? '', (v) => (form.values.manager_reason = v)}
				error={form.errors.manager_reason}
				maxlength={500}
			/>
		{/if}
	{/snippet}
</FormSheet>

{#snippet done(success: Added, { again }: { again: () => void })}
	{#if success}
		<Alert variant="success">
			Member added. They sign in to your company with the temporary password you set.
		</Alert>
		<div class="cluster mt-4">
			<Button variant="ghost" onclick={again}>Add another</Button>
			<Button onclick={() => onOpenChange(false)}>Done</Button>
		</div>
	{/if}
{/snippet}
