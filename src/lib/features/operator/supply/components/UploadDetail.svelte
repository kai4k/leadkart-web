<script lang="ts">
	/** One uploaded file: what it added, where those contacts stand, and the approval that verifies the rest. */
	import QueryState from '#lib/components/feedback/QueryState.svelte';
	import DetailPane, { detailSkeleton } from '#lib/components/layout/DetailPane.svelte';
	import { Alert, Badge, Button, DescriptionList } from '#lib/components/ui/index.ts';
	import { attributionName, memberNamesQuery } from '#lib/features/users/index.ts';
	import { tiersQuery, uploadQuery } from '../queries';
	import {
		approvalFacts,
		uploadApproval,
		uploadBadge,
		uploadFacts,
		uploadStateFacts
	} from '../view-models';
	import ApproveUploadDialog from './ApproveUploadDialog.svelte';

	let { id }: { id: string } = $props();

	const upload = uploadQuery(() => id);
	const tiers = tiersQuery();
	const names = memberNamesQuery(() => {
		const u = upload.data;
		if (!u) return [];
		return u.approval
			? [u.uploaded_by_membership_id, u.approval.by]
			: [u.uploaded_by_membership_id];
	});
	const who = (membershipId: string) => attributionName(names.data ?? new Map(), membershipId);

	let approving = $state(false);
</script>

<QueryState
	query={upload}
	noun="upload"
	notFound="This upload is no longer available."
	skeleton={detailSkeleton}
>
	{#snippet children(u)}
		{@const state = uploadBadge(u)}
		{@const approval = uploadApproval(u)}
		{@const states = uploadStateFacts(u)}
		<DetailPane testId="upload-detail">
			{#snippet title()}{u.file_name}{/snippet}
			{#snippet badge()}<Badge variant={state.tone}>{state.label}</Badge>{/snippet}

			{#if approval.progress}
				<Alert variant="tray" tone="info">{approval.progress}</Alert>
			{/if}
			<DescriptionList items={uploadFacts(u, who)} />
			{#if states.length > 0}
				<div class="flex flex-col gap-2">
					<h3 class="heading-sm">Where its contacts stand</h3>
					<DescriptionList items={states} />
				</div>
			{/if}
			{#if u.approval}
				<div class="flex flex-col gap-2">
					<h3 class="heading-sm">Approval</h3>
					<DescriptionList items={approvalFacts(u.approval, who)} />
				</div>
			{/if}

			{#snippet footer()}
				{#if approval.canApprove}
					<Button disabled={!tiers.data} onclick={() => (approving = true)}>
						Approve as verified
					</Button>
				{/if}
			{/snippet}
		</DetailPane>

		<ApproveUploadDialog bind:open={approving} {id} tiers={tiers.data ?? []} />
	{/snippet}
</QueryState>
