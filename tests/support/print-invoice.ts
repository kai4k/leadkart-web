import { printOrder } from './print-order';

/** A tax invoice as wide as one gets: every column filled, crore amounts, long names. */
const line = (no: number) => ({
	no,
	description: 'Amoxycillin and Potassium Clavulanate Oral Suspension IP 228.5 mg',
	hsn: '30042019',
	unit: 'bottle',
	batches: [
		{
			number: 'AMXCLV24091A',
			manufactured_on: '2026-09-01',
			expiry_month: '2028-08',
			mrp_paise: 123456700,
			quantity: 100000
		}
	],
	quantity: 100000,
	unit_mrp_paise: 123456700,
	rate_paise: 98765400,
	discount_bps: 1250,
	gst_rate_bps: 1800,
	taxable_paise: 9876543200,
	cgst_paise: 888888800,
	sgst_paise: 888888800,
	igst_paise: 0,
	amount_paise: 11654320800,
	free_quantity: 10000,
	scheme_discount_paise: 12345600
});

export const printInvoice = {
	...printOrder,
	meta: { ...printOrder.meta, kind: 'invoice', number: 'INV/2026-27/000123', title: 'Tax invoice' },
	cancelled: false,
	bill_to: printOrder.supplier,
	ship_to: printOrder.deliver_to,
	due_on: '2027-01-19',
	terms_days: 30,
	place_of_supply: '27',
	place_name: 'Maharashtra',
	lines: Array.from({ length: 30 }, (_, i) => line(i + 1)),
	tax_rows: [
		{
			hsn: '30042019',
			rate_bps: 1800,
			taxable_paise: 296296296000,
			cgst_paise: 26666664000,
			sgst_paise: 26666664000,
			igst_paise: 0,
			tax_paise: 53333328000
		}
	],
	totals: {
		subtotal_paise: 296296296000,
		cgst_paise: 26666664000,
		sgst_paise: 26666664000,
		igst_paise: 0,
		round_off_paise: 0,
		grand_total_paise: 349629624000
	},
	terms: {
		declaration: 'We declare that this invoice shows the actual price.',
		jurisdiction: 'Pune'
	}
};
