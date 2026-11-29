/**
 * The inbox fixture of `/styleguide/shell?inbox=<state>`: one notice of every category this build knows, one it does
 * not, over a fixed clock so the day headings never move. The product reads the same shape from Go.
 */
import {
	groupByDay,
	type InboxGroup,
	type NotificationDto
} from '#lib/features/notifications/index.ts';

/** 30 Nov 2026, 10:00 in India. */
const NOW = new Date('2026-11-30T04:30:00Z');
const LEAD = '3f1c2b4a-5d6e-4f70-8a91-b2c3d4e5f607';

let n = 0;
function notice(
	category: string,
	title: string,
	created_at: string,
	extra: Partial<NotificationDto> = {}
): NotificationDto {
	n += 1;
	return {
		id: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
		category,
		title,
		state: 'read',
		created_at,
		...extra
	};
}

export function inboxSampleGroups(): InboxGroup[] {
	n = 0;
	return groupByDay(
		[
			notice('lead_assigned', 'A new lead was assigned to you', '2026-11-30T03:10:00Z', {
				state: 'unread',
				source_entity_id: LEAD
			}),
			notice(
				'stock_expiring',
				'Expiry alert: PCM-500 batch B-2207 has 30 days left to sell',
				'2026-11-30T02:00:00Z',
				{
					state: 'unread',
					body: 'Paracetamol 500 mg: last day to sell 30 Dec 2026. 120 units are free.'
				}
			),
			notice('order_confirmed', 'Order confirmed', '2026-11-29T09:00:00Z'),
			notice('work_item_overdue', 'A task is overdue', '2026-11-29T05:00:00Z'),
			// a category a newer Go may send: generic, no link
			notice('invoice_overdue', 'An invoice is overdue', '2026-11-20T05:00:00Z')
		],
		NOW
	);
}
