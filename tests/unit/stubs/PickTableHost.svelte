<script lang="ts">
	/** Hosts `PickTable` with a resetKey the test can change after mount. */
	import PickTable from '#lib/components/data/PickTable.svelte';
	import type { ComponentProps } from 'svelte';

	type Row = { id: string; name: string };
	let props: Omit<ComponentProps<typeof PickTable<Row>>, 'resetKey'> & { resetKey: string } =
		$props();
	let key = $state<string | null>(null);
	export function setKey(next: string) {
		key = next;
	}
</script>

<PickTable {...props} resetKey={key ?? props.resetKey} />
