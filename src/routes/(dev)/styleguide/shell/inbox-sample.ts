/**
 * The inbox fixture of `/styleguide/shell?inbox=<state>`: one notice of every category this build knows, one it does
 * not, over a fixed clock so the day headings never move. The product reads the same shape from Go.
 */
import { groupByDay } from '#lib/features/notifications/notifications-screens.ts';
import type { InboxGroup, NotificationDto } from '#lib/features/notifications/index.ts';

/** 30 Nov 2026, 10:00 in India. */
const NOW = new Date('2026-11-30T04:30:00Z');
const LEAD = '3f1c2b4a-5d6e-4f70-8a91-b2c3d4e5f607';

/** A notice of the sample: its id is its place in the list, so nothing is counted between calls. */
type Sample = Pick<NotificationDto, 'category' | 'title' | 'created_at'> & Partial<NotificationDto>;

const SAMPLE: readonly Sample[] = [
	{
		category: 'lead_assigned',
		title: 'A new lead was assigned to you',
		created_at: '2026-11-30T03:10:00Z',
		state: 'unread',
		source_entity_id: LEAD
	},
	{
		category: 'stock_expiring',
		title: 'Expiry alert: PCM-500 batch B-2207 has 30 days left to sell',
		created_at: '2026-11-30T02:00:00Z',
		state: 'unread',
		body: 'Paracetamol 500 mg: last day to sell 30 Dec 2026. 120 units are free.'
	},
	{ category: 'order_confirmed', title: 'Order confirmed', created_at: '2026-11-29T09:00:00Z' },
	{ category: 'work_item_overdue', title: 'A task is overdue', created_at: '2026-11-29T05:00:00Z' },
	// a category a newer Go may send: generic, no link
	{
		category: 'invoice_overdue',
		title: 'An invoice is overdue',
		created_at: '2026-11-20T05:00:00Z'
	}
];

export function inboxSampleGroups(): InboxGroup[] {
	return groupByDay(
		SAMPLE.map((s, i) => ({
			id: `00000000-0000-4000-8000-${String(i + 1).padStart(12, '0')}`,
			state: 'read' as const,
			...s
		})),
		NOW
	);
}
