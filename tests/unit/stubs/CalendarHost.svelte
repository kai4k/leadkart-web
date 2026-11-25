<script lang="ts">
	import { CalendarDate } from '@internationalized/date';
	import { Calendar } from '#lib/components/ui/calendar/index.ts';
	import { RangeCalendar } from '#lib/components/ui/range-calendar/index.ts';

	let { which }: { which: 'single' | 'range' } = $props();
	const a = new CalendarDate(2026, 3, 10);
	const b = new CalendarDate(2026, 3, 14);
</script>

{#if which === 'single'}
	<Calendar type="single" value={a} placeholder={a} />
{:else}
	<RangeCalendar value={{ start: a, end: b }} placeholder={a} />
{/if}
