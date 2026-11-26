<script lang="ts">
	import { Card, DescriptionList } from '#lib/components/ui/index.ts';
	import type { RoleDto } from '../types.ts';

	/**
	 * RoleReadOnly: a role's name and level shown as they are, for a caller who may not change the role. Plain
	 * text, no disabled editors: there is nothing here to operate. Its permissions are the grid in the Permissions tab,
	 * which reads without editors the same way.
	 */
	let { role }: { role: RoleDto } = $props();
</script>

<Card.Root>
	<Card.Header>
		<Card.Title>Properties</Card.Title>
	</Card.Header>
	<Card.Content>
		<DescriptionList
			items={[
				{ label: 'Name', value: role.name },
				{ label: 'Hierarchy level', value: role.hierarchy_level }
			]}
		/>
	</Card.Content>
</Card.Root>
