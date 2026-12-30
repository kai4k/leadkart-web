<script lang="ts">
	/** The date range of Home's numbers. The choice lives in the address, so a reload or a shared link keeps it. */
	import { _ } from 'svelte-i18n';
	import { goto } from '$app/navigation';
	import type { ResolvedPathname } from '$app/types';
	import { page } from '$app/state';
	import { Select } from '#lib/components/form/index.ts';
	import { HOME_PERIODS, periodHref, readHomePeriod } from '../home-date-period.ts';

	const options = $derived(
		HOME_PERIODS.map((value) => ({ value, label: $_(`home.period.${value}`) }))
	);

	function change(e: Event) {
		const next = HOME_PERIODS.find((p) => p === (e.currentTarget as HTMLSelectElement).value);
		if (!next) return;
		void goto(periodHref(page.url, next) as ResolvedPathname, {
			replace: true,
			reset: false
		});
	}
</script>

<Select
	label={$_('home.period.label')}
	srLabel
	class="w-auto [&_select]:h-9"
	{options}
	value={readHomePeriod(page.url)}
	onchange={change}
	data-testid="home-period"
/>
