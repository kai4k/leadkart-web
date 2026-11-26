/**
 * Pure view-model tests for the CRM Leads feature.
 */
import { describe, expect, it } from 'vitest';
import {
	callEntry,
	myReminderRows,
	STAGE_META,
	STAGE_OPTIONS,
	TEMPERATURE_META,
	TEMPERATURE_OPTIONS,
	stageMeta,
	temperatureMeta,
	BUSINESS_TYPE_LABEL,
	MEDICINE_SYSTEM_LABEL,
	ORDER_VALUE_BAND_LABEL,
	BUY_TIMELINE_LABEL,
	CALL_OUTCOME_LABEL,
	REMINDER_KIND_LABEL,
	locationLabel,
	isStale,
	groupByStage
} from '#lib/features/leads/view-models.ts';
import type { CrmLeadDto } from '#lib/features/leads/schemas.ts';

const LEAD_ID = '00000000-0000-4000-8000-000000000001';
const TENANT_ID = '00000000-0000-4000-8000-0000000000aa';

function makeLead(over: Partial<CrmLeadDto> = {}): CrmLeadDto {
	return {
		id: LEAD_ID,
		tenant_id: TENANT_ID,
		platform_lead_id: '00000000-0000-4000-8000-0000000000cc',
		purchased_at: '2026-05-01T10:00:00Z',
		contact_name: 'Mahesh Pharma',
		mobile_number: '+919876543210',
		address: { pin_code: '400001', city: 'Mumbai', district: 'Mumbai', state: 'Maharashtra' },
		has_drug_licence: true,
		has_gst: true,
		gst_verified: true,
		has_pan: true,
		business_type: 'pcd',
		medicine_system: 'allopathic',
		product_ranges: [],
		dosage_forms: [],
		order_value_band: 'below_5000',
		buy_timeline: 'within_month',
		stage: 'new',
		temperature: 'warm',
		assignee_membership_id: '00000000-0000-4000-8000-0000000000bb',
		created_at: '2026-05-01T10:00:00Z',
		updated_at: '2026-05-01T10:00:00Z',
		...over
	} as CrmLeadDto;
}

describe('stage / temperature meta', () => {
	it('stageMeta maps every value', () => {
		for (const m of STAGE_META) {
			expect(stageMeta(m.value).label).toBe(m.label);
			expect(stageMeta(m.value).variant).toBeTruthy();
		}
	});

	it('temperatureMeta maps every value', () => {
		for (const m of TEMPERATURE_META) {
			expect(temperatureMeta(m.value).label).toBe(m.label);
		}
	});

	it('STAGE_OPTIONS covers all 6 BRD stages in order', () => {
		expect(STAGE_OPTIONS.map((o) => o.value)).toEqual([
			'new',
			'contacted',
			'interested',
			'negotiation',
			'converted',
			'lost'
		]);
	});

	it('TEMPERATURE_OPTIONS covers all 4 BRD temperatures', () => {
		expect(TEMPERATURE_OPTIONS.map((o) => o.value)).toEqual(['hot', 'warm', 'cold', 'dead']);
	});

	it('converted is a success variant', () => {
		expect(stageMeta('converted').variant).toBe('success');
	});

	it('lost is a danger variant', () => {
		expect(stageMeta('lost').variant).toBe('danger');
	});
});

describe('enum labels', () => {
	it('business types are covered', () => {
		expect(BUSINESS_TYPE_LABEL.pcd).toBe('PCD');
		expect(BUSINESS_TYPE_LABEL.third_party).toBe('Third-party');
	});

	it('medicine systems are covered', () => {
		expect(MEDICINE_SYSTEM_LABEL.allopathic).toBe('Allopathic');
		expect(MEDICINE_SYSTEM_LABEL.ayurvedic).toBe('Ayurvedic');
	});

	it('order value bands all map', () => {
		expect(ORDER_VALUE_BAND_LABEL.below_5000).toContain('5,000');
		expect(ORDER_VALUE_BAND_LABEL.above_50000).toContain('50,000');
	});

	it('buy timelines all map', () => {
		expect(BUY_TIMELINE_LABEL.within_week).toContain('week');
		expect(BUY_TIMELINE_LABEL.within_month).toContain('month');
	});

	it('call outcomes all map', () => {
		expect(CALL_OUTCOME_LABEL.connected).toBe('Connected');
		// Go's outcomes (LogCallRequest.outcome), none of the retired ones
		expect(CALL_OUTCOME_LABEL.callback_requested).toBe('Callback requested');
		expect(Object.keys(CALL_OUTCOME_LABEL).sort()).toEqual(
			[
				'busy',
				'callback_requested',
				'connected',
				'converted',
				'interested',
				'no_answer',
				'not_interested',
				'other',
				'wrong_number'
			].sort()
		);
	});

	it("reminder types map (Go's callback, mature_lead, manual)", () => {
		expect(REMINDER_KIND_LABEL.callback).toBe('Callback');
		expect(REMINDER_KIND_LABEL.mature_lead).toBe('Mature lead');
	});
});

