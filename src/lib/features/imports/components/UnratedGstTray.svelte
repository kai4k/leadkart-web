<script lang="ts">
	/**
	 * Review's warning, before anything is sent: the GST % values the rows use that the company has no active rate for
	 * (12% or 28%, which GST 2.0 removed, or a rate not added yet). Go lands each such medicine incomplete
	 * (`gst_rate_not_active`). The company's rates are the product form's own read (Stock's `gstRatesQuery`), asked only
	 * when the rows carry a GST %; while they are unread, or cannot be read, nothing is said.
	 *
	 * A Review always mounts the tray: its live region is on the page, empty, before the rates arrive, so a screen
	 * reader hears the sentence when it appears (a region inserted with its text is often not announced). The visible
	 * tray is a note beside it, not a second live region.
	 */
	import { Alert } from '#lib/components/ui/index.ts';
	import { cn } from '#lib/utils/cn.ts';
	import { gstRatesQuery } from '#lib/features/inventory/index.ts';
	import { unratedPercents, unratedText } from '../gst-rates.ts';

	let { values, class: className }: { values: readonly string[]; class?: string } = $props();

	const rates = gstRatesQuery(() => values.length > 0);
	const percents = $derived(
		rates.data ? unratedPercents(values, new Set(rates.data.map((rate) => rate.rate_bps))) : []
	);
	const text = $derived(percents.length > 0 ? unratedText(percents) : '');
</script>

<p class="sr-only" aria-live="polite">{text}</p>
{#if text}
	<!-- one line beside Review's summary (compact): the table keeps the room it fits in -->
	<Alert
		variant="tray"
		tone="warning"
		compact
		role="note"
		class={cn('shrink-0', className)}
		data-testid="import-unrated-gst"
	>
		{text}
	</Alert>
{/if}
