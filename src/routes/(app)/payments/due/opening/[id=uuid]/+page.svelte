<script lang="ts">
	/** What a customer owed before LeadKart (an opening receivable): the Due list, with that record beside it. */
	import { PaymentsApp } from '#lib/features/payments/payments-screens.ts';
	import { MemberFilterField } from '#lib/features/users/member-filter.ts';
	import type { PageProps } from './$types';

	let { params }: PageProps = $props();
</script>

<PaymentsApp view="due" id={params.id} opening memberField={MemberFilterField} />
