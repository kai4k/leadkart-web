import { describe, expect, it } from 'vitest';
import { get } from 'svelte/store';
import { _ } from 'svelte-i18n';
import type { z } from 'zod';
import {
	changePasswordSchema,
	loginRequestSchema,
	updateProfileRequestSchema
} from '#lib/features/auth/schemas.ts';
import {
	createPermissionRequestSchema,
	denyPermissionRequestSchema
} from '#lib/features/permission-requests/schemas.ts';
import { reassignLeadSchema, updateLeadSchema } from '#lib/features/leads/schemas.ts';
import { receiptFormSchema } from '#lib/features/credit/schemas.ts';
import {
	createQuotationSchema,
	creditNoteFormSchema,
	packOrderSchema,
	reasonSchema,
	reviseQuotationSchema
} from '#lib/features/orders/schemas.ts';
import {
	addBatchFormSchema,
	createProductFormSchema,
	logMovementFormSchema
} from '#lib/features/inventory/schemas.ts';
import { createRoleRequestSchema, updateRoleRequestSchema } from '#lib/features/roles/schemas.ts';
import { updateTenantProfileSchema } from '#lib/features/tenant/schemas.ts';
import { createUserRequestSchema, markUserLeftRequestSchema } from '#lib/features/users/schemas.ts';
import {
	registerTenantRequestSchema,
	suspendTenantRequestSchema
} from '#lib/features/operator/tenants/schemas.ts';
import { globalSuspendRequestSchema } from '#lib/features/operator/people/schemas.ts';
import en from '../../../src/lib/i18n/locales/en.json';
import { fieldMessageText, isCopyKey } from '#lib/utils/field-error-copy.ts';

/**
 * Whatever a stable feature's request schema says about a field a USER filled in must reach the
 * screen as a complete sentence: a catalogue key, or a sentence ending in a full stop. A raw Zod
 * default ("Too small: expected string to have >=12 characters") must never be shown.
 */
