<script lang="ts">
	import { TasksApp } from '#lib/features/tasks/app.ts';
	import { TaskMemberFilterField } from '#lib/features/users/member-filter.ts';
	import type { PageProps } from './$types';

	let { params }: PageProps = $props();
</script>

<TasksApp id={params.id} memberField={TaskMemberFilterField} />
