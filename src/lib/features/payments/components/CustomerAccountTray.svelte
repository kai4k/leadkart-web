<script lang="ts">
	/**
	 * A customer's credit position as a status tray: how much they owe against their limit, how much of it is overdue and
	 * whether the confirm gate would hold their next order. Calm and quiet when they are in good standing; the tray is
	 * tinted (and says so in words) only when they are over the limit, overdue or on hold. A person who holds
	 * `orders.credit.manage` can change the terms, limit and hold from here. The sheet is fetched once the page is idle (so the
	 * first open does not wait on it), and not with the lead's first load.
	 */
	import LazyComponent from '#lib/components/layout/LazyComponent.svelte';
	import { Alert, Button } from '#lib/components/ui/index.ts';
	import { P, session } from '#lib/features/auth/index.ts';
	import { CREDIT_STATE_LABEL, customerAccountQuery } from '#lib/features/orders/index.ts';
	import { formatDate, formatMoney } from '#lib/utils/format.ts';
	import { balanceText } from '#lib/utils/balance-text.ts';

	let { leadId }: { leadId: string } = $props();

	const canRead = $derived(session.canAny(P.ordersPaymentsRead));
	const canManage = $derived(session.canAny(P.ordersCreditManage));
	const account = customerAccountQuery(
		() => leadId,
		() => canRead
	);
	let editing = $state(false);
</script>

{#if account.data}
	{@const a = account.data}
	<section aria-label="Customer credit" data-testid="customer-account">
		<Alert variant="tray" tone={a.state === 'ok' ? 'neutral' : 'danger'}>
			<p class="font-semibold" data-testid="customer-account-state">
				{CREDIT_STATE_LABEL[a.state]}
			</p>
			<p class="text-muted-foreground text-meta">
				{balanceText(a.exposure_paise)}{a.effective_limit_paise > 0
					? ` of ${formatMoney(a.effective_limit_paise)}`
					: ' (no limit)'}
				· {a.effective_terms_days}-day terms{a.overdue_paise > 0
					? ` · ${formatMoney(a.overdue_paise)} overdue since ${a.oldest_due_on ? formatDate(a.oldest_due_on) : 'earlier'}`
					: ''}
			</p>
			{#if a.hold === 'on' && a.hold_reason}
				<p class="mt-1">On hold: {a.hold_reason}</p>
			{/if}
			{#if canManage}
				<div class="mt-2">
					<Button size="sm" variant="secondary" onclick={() => (editing = true)}>
						Change credit
					</Button>
				</div>
			{/if}
		</Alert>
	</section>
	{#if canManage}
		<LazyComponent
			load={() => import('./CustomerAccountSheet.svelte')}
			when={editing}
			preload
			onerror={() => (editing = false)}
			props={{
				account: a,
				open: editing,
				onOpenChange: (o: boolean) => {
					if (!o) editing = false;
				}
			}}
		/>
	{/if}
{/if}
