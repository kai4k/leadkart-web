<script lang="ts">
	import { Card } from '#lib/components/ui/index.ts';
	import { session } from '#lib/features/auth/index.ts';
	import { ProfileForm } from '#lib/features/auth/account-settings-screens.ts';
	import { EmployeeDocumentsPanel } from '#lib/features/employee-documents/index.ts';
	import type { PageData, ActionData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();
</script>

<Card.Root>
	<Card.Content>
		<ProfileForm profile={data.profile} form={form ?? undefined} />
	</Card.Content>
</Card.Root>

{#if session.principal?.membershipId}
	<Card.Root>
		<Card.Content>
			<EmployeeDocumentsPanel member={session.principal.membershipId} />
		</Card.Content>
	</Card.Root>
{/if}
