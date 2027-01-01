<script lang="ts">
	import { Card } from '#lib/components/ui/index.ts';
	import { P, session } from '#lib/features/auth/index.ts';
	import { NotificationPreferences } from '#lib/features/notifications/account-settings-screens.ts';
</script>

<Card.Root>
	<Card.Content>
		<NotificationPreferences canManage={session.can(P.notificationsManage)} />
	</Card.Content>
</Card.Root>
