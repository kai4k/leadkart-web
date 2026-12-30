<script lang="ts">
	/**
	 * SettlingTray: what a record that settles by event (a dispatch, a goods receipt, a return) says while it waits and
	 * when it fails (X4E §10). A failed one shows its reason in a danger tray; one still moving shows an info tray, which
	 * turns into a warning once the record is `stalled` (Go derives that on read, five minutes after the request) and
	 * says what to do: press Try again when the reader may, else only that it is slow. Nothing for a settled record.
	 * The caller words the reason and the wait (the code table, the document's own noun) and owns the Try again button; a
	 * send that was refused is said here too (`error`, by its typed class, never Go's text).
	 */
	import { describeError } from '#lib/api/api-errors.ts';
	import { Alert } from '#lib/components/ui/index.ts';

	type Props = {
		/** the prefix of the trays' test ids: `<testId>-failure` and `<testId>-progress` */
		testId: string;
		/** the reason the record failed, worded; set only on a failed record */
		failure?: string | null;
		/** the record is still waiting for the other module to answer */
		moving?: boolean;
		/** Go says the wait has run past five minutes */
		stalled?: boolean;
		/** the reader may press Try again (the button is theirs to show) */
		canRetry?: boolean;
		/** what the wait is for, while it is not yet stalled (said only while `moving`) */
		waiting?: string;
		/** the error of the last send or Try again, when it was refused */
		error?: unknown;
		/** said when the error has no words of its own */
		errorFallback?: string;
	};
	let {
		testId,
		failure = null,
		moving = false,
		stalled = false,
		canRetry = false,
		waiting = '',
		error = null,
		errorFallback = 'It could not be sent. Try again.'
	}: Props = $props();
</script>

{#if error}
	<Alert variant="tray" tone="danger" data-testid="{testId}-error">
		{describeError(error, { fallback: errorFallback })}
	</Alert>
{/if}
{#if failure}
	<Alert variant="tray" tone="danger" data-testid="{testId}-failure">{failure}</Alert>
{:else if moving}
	<Alert variant="tray" tone={stalled ? 'warning' : 'info'} data-testid="{testId}-progress">
		{#if !stalled}
			{waiting}
		{:else if canRetry}
			Still working. Press Try again to send it again.
		{:else}
			Still working. This is taking longer than usual.
		{/if}
	</Alert>
{/if}
