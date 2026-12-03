<script lang="ts">
	/**
	 * An email-change request as the member and their company see it (the Approvals app): the pane with the company's
	 * own decisions and the requester's withdraw. LeadKart staff's queue never makes these mutations (it hands the pane
	 * its own), so they are made here, only where they are used.
	 */
	import {
		approveEmailChangeMutation,
		denyEmailChangeMutation,
		withdrawEmailChangeMutation
	} from '../queries';
	import type { EmailChangeRequest } from '../schemas';
	import EmailChangePane from './EmailChangePane.svelte';

	let { request, onGone }: { request: EmailChangeRequest; onGone?: () => void } = $props();

	const decisions = {
		approve: approveEmailChangeMutation(),
		deny: denyEmailChangeMutation(),
		withdraw: withdrawEmailChangeMutation()
	};
</script>

<EmailChangePane {request} {decisions} {onGone} />
