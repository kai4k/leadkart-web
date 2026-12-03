<script lang="ts">
	/**
	 * The two views of the People app: the people a search found, and LeadKart staff's queue of email-change requests
	 * (ADR 0078). Each is a route of its own, so the chips go there; the queue is offered to a caller who may decide
	 * sign-ins (`platform.users.manage`).
	 */
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { StatusChips } from '#lib/components/data/index.ts';

	let { current }: { current: 'people' | 'email-changes' } = $props();
</script>

<StatusChips
	label="People or email changes"
	allLabel="People"
	options={[{ value: 'email-changes', label: 'Email changes' }]}
	value={current === 'email-changes' ? 'email-changes' : null}
	onChange={(next) =>
		// not-a-guard: a chip is a link to the other view of the app
		void goto(
			next === 'email-changes'
				? resolve('/(app)/operator/email-change-requests/[[id=uuid]]', {})
				: resolve('/(app)/operator/persons')
		)}
/>
