/** A purchase order's print data, as Go's documents API answers it: written out, so a test can name its words. */
const party = (title: string, name: string) => ({
	title,
	name,
	contact_person: '',
	state_code: '27',
	state_name: 'Maharashtra',
	gstin: '',
	pan: '',
	drug_licences: '',
	phone: '',
	email: ''
});

export const printOrder = {
	layout_version: 1,
	meta: {
		kind: 'purchase-order',
		number: 'PO-0001',
		title: 'Purchase order',
		date: '2026-12-20',
		copy_labels: ['Original', 'Duplicate']
	},
	letterhead: {
		legal_name: 'Acme Pharma Private Limited',
		display_name: 'Acme Pharma',
		state_code: '27',
		state_name: 'Maharashtra',
		gstin: '',
		pan: '',
		phone: '',
		email: '',
		website: '',
		signatory_name: '',
		signatory_title: ''
	},
	cancelled: false,
	supplier: party('Supplier', 'Bharat Labs'),
	deliver_to: party('Deliver to', 'Acme Pharma'),
	expected_on: '',
	notes: '',
	lines: [
		{
			description: 'Syrup 100 ml',
			hsn: '3004',
			quantity: 10,
			free_quantity: 0,
			rate_paise: 10000,
			gst_rate_bps: 1200,
			taxable_paise: 100000,
			tax_paise: 12000,
			amount_paise: 112000
		}
	],
	taxable_paise: 100000,
	tax_paise: 12000,
	total_paise: 112000
};
