<script lang="ts">
	import { _ } from 'svelte-i18n';
	import { Alert } from '#lib/components/ui/index.ts';
	import MfaCodeField from './MfaCodeField.svelte';

	/** The code a dialog asks before (or after) Go refuses with `step_up_required`: nothing until it is needed. */
	type Props = {
		/** `createStepUp()` of the auth feature. */
		stepUp: { readonly needed: boolean; readonly error: string | null; code: string };
	};

	let { stepUp }: Props = $props();
</script>

{#if stepUp.needed}
	<div class="stack stack-tight" data-testid="step-up">
		<Alert variant="info">{$_('errors.code.step_up_required')}</Alert>
		<MfaCodeField name="step_up_code" error={stepUp.error} allowRecovery bind:value={stepUp.code} />
	</div>
{/if}
