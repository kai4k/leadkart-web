/**
 * What a company's data misses after an import (Go's `GET /data-completeness`, generated `DataCompleteness`): a
 * company without a GSTIN, 14 of 120 medicines without an HSN code (which blocks quoting and invoicing), 3 customers
 * without a pincode, and 2 product rows waiting in the Import inbox. Shared by the e2e and a11y specs.
 */
import { fake } from '../../support/fake/index.ts';
import { DataCompleteness } from '../../../src/lib/api/generated/openapi-zod.ts';

export const DATA_GAPS = fake(
	DataCompleteness,
	{
		kinds: [
			{ kind: 'product', total: 120, incomplete: 14 },
			{ kind: 'customer', total: 40, incomplete: 3 }
		],
		fields: [
			{ kind: 'product', field: 'hsn_code', records: 14, blocks: ['quoting', 'invoicing'] },
			{ kind: 'customer', field: 'pincode', records: 3, blocks: [] }
		],
		to_fix: [{ kind: 'products', rows: 2 }],
		company: { missing: [{ field: 'gstin', blocks: ['quoting', 'invoicing', 'purchasing'] }] }
	},
	{ seed: 'data-gaps' }
);
