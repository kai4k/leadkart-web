<script lang="ts">
	import { OrdersApp } from '#lib/features/orders/app.ts';
	import { MemberFilterField } from '#lib/features/users/member-filter.ts';
	import type { PageProps } from './$types';

	let { params }: PageProps = $props();
</script>

{#key params.kind}
	<OrdersApp kind={params.kind} id={params.id} memberField={MemberFilterField} />
{/key}