const long = (n: number) => 'x'.repeat(n);
const line = {
	product_id: '',
	sku: '',
	quantity: 0,
	discount_pct: -1,
	list_rate_paise: 0,
	gst_rate_bps: -1
};
const cases: [string, z.ZodType, Record<string, unknown>[]][] = [
	[
		'createRole',
		createRoleRequestSchema,
		[
			{ name: '', hierarchy_level: 50 },
			{ name: long(500), hierarchy_level: 50 },
			{ name: 'ok name', hierarchy_level: 0 },
			{ name: 'ok name', hierarchy_level: 500 },
			{ name: 'ok name', hierarchy_level: 1.5 }
		]
	],
	[
		'updateRole',
		updateRoleRequestSchema,
		[
			{ name: '', hierarchy_level: 0 },
			{ name: long(500), hierarchy_level: 500 }
		]
	],
	['tenantProfile', updateTenantProfileSchema, [{ legal_name: '', display_name: '' }]],
	[
		'accountProfile',
		updateProfileRequestSchema,
		[{ designation: long(500), department: long(500), status_message: long(500) }]
	],
	[
		'permissionRequest',
		createPermissionRequestSchema,
		[
			{ permission: '', reason: '' },
			{ permission: 'x', reason: long(5000) },
			{ permission: 'x', reason: long(20), duration_days: 0 },
			{ permission: 'x', reason: long(20), duration_days: 91 }
		]
	],
	[
		'denyRequest',
		denyPermissionRequestSchema,
		[{ decision_reason: '' }, { decision_reason: long(5000) }]
	],
	[
		'changePassword',
		changePasswordSchema,
		[
			{ current_password: '', new_password: 'Ab1!' },
			{ current_password: long(5000), new_password: long(5000) }
		]
	],
	[
		'login',
		loginRequestSchema,
		[
			{ email: '', password: '' },
			{ email: long(400), password: long(5000) }
		]
	],
	[
		'createUser',
		createUserRequestSchema,
		[
			{ email: '', first_name: '', last_name: '', password: 'short' },
			{ email: 'nope', first_name: long(500), last_name: long(500), password: long(5000) }
		]
	],
	['markMemberLeft', markUserLeftRequestSchema, [{ reason: '' }, { reason: long(600) }]],
	[
		'registerTenant',
		registerTenantRequestSchema,
		[
			{
				slug: '',
				legal_name: '',
				display_name: '',
				admin_email: '',
				admin_password: 'short',
				admin_first_name: '',
				admin_last_name: ''
			},
			{
				slug: 'a',
				legal_name: long(500),
				display_name: long(500),
				admin_email: 'x',
				admin_password: long(5000),
				admin_first_name: long(500),
				admin_last_name: long(500)
			},
			{
				slug: long(500),
				legal_name: 'ok name',
				display_name: 'ok name',
				admin_email: 'a@b.co',
				admin_password: 'Abcdefg1!xyz',
				admin_first_name: 'a',
				admin_last_name: 'b'
			},
			{
				slug: '-bad-',
				legal_name: 'ok name',
				display_name: 'ok name',
				admin_email: 'a@b.co',
				admin_password: 'Abcdefg1!xyz',
				admin_first_name: 'a',
				admin_last_name: 'b'
			}
		]
	],
	[
		'updateLead',
		updateLeadSchema,
		[{ contact_name: '', phone_e164: 'nope', pincode: 'nope' }, { city: long(500) }]
	],
	[
		'reassignLead',
		reassignLeadSchema,
		[{ assignee_membership_id: '' }, { assignee_membership_id: 'a', reason: long(600) }]
	],
	[
		'createQuotation',
		createQuotationSchema,
		[
			{ customer_lead_id: '', items: [] },
			{ customer_lead_id: 'x', items: [line], note: long(2000) }
		]
	],
	['reviseQuotation', reviseQuotationSchema, [{ items: [] }, { items: [line] }]],
	['packOrder', packOrderSchema, [{ carrier_name: '', box_count: 0, weight_kg: 0 }]],
	['cancelOrder', reasonSchema, [{ reason: '' }, { reason: long(2000) }]],
	[
		'recordReceipt',
		receiptFormSchema,
		[
			{ customer_lead_id: '', amount_rupees: 0, method: 'cash', applications: [] },
			{
				customer_lead_id: 'x',
				amount_rupees: 1,
				method: 'cash',
				reference: '',
				received_on: '2026-12-01',
				notes: '',
				applications: [{ kind: 'invoice', id: 'i', amount_rupees: 5 }]
			}
		]
	],
	[
		'creditNote',
		creditNoteFormSchema,
		[
			{ reason: '', lines: [] },
			{
				reason: long(1001),
				lines: [
					{ line: 0, label: 'x', qty: 1, rate_paise: 1, open_paise: 1, packs: -1, value_rupees: 0 }
				]
			}
		]
	],
	[
		'createProduct',
		createProductFormSchema,
		[
			{ sku: '', name: '', gst_rate_id: '', hsn_code: '12', reorder_level: -1 },
			{ name: long(300), hsn_code: 'abc', reorder_level: 1.5, default_sale_rupees: -1 }
		]
	],
	[
		'addBatch',
		addBatchFormSchema,
		[
			{ batch_number: '', manufacture_date: '', expiry_month: '', mrp_rupees: 0 },
			{ batch_number: 'b', expiry_month: '13/2027', mrp_rupees: 1, purchase_rupees: -1 },
			{ batch_number: 'b', expiry_month: '03/2027', initial_quantity: 1.5 }
		]
	],
	[
		'logMovement',
		logMovementFormSchema,
		[
			{ quantity: 0, reason: '' },
			{ quantity: 1.5, type: 'x' }
		]
	],
	['suspendTenant', suspendTenantRequestSchema, [{ reason: '' }]],
	['globalSuspend', globalSuspendRequestSchema, [{ reason: '' }, { reason: long(600) }]]
];

