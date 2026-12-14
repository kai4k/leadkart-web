<script lang="ts">
	/**
	 * Review's GST tray, before anything is sent (`gst-check.svelte.ts`), one compact line beside Review's summary:
	 *
	 *   - while the company's GST rates are still being set up (Go seeds them a moment after the company is made), it says
	 *     so with a Refresh; the Review holding it keeps its commit off until the rates land;
	 *   - else, the GST % values the rows use that the company has no active rate for (12% or 28%, which GST 2.0 removed,
	 *     or a rate not added yet): Go lands each such medicine incomplete (`gst_rate_not_active`). It links to the
	 *     company's GST rates for a caller who may open them ("Manage GST rates" only for one who may change them).
	 *
	 * While the rates are unread, or cannot be read, nothing is said.
	 *
	 * A Review always mounts the tray: its live region is on the page, empty, before the rates arrive, so a screen reader
	 * hears the sentence when it appears (a region inserted with its text is often not announced). The visible tray is a
	 * note beside it, not a second live region.
	 */
	import { resolve } from '$app/paths';
	import { canSee, NAV_ROUTES } from '#lib/config/nav.ts';
	import { Alert, Button } from '#lib/components/ui/index.ts';
	import { P, session } from '#lib/features/auth/index.ts';
	import { cn } from '#lib/utils/cn.ts';
	import type { GstCheck } from '../gst-check.svelte.ts';
	import { unratedText } from '../gst-rates.ts';

	let { check, id, class: className }: { check: GstCheck; id?: string; class?: string } = $props();

	const SETTING_UP = "Your company's GST rates are still being set up. Try again in a moment.";
	const text = $derived(
		check.settingUp ? SETTING_UP : check.unrated.length > 0 ? unratedText(check.unrated) : ''
	);
	const mayOpen = $derived(
		canSee(session.capabilities, NAV_ROUTES.tenantGstRates, session.inTenantContext)
	);
	const linkLabel = $derived(
		session.can(P.companySettingsTaxManage) ? 'Manage GST rates' : 'GST rates'
	);
</script>

<p class="sr-only" aria-live="polite">{text}</p>
{#if text}
	<!-- one line beside Review's summary (compact): the table keeps the room it fits in -->
	<Alert
		variant="tray"
		tone="warning"
		compact
		role="note"
		{id}
		class={cn('shrink-0', className)}
		data-testid={check.settingUp ? 'import-gst-setting-up' : 'import-unrated-gst'}
	>
		<span class="flex flex-wrap items-baseline gap-x-2">
			{text}
			{#if check.settingUp}
				<Button variant="link" size="sm" loading={check.refreshing} onclick={() => check.refresh()}>
					Refresh
				</Button>
			{:else if mayOpen}
				<Button variant="link" size="sm" href={resolve('/(app)/settings/tenant/gst-rates')}>
					{linkLabel}
				</Button>
			{/if}
		</span>
	</Alert>
{/if}
