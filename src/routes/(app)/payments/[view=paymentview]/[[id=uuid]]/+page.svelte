<script lang="ts">
	import { PaymentsApp } from '#lib/features/payments/payments-screens.ts';
	import { MemberFilterField } from '#lib/features/users/member-filter.ts';
	import type { PageProps } from './$types';

	let { params }: PageProps = $props();
</script>

<PaymentsApp view={params.view} id={params.id} memberField={MemberFilterField} />
