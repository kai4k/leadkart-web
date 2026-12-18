<script lang="ts">
	/**
	 * One follow-up of the worklist (W3 lists 4, Task 4): who to reach and when. The row opens its lead; beside it, in
	 * reach of one tap, are Call and WhatsApp (`ContactActions`), Done and Reschedule. Red is only a time that has
	 * passed. A person who may not manage leads sees the facts and the call links, no step.
	 */
	import { ContactActions, ListRow } from '#lib/components/data/index.ts';
	import { Badge, Button } from '#lib/components/ui/index.ts';
	import { AlarmClock, Check, Icon } from '#lib/icons/index.ts';
	import type { FollowUpRowVm } from '../view-models';

	type Props = {
		row: FollowUpRowVm;
		href: string;
		current: boolean;
		onclick: (event: MouseEvent) => void;
		/** the chat's opening text (the caller's own words) */
		whatsappText: string;
		/** Done and Reschedule are offered only to a person who may manage leads */
		canAct: boolean;
		/** Done is on its way */
		busy: boolean;
		onDone: () => void;
		onReschedule: () => void;
	};
	let { row, href, current, onclick, whatsappText, canAct, busy, onDone, onReschedule }: Props =
		$props();
</script>

<ListRow {href} {onclick} {current}>
	{#snippet title()}{row.leadName}{/snippet}
	{#snippet sub()}{[row.city, row.typeLabel].filter(Boolean).join(' · ')}{/snippet}
	{#snippet meta()}{[row.notes, row.ownerName].filter(Boolean).join(' · ')}{/snippet}
	{#snippet amount()}
		<Badge variant={row.overdue ? 'danger' : 'neutral'} title={row.dueExact}>
			<time datetime={row.dueAt}>{row.dueLabel}</time>
		</Badge>
	{/snippet}
	{#snippet trailing()}
		<span class="inline-flex shrink-0 items-center gap-1">
			<ContactActions phone={row.phone} name={row.leadName} {whatsappText} />
			{#if canAct}
				<Button
					variant="secondary"
					size="icon-sm"
					aria-label={`Done: ${row.leadName}`}
					title="Done"
					loading={busy}
					onclick={onDone}
				>
					<Icon icon={Check} size="xs" />
				</Button>
				<Button
					variant="secondary"
					size="icon-sm"
					aria-label={`Reschedule: ${row.leadName}`}
					title="Reschedule"
					onclick={onReschedule}
				>
					<Icon icon={AlarmClock} size="xs" />
				</Button>
			{/if}
		</span>
	{/snippet}
</ListRow>
