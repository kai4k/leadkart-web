<script lang="ts">
	/**
	 * A leaver's work (ADR 0076 L3-L6, G4e): deactivation never moved their leads or open tasks, so they wait here
	 * until a team lead reassigns them. Each kind is read in the caller's scope and shown to a caller who may read and
	 * reassign it. Composed here, in the routes, because the leads and tasks features already depend on users: the
	 * Team and hierarchy apps are handed these panels as the member's "Hand over work" tab.
	 */
	import { HandoverLeadsPanel } from '#lib/features/leads/lead-handover-exports.ts';
	import { TasksHandoverPanel } from '#lib/features/tasks/task-handover-exports.ts';
	import type { MemberHandover } from '#lib/features/users/index.ts';

	let { membershipId, name, leads, tasks }: MemberHandover = $props();
</script>

{#if leads}<HandoverLeadsPanel {membershipId} {name} />{/if}
{#if tasks}<TasksHandoverPanel {membershipId} {name} />{/if}
