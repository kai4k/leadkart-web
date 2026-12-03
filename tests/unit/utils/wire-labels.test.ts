/** The wire labels Home words a stage and an order state with, without importing the Leads or Orders app. */
import { describe, expect, it } from 'vitest';
import { STAGE_LABEL } from '#lib/features/leads/view-models.ts';
import { ORDER_STATE_LABEL as ORDERS_APP_LABEL } from '#lib/features/orders/view-models.ts';
import {
	LEAD_STAGE_LABEL,
	ORDER_STATE_LABEL,
	leadStageLabel,
	orderStateLabel
} from '#lib/utils/wire-labels.ts';

describe('wire labels', () => {
	it('names a known order state, and shows an unknown one as Go sent it', () => {
		expect(orderStateLabel('quotation_approved')).toBe('Quote approved');
		expect(orderStateLabel('complete')).toBe('Complete');
		expect(orderStateLabel('on_hold')).toBe('on_hold');
		expect(orderStateLabel('constructor')).toBe('constructor');
	});

	it('names a known lead stage, and shows an unknown one as Go sent it', () => {
		expect(leadStageLabel('negotiation')).toBe('Negotiation');
		expect(leadStageLabel('parked')).toBe('parked');
		expect(leadStageLabel('toString')).toBe('toString');
	});

	it('is the one table the Leads and Orders apps read', () => {
		expect(STAGE_LABEL).toBe(LEAD_STAGE_LABEL);
		expect(ORDERS_APP_LABEL).toBe(ORDER_STATE_LABEL);
	});
});
