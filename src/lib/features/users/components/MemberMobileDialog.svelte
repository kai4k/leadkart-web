<script lang="ts">
	/**
	 * An admin sets a member's mobile (lane OW). Only a number set at the Administrator tier assigns the customers an
	 * import named by it, so this is where that happens for a member already in the team; blank clears the number.
	 * Go replaces the profile whole: the member's other texts travel as read (`setMemberMobileMutation`). Go says why a
	 * number is refused: another member's is `mobile_taken` on the field, a caller below the tier `admin_tier_required`.
	 */
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { FormDialog, TextField } from '#lib/components/form/index.ts';
	import { displayName } from '#lib/features/auth/index.ts';
	import { setMemberMobileMutation } from '../queries';
	import { memberMobileFormSchema } from '../schemas';
	import type { MemberMobileForm, MemberProfile, UserDto } from '../types';

	type Props = {
		open: boolean;
		onOpenChange: (open: boolean) => void;
		member: MemberProfile & Pick<UserDto, 'first_name' | 'last_name' | 'email' | 'mobile'>;
	};
	let { open = $bindable(false), onOpenChange, member }: Props = $props();

	const mutation = setMemberMobileMutation();
	// The component outlives the surface: detach the observer when it opens or closes, so a late failure toasts.
	useResetOnChange(() => open, mutation);

	async function onSubmit(values: MemberMobileForm) {
		await mutation.mutateAsync({ member, mobile: values.mobile });
	}
</script>

<FormDialog
	bind:open
	{onOpenChange}
	title={`${displayName(member)}'s mobile`}
	description="Customers imported with this number are assigned to them. Leave it empty to remove the number."
	submitLabel="Save mobile"
	schema={memberMobileFormSchema}
	initial={() => ({ mobile: member.mobile ?? '' })}
	{onSubmit}
	formId="member-mobile-form"
	validateOn="blur"
>
	{#snippet fields(form)}
		<TextField
			label="Mobile"
			name="mobile"
			format="phone"
			bind:value={form.values.mobile}
			error={form.errors.mobile}
		/>
	{/snippet}
</FormDialog>
