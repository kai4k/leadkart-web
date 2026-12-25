<script lang="ts">
	/** Company calls: who may read them is the `leadsCalls` entry of the nav config. */
	import { CallsList } from '#lib/features/leads/calls-app.ts';
	import { MemberFilterField } from '#lib/features/users/member-filter.ts';
</script>

<CallsList memberField={MemberFilterField} />
