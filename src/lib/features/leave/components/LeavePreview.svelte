<script lang="ts">
	/** What the span being asked for would cost, and why it would be refused. */
	import { Alert } from '#lib/components/ui/index.ts';
	import { formatDate } from '#lib/utils/format.ts';
	import { previewQuery } from '../queries';
	import type { ApplyForm } from '../schemas';
	import { dayLabel } from '../view-models';

	let { values }: { values: ApplyForm } = $props();

	const query = previewQuery(() => ({
		leave_type_id: values.leave_type_id,
		from_date: values.from_date,
		to_date: values.to_date,
		from_half: values.from_half,
		to_half: values.to_half
	}));

	const REFUSALS: Record<string, string> = {
		insufficient_balance: 'Your balance does not cover this.',
		leave_overlaps: 'You already have leave on these days.',
		no_working_days: 'These days are all off already.',
		crosses_leave_year: 'Ask separately for each leave year.',
		half_day_not_allowed: 'This type cannot be taken in half days.'
	};
</script>

{#if query.data}
	{@const p = query.data}
	<div class="stack stack-tight" role="status" data-testid="leave-preview">
		<p>
			Uses {dayLabel(p.half_days)}{p.unlimited
				? ''
				: `; ${dayLabel(p.available_after_half_days)} left after it`}.
		</p>
		{#if p.holidays_in_range.length}
			<p class="text-muted-foreground">
				Holidays not counted: {p.holidays_in_range
					.map((h) => `${h.name} (${formatDate(h.date)})`)
					.join(', ')}
			</p>
		{/if}
		{#if p.refusal_code}
			<Alert variant="tray" tone="danger">
				{REFUSALS[p.refusal_code] ?? 'This request would be refused.'}
			</Alert>
		{/if}
	</div>
{/if}
