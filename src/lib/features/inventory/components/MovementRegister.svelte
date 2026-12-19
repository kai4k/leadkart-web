<script lang="ts">
	/** Every stock change in the company (`/inventory/movements`): a row opens its medicine's ledger. */
	import { ListRow } from '#lib/components/data/index.ts';
	import { Badge } from '#lib/components/ui/index.ts';
	import { attributionName, memberNamesQuery } from '#lib/features/users/index.ts';
	import { createListState } from '#lib/hooks/index.ts';
	import { formatDateTime } from '#lib/utils/format.ts';
	import { movementRegisterList } from '../queries';
	import { movementColumns, MOVEMENTS_LIST } from '../register-config';
	import { movementRegisterParams } from '../register-view-models';
	import type { MovementRegisterRow } from '../schemas';
	import { movementLine } from '../view-models';
	import RegisterApp from './RegisterApp.svelte';

	let { id }: { id?: string } = $props();

	const listState = createListState(MOVEMENTS_LIST);
	const movements = movementRegisterList(() =>
		movementRegisterParams(listState.filters.filters, listState.sort.value)
	);
	listState.readBack(() => movements);

	const names = memberNamesQuery(() =>
		movements.items.flatMap((m) => (m.actor_membership_id ? [m.actor_membership_id] : []))
	);
	const nameOf = (membershipId: string) => attributionName(names.data ?? new Map(), membershipId);
	const columns = $derived(movementColumns(nameOf));

	// a link may name one medicine or batch: no bar field holds them, so they show as chips
	const chips = $derived(
		(
			[
				['product_id', 'Medicine', movements.items[0]?.product_name ?? 'One medicine'],
				['batch_id', 'Batch', movements.items[0]?.batch_number || 'One batch']
			] as const
		)
			.filter(([key]) => listState.filters.filters[key])
			.map(([key, label, value]) => ({
				key,
				label,
				value,
				onRemove: () => listState.filters.clearFilter(key)
			}))
	);
</script>

{#snippet rowContent(m: MovementRegisterRow, href: (m: MovementRegisterRow) => string)}
	{@const line = movementLine(m, nameOf)}
	<ListRow href={href(m)}>
		{#snippet title()}{m.product_name}{/snippet}
		{#snippet sub()}{formatDateTime(m.occurred_at)} · {m.batch_number} · {line.by}{/snippet}
		{#snippet amount()}
			<span class="flex flex-col items-end gap-0.5">
				<span>{line.change}</span>
				<Badge variant={line.variant} size="sm">{line.label}</Badge>
			</span>
		{/snippet}
	</ListRow>
{/snippet}

<RegisterApp
	view="movements"
	{id}
	rows={movements}
	{listState}
	{columns}
	noun="stock changes"
	empty={{ title: 'No stock changes yet', description: 'Each change appears here.' }}
	noMatch={{ title: 'No stock change matches', description: 'Change the filters.' }}
	rowQuery={() => ({ tab: 'ledger' })}
	{chips}
	{rowContent}
/>
