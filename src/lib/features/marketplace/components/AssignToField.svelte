<script lang="ts">
	/**
	 * Who will work a bought lead, optional: only members Go would accept are offered. Rendered only for a buyer who holds
	 * `crm.leads.assign` (the buy dialog and the cart); left empty, the company's distribution rules decide.
	 */
	import OwnerField from '#lib/components/form/OwnerField.svelte';
	import { createMemberPicker } from '#lib/features/users/index.ts';

	let { value, onValueChange }: { value: string; onValueChange: (value: string) => void } =
		$props();

	const picker = createMemberPicker('lead', { activeOnly: true });
</script>

<OwnerField
	label="Assign to (optional)"
	name="assign_to_membership_id"
	{value}
	{onValueChange}
	{picker}
	hint="Left empty, your distribution rules decide."
	clearable
/>
