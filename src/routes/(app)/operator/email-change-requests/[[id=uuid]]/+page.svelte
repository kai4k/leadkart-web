<script lang="ts">
	import { page } from '$app/state';
	import { StaffEmailChanges } from '#lib/features/operator/people/app.ts';
	import { EmailChangePane, emailChangeRow } from '#lib/features/email-change-requests/staff.ts';
</script>

<svelte:head><title>People · LeadKart</title></svelte:head>

<StaffEmailChanges id={page.params.id} row={emailChangeRow}>
	{#snippet pane({ request, decisions, onGone })}
		<EmailChangePane {request} {decisions} staff {onGone} />
	{/snippet}
</StaffEmailChanges>
