<script lang="ts">
	/** Stage stones: an order's journey, the stones doubling as filters when `onselect` is given. */
	import * as Stepper from '#lib/components/ui/stepper/index.ts';

	let { onselect }: { onselect?: (stepKey: string) => void } = $props();
</script>

<Stepper.Root variant="stones" ariaLabel="Order stages" {onselect}>
	<Stepper.Step index={1} stepKey="placed" label="Placed" state="complete" />
	<Stepper.Step index={2} stepKey="packed" label="Packed" state="current" />
	<Stepper.Step index={3} stepKey="shipped" label="Shipped" state="pending" last />
</Stepper.Root>
