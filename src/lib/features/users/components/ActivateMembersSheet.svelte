<script lang="ts">
	/**
	 * Activate switched-off members (ADR 0079): the company's Inactive members (narrowed by the Team page's search and
	 * role) in a table whose rows are ticked, then "Activate selected" or "Activate all" (every switched-off member,
	 * loaded or not). The sheet stays busy while Go is called, then closes and the result opens with each temporary
	 * password, shown once. The passwords are this sheet's activation's own; closing the result forgets them.
	 * A side sheet on a desk, a bottom sheet on a phone.
	 */
	import * as Sheet from '#lib/components/ui/sheet/index.ts';
	import { EmptyState } from '#lib/components/ui/index.ts';
	import type { DataTableColumn } from '#lib/components/data/index.ts';
	import PickTable from '#lib/components/data/PickTable.svelte';
	import { displayName } from '#lib/features/auth/index.ts';
	import { getShellBottomSlot } from '#lib/layouts/shell-bottom-slot.svelte.ts';
	import { Users } from '#lib/icons/index.ts';
	import { formatDate } from '#lib/utils/format.ts';
	import { createActivation } from '../activation.svelte.ts';
	import { useActivationLeaveGuard } from '../activation-guard.svelte.ts';
	import { activateMembersMutation, membersList } from '../queries';
	import type { UserDto } from '../types';
	import { memberRow } from '../view-models-team';
	import ActivationResultDialog from './ActivationResultDialog.svelte';

	type Props = {
		open: boolean;
		onOpenChange: (open: boolean) => void;
		/** The Team page's search, role and import: the sheet lists the switched-off members they narrow to. */
		filters: { q?: string; role?: string; import_id?: string };
		/** Every switched-off member of the company: what "Activate all" takes. */
		count: number;
		roleNames: ReadonlyMap<string, string>;
		/** Where focus goes when the result closes (the sheet, its opener, closed before it opened). */
		onResultCloseAutoFocus?: (event: Event) => void;
	};
	let { open, onOpenChange, filters, count, roleNames, onResultCloseAutoFocus }: Props = $props();

	const list = membersList(() => ({ status: 'inactive', filters }));
	const activation = createActivation(activateMembersMutation());
	// leaving mid-run, or with passwords on screen not yet saved, asks first (review I2)
	useActivationLeaveGuard(() => activation);
	const phone = $derived(getShellBottomSlot()?.phone ?? false);

	/** The names the sheet showed when it acted: a member Go skipped is named as the caller saw them. */
	let shown = $state.raw<ReadonlyMap<string, string>>(new Map());

	const columns: DataTableColumn<UserDto>[] = [
		{ id: 'name', header: 'Name', accessor: (m) => displayName(m), primary: true },
		{ id: 'email', header: 'Email', accessor: (m) => m.email },
		{
			id: 'roles',
			header: 'Roles',
			accessor: (m) => memberRow(m, roleNames).roles,
			hideBelow: 'md'
		},
		{
			id: 'joined',
			header: 'Joined',
			accessor: (m) => (m.joined_at ? formatDate(m.joined_at) : '—'),
			hideBelow: 'lg'
		}
	];

	async function activate(ids: string[]) {
		shown = new Map(list.items.map((m) => [m.membership_id, displayName(m)]));
		await (ids.length > 0 ? activation.selected(ids) : activation.all());
		onOpenChange(false);
	}
</script>

{#snippet empty()}
	<EmptyState
		icon={Users}
		title="No switched-off members"
		description="Nobody here matches the Team page's search and role."
	/>
{/snippet}

<!-- busy: nothing closes the sheet while Go is called (the busy veto) -->
<Sheet.Root {open} busy={activation.running} {onOpenChange}>
	<Sheet.Content
		side={phone ? 'bottom' : 'right'}
		size="lg"
		class={phone ? 'max-h-[90dvh]' : undefined}
		onCloseAutoFocus={(e) => {
			// the result has taken the focus: closing the sheet does not take it back
			if (activation.done) e.preventDefault();
		}}
	>
		<Sheet.Header class="border-border border-b pe-14">
			<Sheet.Title>Activate members</Sheet.Title>
			<Sheet.Description>
				Each one gets a temporary password, shown once, unless they already sign in to another
				company.
			</Sheet.Description>
		</Sheet.Header>
		<Sheet.Body>
			<PickTable
				{list}
				{columns}
				getRowId={(m) => m.membership_id}
				resetKey={JSON.stringify(filters)}
				noun="switched-off members"
				caption="Switched-off members"
				rowLabel={(m) => displayName(m)}
				{empty}
				mayAct
				selectedLabel={(n) => `Activate selected (${n})`}
				allLabel={`Activate all (${count})`}
				onPick={activate}
				busy={activation.running}
			/>
		</Sheet.Body>
	</Sheet.Content>
</Sheet.Root>

<!-- opened once the sheet has closed: one overlay at a time -->
{#if !open}
	<ActivationResultDialog
		{activation}
		nameOf={(id) => shown.get(id)}
		onCloseAutoFocus={onResultCloseAutoFocus}
	/>
{/if}
