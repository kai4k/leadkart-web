<script lang="ts">
	/** Merge a duplicate into this lead. It cannot be undone, so the person types the name that goes away. */
	import { TextField } from '#lib/components/form/index.ts';
	import { ConfirmDialog } from '#lib/components/ui/index.ts';
	import { phoneLabel } from '#lib/utils/indian-formats.ts';
	import { mergeLeadMutation } from '../queries';
	import type { CrmLeadDto, DuplicateLead } from '../schemas';
	import { STAGE_LABEL } from '../view-models';

	type Props = {
		lead: CrmLeadDto;
		loser: DuplicateLead | null;
		open: boolean;
		onOpenChange: (open: boolean) => void;
	};
	let { lead, loser, open = $bindable(false), onOpenChange }: Props = $props();

	const merge = mergeLeadMutation();
	// typed over, and cleared again on each open and each other duplicate
	let typed = $derived.by(() => {
		void [open, loser?.id];
		return '';
	});
	const summary = (l: {
		contact_name: string;
		phone_e164?: string | null;
		city?: string;
		stage: string;
	}) =>
		[l.contact_name, phoneLabel(l.phone_e164), l.city, STAGE_LABEL[l.stage as CrmLeadDto['stage']]]
			.filter(Boolean)
			.join(' · ');
</script>

<ConfirmDialog
	bind:open
	{onOpenChange}
	title="Merge into this lead"
	description="Calls, reminders and contacts move to the lead you keep. The other lead is closed for good."
	confirmLabel="Merge into this lead"
	variant="danger"
	loading={merge.isPending}
	confirmDisabled={typed.trim().toLowerCase() !== loser?.contact_name.trim().toLowerCase()}
	onConfirm={() => {
		if (!loser) return;
		merge.mutate({ id: lead.id, loserId: loser.id }, { onSuccess: () => (open = false) });
	}}
>
	{#snippet body()}
		{#if loser}
			<p class="body-sm">Keep: {summary(lead)}</p>
			<p class="body-sm">Close: {summary(loser)}</p>
			<TextField
				label={`Type "${loser.contact_name}" to merge`}
				name="confirm"
				bind:value={typed}
			/>
		{/if}
	{/snippet}
</ConfirmDialog>
