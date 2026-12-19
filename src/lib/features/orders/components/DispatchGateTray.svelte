<script lang="ts">
	/** What an invoiced order's dispatch still waits for (Go's `dispatch_gate`). */
	import { Alert } from '#lib/components/ui/index.ts';

	let { line }: { line: string } = $props();
</script>

<Alert variant="tray" tone="warning" data-testid="dispatch-gate-tray">{line}</Alert>
