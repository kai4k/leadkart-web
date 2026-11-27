<script lang="ts">
	/**
	 * A value a form carries without showing it (the version a record was loaded at, a record's own id). A plain
	 * field, so it posts without JavaScript. Never for anything the person must see, or any secret: it is in the page.
	 */
	let { name, value }: { name: string; value: string | number } = $props();
</script>

<input type="hidden" {name} {value} />