/** Per form, the rules that still read "Check this value." (format, enum and type defaults). */
const COLLAPSED: Record<string, string[]> = {
	createQuotation: ['items.0.rate_rupees: Invalid input: expected number, received undefined'],
	reviseQuotation: ['items.0.rate_rupees: Invalid input: expected number, received undefined'],
	recordReceipt: [
		'notes: Invalid input: expected string, received undefined',
		'received_on: Invalid input: expected string, received undefined',
		'reference: Invalid input: expected string, received undefined'
	],
	creditNote: ['lines.0.condition: Invalid option: expected one of "saleable"|"expired"|"damaged"'],
	createProduct: [
		'composition: Invalid input: expected string, received undefined',
		'dosage_form: Invalid input: expected string, received undefined',
		'drug_schedule: Invalid input: expected string, received undefined',
		'generic_name: Invalid input: expected string, received undefined',
		'gst_rate_id: Invalid input: expected string, received undefined',
		'manufacturer: Invalid input: expected string, received undefined',
		'own_brand: Invalid option: expected one of ""|"yes"|"no"',
		'pack_size: Invalid input: expected string, received undefined',
		'product_category: Invalid input: expected string, received undefined',
		'sku: Invalid input: expected string, received undefined',
		'storage_condition: Invalid input: expected string, received undefined'
	],
	addBatch: [
		'manufacture_date: Invalid input: expected string, received undefined',
		'manufacturer_name: Invalid input: expected string, received undefined',
		'manufacturing_licence_number: Invalid input: expected string, received undefined'
	],
	logMovement: [
		'reason: Invalid input: expected string, received undefined',
		'source_reference: Invalid input: expected string, received undefined'
	]
};

const PASSWORD_RULE_CODES = new Set([
	'requires_uppercase',
	'requires_lowercase',
	'requires_digit',
	'requires_symbol'
]);
const NAMED_DEFAULT = /^Too (?:big|small): expected (?:string|array|set|number) /;
const ZOD_DEFAULT = /^(Too (small|big)|Invalid (input|string|number|option|value|format))/;

describe('no raw Zod default reaches a user', () => {
	for (const [name, schema, inputs] of cases) {
		it(name, () => {
			let issues = 0;
			const collapsed = new Set<string>();
			for (const input of inputs) {
				const r = schema.safeParse(input);
				for (const issue of r.error?.issues ?? []) {
					if (issue.code === 'unrecognized_keys') continue;
					issues++;
					const m = issue.message;
					const where = `${name}.${issue.path.join('.')}: ${m}`;
					const shown = fieldMessageText(m, (k) => get(_)(k));
					if (isCopyKey(m)) {
						// an authored message: a catalogue key with a full sentence
						expect(get(_)(m, { default: '' }), `${where}: no en.json entry`).toMatch(/\.$/);
						expect(shown, where).toMatch(/\.$/);
					} else if (PASSWORD_RULE_CODES.has(m)) {
						// Go's own rule code (Register tenant checks the default policy): the mapper turns it into a sentence
						expect(shown, where).toMatch(/\.$/);
						expect(shown, where).not.toBe(en.form.invalid);
					} else if (NAMED_DEFAULT.test(m)) {
						// a library default that names a length or a numeric floor / ceiling: read as the rule (M-9)
						expect(shown, where).toMatch(/\.$/);
						expect(shown, where).not.toBe(en.form.invalid);
					} else {
						// anything else (a library default for a rule nobody gave a key) reads "Check this value."
						expect(shown, where).toBe(en.form.invalid);
						collapsed.add(`${issue.path.join('.')}: ${m}`);
					}
					expect(shown, where).not.toBe(m);
					expect(shown, where).not.toMatch(ZOD_DEFAULT);
				}
			}
			expect(issues).toBeGreaterThan(0);
			// a rule with no message of its own reads "Check this value.": each one is listed, a new one fails here
			expect([...collapsed].sort()).toEqual(COLLAPSED[name] ?? []);
		});
	}
});
