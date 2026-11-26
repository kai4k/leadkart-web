<script lang="ts">
	/** A catalogue section with a row inside, for the CatalogueSection test. */
	import CatalogueSection, {
		row
	} from '../../../src/routes/(dev)/styleguide/CatalogueSection.svelte';

	let { panel = false }: { panel?: boolean } = $props();
</script>

<CatalogueSection id="cards" title="Cards" {panel}>
	{@render row('A row', 'Its note')}
	<p>Body</p>
</CatalogueSection>
