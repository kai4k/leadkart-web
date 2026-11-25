<script lang="ts">
	import { confirmLeave } from '#lib/hooks/use-leave-guard.svelte.ts';
	import PageHeader from '#lib/layouts/PageHeader.svelte';
	import { ACTION, session } from '#lib/features/auth/index.ts';
	import { Badge, Dropdown } from '#lib/components/ui/index.ts';
	import { Icon, ArrowLeft, MoreVertical, Edit, Trash2 } from '#lib/icons/index.ts';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import type { ProductDto } from '#lib/features/inventory/schemas.ts';
	import {
		drugScheduleBadge,
		expiryStatus,
		stockLevelBadge,
		activeBadge
	} from '#lib/features/inventory/view-models.ts';

	type Props = {
		product: ProductDto;
		onEdit: () => void;
		onDelete: () => void;
	};
	let { product, onEdit, onDelete }: Props = $props();
	const mayCatalog = $derived(session.canAny(...ACTION.catalogManage));

	const sched = $derived(drugScheduleBadge(product.drug_schedule));
	const stock = $derived(stockLevelBadge(product));
	const expiry = $derived(expiryStatus(product.earliest_expiry_at));
	const active = $derived(activeBadge(product));
	function back() {
		// not-a-guard: the back arrow; capabilities only hide edit / delete
		if (confirmLeave()) goto(resolve('inventory'));
	}
</script>

<PageHeader title={product.brand_name}>
	{#snippet leading()}
		<button
			type="button"
			class="caption text-muted-foreground hover:text-foreground cluster cluster-tight self-start"
			onclick={back}
		>
			<Icon icon={ArrowLeft} size="xs" /> Back to inventory
		</button>
	{/snippet}
</PageHeader>

<header class="stack stack-tight">
	<div class="cluster cluster-spread items-start">
		<div class="stack stack-tight min-w-0">
			{#if product.generic_name}
				<p class="body-base text-muted-foreground truncate">{product.generic_name}</p>
			{/if}
			<div class="cluster cluster-tight pt-2">
				<Badge variant="info">{product.product_category}</Badge>
				{#if product.product_type}
					<Badge variant="neutral">{product.product_type}</Badge>
				{/if}
				<span data-testid="drug-schedule-pill">
					<Badge variant={sched.variant}>{sched.label}</Badge>
				</span>
				<Badge variant={active.variant}>{active.label}</Badge>
			</div>
		</div>

		<div class="cluster cluster-tight shrink-0">
			<div class="stack stack-tight items-end">
				<div class="cluster cluster-tight">
					<span data-testid="stock-pill">
						<Badge variant={stock.variant}>{stock.label}</Badge>
					</span>
					<span class="body-base text-foreground tabular-nums" data-testid="stock-count">
						{product.total_quantity_available} units
					</span>
				</div>
				{#if expiry}
					<span data-testid="expiry-pill">
						<Badge variant={expiry.variant}>{expiry.label}</Badge>
					</span>
				{/if}
			</div>

			<Dropdown.Root>
				<Dropdown.Trigger variant="ghost" size="icon" aria-label="More actions">
					<Icon icon={MoreVertical} size="sm" />
				</Dropdown.Trigger>
				<Dropdown.Menu>
					{#if mayCatalog}
						<Dropdown.Item onSelect={onEdit}>
							<Icon icon={Edit} size="sm" /> Edit
						</Dropdown.Item>
						<Dropdown.Separator />
						<Dropdown.Item variant="danger" onSelect={onDelete}>
							<Icon icon={Trash2} size="sm" /> Delete
						</Dropdown.Item>
					{/if}
				</Dropdown.Menu>
			</Dropdown.Root>
		</div>
	</div>
</header>
