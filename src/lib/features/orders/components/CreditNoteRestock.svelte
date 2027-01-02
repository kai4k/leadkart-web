<script lang="ts">
	/** The wait for the goods a credit note takes back to be in stock again, and Try again once it has stalled. */
	import { offers } from '#lib/api/impersonation-offered-actions.ts';
	import { createRowSubmit } from '#lib/api/command-submit.ts';
	import SettlingTray from '#lib/components/feedback/SettlingTray.svelte';
	import { Button } from '#lib/components/ui/index.ts';
	import { ACTION, session } from '#lib/features/auth/index.ts';
	import { restockAwaited } from '#lib/utils/restock-wait.ts';
	import { retryRestockMutation } from '../queries';
	import type { CreditNote } from '../schemas';

	let { note }: { note: CreditNote } = $props();

	const canRetry = $derived(
		session.canAny(...ACTION.orderManage) &&
			offers(session.capabilities, 'POST /v1/orders/credit-notes/{creditNoteId}/restocks/retry')
	);
	const again = retryRestockMutation();
	const submit = createRowSubmit(again, () => note);
	const tryAgain = async () => {
		try {
			await submit({ id: note.id });
		} catch {
			// said by the tray from `again.error`
		}
	};
</script>

{#if restockAwaited(note)}
	<SettlingTray
		testId="restock"
		moving
		stalled={note.restock?.stalled ?? false}
		{canRetry}
		waiting="Waiting for the returned goods to go back into stock."
		error={again.error}
		errorFallback="It could not be sent again. Try again."
	/>
	{#if note.restock?.stalled && canRetry}
		<div>
			<Button size="sm" variant="secondary" loading={again.isPending} onclick={tryAgain}>
				Try again
			</Button>
		</div>
	{/if}
{/if}