describe('locationLabel', () => {
	it('uses City, State · PIN when complete', () => {
		const lead = makeLead();
		expect(locationLabel(lead)).toBe('Mumbai, Maharashtra · 400001');
	});

	it('falls back to PIN when city + state are blank', () => {
		const lead = makeLead({
			address: { pin_code: '110001', city: '', district: '', state: '' }
		});
		expect(locationLabel(lead)).toBe('110001');
	});
});

describe('isStale', () => {
	const NOW = new Date('2026-06-01T00:00:00Z');

	it('returns true when last_contacted_at is over 7 days old and stage is open', () => {
		const lead = makeLead({
			stage: 'contacted',
			last_contacted_at: '2026-05-20T00:00:00Z'
		});
		expect(isStale(lead, NOW)).toBe(true);
	});

	it('returns false when stage is converted/lost regardless of contact age', () => {
		const lead = makeLead({
			stage: 'converted',
			last_contacted_at: '2026-01-01T00:00:00Z'
		});
		expect(isStale(lead, NOW)).toBe(false);
	});

	it('falls back to created_at when last_contacted_at is null', () => {
		const lead = makeLead({
			stage: 'new',
			last_contacted_at: null,
			created_at: '2026-05-20T00:00:00Z'
		});
		expect(isStale(lead, NOW)).toBe(true);
	});

	it('returns false when contact is recent', () => {
		const lead = makeLead({
			stage: 'contacted',
			last_contacted_at: '2026-05-31T00:00:00Z'
		});
		expect(isStale(lead, NOW)).toBe(false);
	});
});

describe('groupByStage', () => {
	it('returns 6 columns in BRD order', () => {
		const cols = groupByStage([]);
		expect(cols.map((c) => c.id)).toEqual([
			'new',
			'contacted',
			'interested',
			'negotiation',
			'converted',
			'lost'
		]);
	});

	it('counts per stage', () => {
		const leads = [
			makeLead({ id: 'a', stage: 'new' }),
			makeLead({ id: 'b', stage: 'new' }),
			makeLead({ id: 'c', stage: 'converted' })
		];
		const cols = groupByStage(leads);
		expect(cols.find((c) => c.id === 'new')?.count).toBe(2);
		expect(cols.find((c) => c.id === 'converted')?.count).toBe(1);
		expect(cols.find((c) => c.id === 'lost')?.count).toBe(0);
	});
});

describe('myReminderRows', () => {
	const r = (id: string, due: string, over: Record<string, unknown> = {}) =>
		({
			id,
			lead_id: `lead-${id}`,
			type: 'callback',
			state: 'pending',
			due_at: due,
			assigned_to_membership_id: 'm1',
			...over
		}) as never;
	const now = new Date('2026-11-26T10:00:00Z');

	it('puts the soonest first, flags overdue, and says when it is mine only by custody', () => {
		const rows = myReminderRows(
			[
				r('b', '2026-11-27T10:00:00Z'),
				r('a', '2026-11-25T10:00:00Z', {
					responsible_membership_id: 'm1',
					assigned_to_membership_id: 'gone'
				})
			],
			'm1',
			now
		);
		expect(rows.map((x) => x.id)).toEqual(['a', 'b']);
		expect(rows[0]).toMatchObject({ overdue: true, standingIn: true, kind: 'Callback' });
		expect(rows[1]).toMatchObject({ overdue: false, standingIn: false });
	});
});

describe('callEntry', () => {
	const call = {
		id: 'c1',
		lead_id: 'l1',
		outcome: 'callback_requested',
		notes: 'Ring after lunch',
		logged_by_membership_id: 'm1',
		logged_at: '2026-11-20T10:00:00Z',
		callback_window_start_at: '2099-01-01T10:00:00Z'
	};

	it('titles the outcome, keeps the notes, the callback and who logged it', () => {
		const e = callEntry(call, () => 'Asha');
		expect(e.title).toBe('Callback requested');
		expect(e.accent).toBe('info');
		expect(e.lines[0]).toBe('Ring after lunch');
		expect(e.lines[1]).toMatch(/^Callback /);
		expect(e.lines.at(-1)).toBe('By Asha');
	});

	it('an outcome the table does not know still reads, never blank', () => {
		expect(callEntry({ ...call, outcome: 'new_outcome', notes: undefined }, () => 'A').title).toBe(
			'new_outcome'
		);
	});
});
