<script lang="ts">
	/** The assignee and team filter of the tasks list: `MemberFilterField` over the members a task may be searched by. */
	import type { MemberFieldProps } from '#lib/components/data/FilterBar.svelte';
	import MemberFilterField from './MemberFilterField.svelte';

	let props: MemberFieldProps = $props();
</script>

<MemberFilterField {...props} purpose="task" />
