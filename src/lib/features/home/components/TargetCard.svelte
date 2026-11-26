<script lang="ts">
	/**
	 * TargetCard: a rep's month against their target. The percent is the number; the meter is the same thing drawn;
	 * under it the amounts in words (sold of target, what is left, days left and the daily pace needed).
	 */
	import { _ } from 'svelte-i18n';
	import { Progress } from '#lib/components/ui/index.ts';
	import { formatMoneyShort } from '#lib/utils/format.ts';
	import { monthName } from '../meter-widgets.ts';
	import type { WidgetProps } from '../widget-props.ts';
	import Widget from './Widget.svelte';

	let { slot, data }: WidgetProps<'target'> = $props();

	const pct = $derived(
		data.target_paise > 0 ? Math.round((data.sold_paise / data.target_paise) * 100) : 0
	);
	const left = $derived(Math.max(0, data.target_paise - data.sold_paise));
	const perDay = $derived(data.days_left > 0 ? Math.ceil(left / data.days_left) : 0);
</script>

<Widget {slot} title={$_('home.target.title')} meta={monthName(data.period)}>
	<p class="text-foreground text-2xl font-semibold tabular-nums">{pct}%</p>
	<Progress
		variant="meter"
		label={$_('home.target.meter')}
		valueLabel={$_('home.target.value', {
			values: {
				sold: formatMoneyShort(data.sold_paise),
				target: formatMoneyShort(data.target_paise)
			}
		})}
		value={data.sold_paise}
		max={Math.max(1, data.target_paise)}
	/>
	<p class="text-muted-foreground text-meta">
		{$_('home.target.togo', { values: { amount: formatMoneyShort(left) } })}
	</p>
	{#snippet footer()}
		<span class="text-muted-foreground text-meta">
			{$_('home.target.days', { values: { days: data.days_left } })}
			{#if perDay > 0}{' · '}{$_('home.target.pace', {
					values: { amount: formatMoneyShort(perDay) }
				})}{/if}
		</span>
	{/snippet}
</Widget>
