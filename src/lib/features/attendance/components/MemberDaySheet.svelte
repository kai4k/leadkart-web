<script lang="ts">
	/** One member's day from the register: its status and times, their sign-ins and (a manager) a correction. */
	import { Badge, Button, DescriptionList, Sheet } from '#lib/components/ui/index.ts';
	import { P, session } from '#lib/features/auth/index.ts';
	import { usePhoneShell } from '#lib/layouts/shell-bottom-slot.svelte.ts';
	import { formatDate, formatDateTime } from '#lib/utils/format.ts';
	import type { DayRow } from '../schemas';
	import { correctionWindow, dayStatus, hours } from '../view-models';
	import CorrectionDialog from './CorrectionDialog.svelte';
	import SignInList from './SignInList.svelte';

	let { row, date, onClose }: { row: DayRow; date: string; onClose: () => void } = $props();

	const phone = usePhoneShell();
	const status = $derived(dayStatus(row.status));
	// one's own sign-ins need no permission; only a manager corrects someone else's day
	const reads = $derived(
		row.member.id === session.principal?.membershipId || session.can(P.peopleAttendanceRecord)
	);
	const corrects = $derived(
		session.canAny(P.peopleAttendanceManage, P.peopleAttendanceManageAll) &&
			row.member.id !== session.principal?.membershipId &&
			date >= correctionWindow(new Date()).min.toString()
	);
	let correcting = $state(false);
</script>

<Sheet.Root open onOpenChange={(open) => !open && onClose()}>
	<Sheet.Content side={phone.current ? 'bottom' : 'right'} size="md">
		<Sheet.Header>
			<Sheet.Title>{row.member.name}</Sheet.Title>
			<Sheet.Description>{formatDate(date)}</Sheet.Description>
		</Sheet.Header>
		<Sheet.Body class="stack">
			<div><Badge variant={status.variant}>{status.label}</Badge></div>
			<DescriptionList
				items={[
					{ label: 'Started at', value: row.started_at && formatDateTime(row.started_at) },
					{ label: 'Ended at', value: row.ended_at && formatDateTime(row.ended_at) },
					{ label: 'Late by', value: row.late_minutes ? hours(row.late_minutes) : '' },
					{ label: 'Worked', value: row.worked_minutes ? hours(row.worked_minutes) : '' },
					{ label: 'Leave', value: row.leave_type_code }
				].filter((f) => f.value)}
			/>
			{#if corrects}
				<div>
					<Button variant="secondary" onclick={() => (correcting = true)}>
						Request a correction
					</Button>
				</div>
			{/if}
			{#if reads}
				<h3>Sign-ins</h3>
				<SignInList member={row.member.id} {date} />
			{/if}
		</Sheet.Body>
	</Sheet.Content>
</Sheet.Root>

<CorrectionDialog
	open={correcting}
	onOpenChange={(o) => (correcting = o)}
	member={row.member}
	{date}
/>
