<script lang="ts">
	import LazyComponent from '#lib/components/layout/LazyComponent.svelte';
	import { useStepUpSignal } from '#lib/api/query-client.ts';
	import { offers } from '#lib/api/offers.ts';
	import { session } from '#lib/features/auth/index.ts';

	/** Opens `StepUpDialog` when a read or write of this page was refused with `step_up_required`. */
	const signal = useStepUpSignal();
</script>

<LazyComponent
	load={() => import('./StepUpDialog.svelte')}
	when={signal.needed && offers(session.capabilities, 'POST /v1/auth/step-up')}
	onerror={() => signal.clear()}
	props={{ open: signal.needed, onClose: () => signal.clear() }}
/>
