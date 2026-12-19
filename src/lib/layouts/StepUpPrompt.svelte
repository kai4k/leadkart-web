<script lang="ts">
	import LazyComponent from '#lib/components/layout/LazyComponent.svelte';
	import { useStepUpSignal } from '#lib/api/query-client.ts';

	/** Opens `StepUpDialog` when a read or write of this page was refused with `step_up_required`. */
	const signal = useStepUpSignal();
</script>

<LazyComponent
	load={() => import('./StepUpDialog.svelte')}
	when={signal.needed}
	onerror={() => signal.clear()}
	props={{ open: signal.needed, onClose: () => signal.clear() }}
/>
