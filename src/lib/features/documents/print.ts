/**
 * A document's print data (Go `PrintDocument`) as the blocks `PrintSheetView` draws. Words and layout only:
 * every amount and total is Go's, nothing is added up here.
 */
import type { z } from 'zod';
import type {
	PrintCreditNote,
	PrintCustomerStatement,
	PrintDebitNote,
	PrintDepositSlip,
	PrintDocument,
	PrintInvoice,
	PrintJobWorkChallan,
	PrintPackingSlip,
	PrintParty,
	PrintPurchaseOrder,
	PrintReceipt
} from '#lib/api/generated/contract/documents.ts';
import { formatBps, formatDate, formatMoney } from '#lib/utils/format.ts';

export type PrintData = z.output<typeof PrintDocument>;

type PrintColumn = { label: string; num?: boolean };
type PrintTable = { title?: string; columns: PrintColumn[]; rows: string[][] };
type PrintPartyBlock = { title: string; name: string; lines: string[] };
type PrintPair = { label: string; value: string };

export type PrintView = {
	/** Struck across the sheet ("Cancelled"). */
	banner?: string;
	facts: PrintPair[];
	parties: PrintPartyBlock[];
	tables: PrintTable[];
	totals: PrintPair[];
	words?: string;
	notes: string[];
	/** The company signs it: "For <legal name>". */
	signed: boolean;
	/** A rule for someone else to sign on. */
	signatureLine?: string;
};

const num = (label: string): PrintColumn => ({ label, num: true });
const text = (label: string): PrintColumn => ({ label });
const money = formatMoney;
const day = (value: string) => (value ? formatDate(value) : '');
/** `YYYY-MM` as "03/27". */
const month = (value: string) => (value ? `${value.slice(5, 7)}/${value.slice(2, 4)}` : '');
const lines = (...parts: (string | false | undefined)[]) => parts.filter(Boolean) as string[];
const pairs = (...list: [string, string | undefined][]): PrintPair[] =>
	list.flatMap(([label, value]) => (value ? [{ label, value }] : []));
const state = (p: { state_name: string; state_code: string }) =>
	p.state_name && `State: ${p.state_name} (${p.state_code})`;

function party(p: z.output<typeof PrintParty>): PrintPartyBlock {
	return {
		title: p.title,
		name: p.name,
		lines: lines(
			p.contact_person && `Attn: ${p.contact_person}`,
			...(p.address_lines ?? []),
			state(p),
			p.gstin && `GSTIN: ${p.gstin}`,
			p.pan && `PAN: ${p.pan}`,
			p.drug_licences && `Drug licences: ${p.drug_licences}`,
			p.phone && `Phone: ${p.phone}`,
			p.email && `Email: ${p.email}`
		)
	};
}

type Totals = z.output<typeof PrintInvoice>['totals'];

function totals(t: Totals): PrintPair[] {
	const tax: [string, number][] = [
		['CGST', t.cgst_paise],
		['SGST', t.sgst_paise],
		['IGST', t.igst_paise],
		['Round off', t.round_off_paise]
	];
	return pairs(
		['Subtotal', money(t.subtotal_paise)],
		...tax.map(([label, paise]): [string, string] => [label, paise ? money(paise) : '']),
		['Total', money(t.grand_total_paise)]
	);
}

const view = (over: Partial<PrintView>): PrintView => ({
	facts: [],
	parties: [],
	tables: [],
	totals: [],
	notes: [],
	signed: true,
	...over
});

function invoice(d: z.output<typeof PrintInvoice>): PrintView {
	return view({
		facts: pairs(
			['Invoice number', d.meta.number],
			['Invoice date', day(d.meta.date)],
			['Due date', day(d.due_on)],
			['Payment terms', d.terms_days ? `${d.terms_days} days` : ''],
			['Place of supply', d.place_name && `${d.place_name} (${d.place_of_supply})`]
		),
		parties: [party(d.bill_to), party(d.ship_to)],
		tables: [
			{
				columns: [
					num('#'),
					text('Item'),
					text('HSN'),
					text('Batch'),
					text('Exp.'),
					num('Qty'),
					num('MRP'),
					num('Rate'),
					num('Disc.'),
					num('GST'),
					num('Taxable'),
					num('Amount')
				],
				rows: (d.lines ?? []).map((l) => [
					String(l.no),
					lines(
						l.description,
						Boolean(l.scheme_discount_paise) &&
							`Less scheme discount ${money(l.scheme_discount_paise)}`
					).join('\n'),
					l.hsn,
					(l.batches ?? [])
						.map((b) =>
							lines(
								b.number,
								b.manufacturer && `Mfr ${b.manufacturer}`,
								b.manufactured_on && `Mfg ${day(b.manufactured_on)}`
							).join('\n')
						)
						.join('\n'),
					(l.batches ?? []).map((b) => month(b.expiry_month)).join('\n'),
					l.free_quantity && !l.scheme_discount_paise
						? `${l.quantity} + ${l.free_quantity} free ${l.unit}`
						: `${l.quantity} ${l.unit}`,
					money(l.unit_mrp_paise),
					money(l.rate_paise),
					formatBps(l.discount_bps),
					formatBps(l.gst_rate_bps),
					money(l.taxable_paise),
					money(l.amount_paise)
				])
			},
			{
				title: 'Tax summary',
				columns: [
					text('HSN'),
					num('Rate'),
					num('Taxable'),
					num('CGST'),
					num('SGST'),
					num('IGST'),
					num('Tax')
				],
				rows: (d.tax_rows ?? []).map((r) => [
					r.hsn,
					formatBps(r.rate_bps),
					money(r.taxable_paise),
					money(r.cgst_paise),
					money(r.sgst_paise),
					money(r.igst_paise),
					money(r.tax_paise)
				])
			}
		],
		totals: totals(d.totals),
		words: d.amount_in_words,
		notes: lines(
			...(d.terms.lines ?? []),
			d.terms.declaration,
			d.terms.jurisdiction && `Subject to ${d.terms.jurisdiction} jurisdiction.`
		)
	});
}

function creditNote(d: z.output<typeof PrintCreditNote>): PrintView {
	return view({
		facts: pairs(
			['Number', d.meta.number],
			['Date', day(d.meta.date)],
			['Against invoice', d.invoice_number],
			['Invoice date', day(d.invoice_date)],
			['Reason', d.reason]
		),
		parties: [party(d.bill_to)],
		tables: [
			{
				columns: [
					num('Line'),
					text('Item'),
					text('HSN'),
					num('GST'),
					num('Taxable'),
					num('CGST'),
					num('SGST'),
					num('IGST')
				],
				rows: (d.lines ?? []).map((l) => [
					String(l.no),
					l.description,
					l.hsn,
					formatBps(l.gst_rate_bps),
					money(l.taxable_paise),
					money(l.cgst_paise),
					money(l.sgst_paise),
					money(l.igst_paise)
				])
			}
		],
		totals: totals(d.totals),
		words: d.amount_in_words
	});
}

function receipt(d: z.output<typeof PrintReceipt>): PrintView {
	const applied = (d.applications ?? []).map((a) => [a.number, money(a.amount_paise)]);
	if (d.on_account_paise) applied.push(['Kept on account', money(d.on_account_paise)]);
	return view({
		facts: pairs(
			['Receipt number', d.meta.number],
			['Date', day(d.meta.date)],
			['Method', d.method],
			['Reference', d.reference],
			['Order', d.order_number]
		),
		parties: [party(d.customer)],
		tables: [{ columns: [text('Applied to'), num('Amount')], rows: applied }],
		totals: pairs(['Amount received', money(d.amount_paise)]),
		words: d.amount_in_words
	});
}

function packingSlip(d: z.output<typeof PrintPackingSlip>): PrintView {
	return view({
		facts: pairs(
			['Order', d.order_number],
			['Invoice', d.invoice_number],
			['Dispatch date', day(d.dispatched_on)],
			['Carrier', d.carrier],
			['Docket number', d.docket],
			['Boxes', d.boxes ? String(d.boxes) : ''],
			['Weight', d.weight_grams ? `${d.weight_grams} g` : '']
		),
		parties: [party(d.ship_to)],
		tables: [
			{
				columns: [num('#'), text('Item'), text('Batch'), text('Exp.'), num('Qty')],
				rows: (d.lines ?? []).map((l) => [
					String(l.no),
					l.description,
					(l.batches ?? []).map((b) => `${b.number} (${b.quantity})`).join('\n'),
					(l.batches ?? []).map((b) => month(b.expiry_month)).join('\n'),
					l.free_quantity
						? `${l.quantity} + ${l.free_quantity} free ${l.unit}`
						: `${l.quantity} ${l.unit}`
				])
			}
		],
		signed: false
	});
}

function purchaseOrder(d: z.output<typeof PrintPurchaseOrder>): PrintView {
	return view({
		facts: pairs(
			['Number', d.meta.number],
			['Date', day(d.meta.date)],
			['Wanted by', day(d.expected_on)]
		),
		parties: [party(d.supplier), party(d.deliver_to)],
		tables: [
			{
				columns: [
					num('#'),
					text('Item'),
					text('HSN'),
					num('Qty'),
					num('Free'),
					num('Rate'),
					num('GST'),
					num('Amount')
				],
				rows: (d.lines ?? []).map((l, i) => [
					String(i + 1),
					l.description,
					l.hsn,
					String(l.quantity),
					l.free_quantity ? String(l.free_quantity) : '',
					money(l.rate_paise),
					formatBps(l.gst_rate_bps),
					money(l.amount_paise)
				])
			}
		],
		totals: pairs(
			['Subtotal', money(d.taxable_paise)],
			['GST', money(d.tax_paise)],
			['Total', money(d.total_paise)]
		),
		words: d.amount_in_words,
		notes: lines(
			d.notes && `Notes: ${d.notes}`,
			`Please quote ${d.meta.number} on your delivery challan and your invoice.`
		)
	});
}

function debitNote(d: z.output<typeof PrintDebitNote>): PrintView {
	return view({
		facts: pairs(
			['Number', d.meta.number],
			['Date', day(d.meta.date)],
			['Against bill', d.bill_number],
			['Bill date', day(d.bill_date)],
			['Reason', d.reason]
		),
		parties: [party(d.supplier)],
		tables: [
			{
				columns: [
					num('#'),
					text('Item'),
					text('HSN'),
					text('Batch'),
					num('Qty'),
					num('Rate'),
					num('GST'),
					num('Taxable'),
					num('CGST'),
					num('SGST'),
					num('IGST'),
					num('Amount')
				],
				rows: (d.lines ?? []).map((l, i) => [
					String(i + 1),
					l.description,
					l.hsn,
					l.batch_number,
					String(l.quantity),
					money(l.rate_paise),
					formatBps(l.gst_rate_bps),
					money(l.taxable_paise),
					money(l.cgst_paise),
					money(l.sgst_paise),
					money(l.igst_paise),
					money(l.amount_paise)
				])
			}
		],
		totals: totals(d.totals),
		words: d.amount_in_words
	});
}

function depositSlip(d: z.output<typeof PrintDepositSlip>): PrintView {
	const cheques = d.cheques ?? [];
	return view({
		facts: pairs(['Slip number', d.meta.number], ['Date', day(d.meta.date)]),
		parties: [
			{
				title: 'Deposit to',
				name: d.account.name,
				lines: lines(
					d.account.bank && `Bank: ${lines(d.account.bank, d.account.branch).join(', ')}`,
					d.account.ifsc && `IFSC: ${d.account.ifsc}`,
					d.account.account_number && `Account number: ${d.account.account_number}`
				)
			}
		],
		tables: [
			{
				columns: [
					num('#'),
					text('Cheque number'),
					text('Date'),
					text('Drawee bank'),
					text('Drawer'),
					num('Amount')
				],
				rows: cheques.map((c, i) => [
					String(i + 1),
					c.number,
					day(c.on),
					c.drawee_bank,
					c.drawer_name,
					money(c.amount_paise)
				])
			}
		],
		totals: pairs(['Cheques', String(cheques.length)], ['Total', money(d.total_paise)]),
		words: d.amount_in_words,
		signed: false,
		signatureLine: 'Depositor’s signature'
	});
}

function jobWork(d: z.output<typeof PrintJobWorkChallan>): PrintView {
	return view({
		facts: pairs(
			['Challan number', d.meta.number],
			['Date', day(d.meta.date)],
			['Place of supply', d.place_of_supply],
			['Purpose', d.purpose ? `Job work: ${d.purpose}` : 'Job work']
		),
		parties: [party(d.job_worker)],
		tables: [
			{
				columns: [
					num('#'),
					text('Description'),
					text('HSN'),
					text('UQC'),
					num('Qty'),
					num('Taxable value'),
					num('GST rate')
				],
				rows: (d.lines ?? []).map((l, i) => [
					String(i + 1),
					l.description,
					l.hsn,
					l.uqc,
					String(l.quantity),
					money(l.value_paise),
					formatBps(l.gst_rate_bps)
				])
			}
		],
		totals: pairs(['Total value', money(d.total_paise)]),
		words: d.amount_in_words,
		notes: [
			`Goods sent for job work under section 143 of the CGST Act; to be returned by ${day(d.return_due_on)}.`
		]
	});
}

function statement(d: z.output<typeof PrintCustomerStatement>): PrintView {
	const balance = (b: { paise: number; side: string }) => lines(money(b.paise), b.side).join(' ');
	const tables: PrintTable[] = [
		{
			columns: [
				text('Date'),
				text('Document'),
				text('Particulars'),
				num('Debit'),
				num('Credit'),
				num('Balance')
			],
			rows: (d.rows ?? []).map((r) => [
				day(r.on),
				r.number,
				r.applied_paise ? `${r.narration} (${money(r.applied_paise)} applied)` : r.narration,
				r.debit_paise ? money(r.debit_paise) : '',
				r.credit_paise ? money(r.credit_paise) : '',
				balance(r.running)
			])
		}
	];
	if (d.bills?.length) {
		tables.push({
			title: 'Unpaid bills',
			columns: [
				text('Document'),
				text('Date'),
				text('Due date'),
				num('Amount'),
				num('Outstanding'),
				num('Days overdue')
			],
			rows: d.bills.map((b) => [
				b.number,
				day(b.on),
				day(b.due),
				money(b.amount_paise),
				money(b.outstanding_paise),
				b.days_overdue ? String(b.days_overdue) : ''
			])
		});
	}
	return view({
		facts: pairs(
			['Period', `${day(d.from)} to ${day(d.to)}`],
			['Opening balance', balance(d.opening)]
		),
		parties: [party(d.customer)],
		tables,
		totals: pairs(
			['Total debit', money(d.total_debit_paise)],
			['Total credit', money(d.total_credit_paise)],
			['Closing balance', balance(d.closing)]
		)
	});
}

/** `meta.kind` names the shape; the generated union cannot narrow on it. */
const VIEWS: Record<string, (d: never) => PrintView> = {
	invoice,
	'credit-note': creditNote,
	receipt,
	'packing-slip': packingSlip,
	'purchase-order': purchaseOrder,
	'debit-note': debitNote,
	'deposit-slip': depositSlip,
	'job-work-challan': jobWork,
	'customer-statement': statement
};

export function printView(data: PrintData): PrintView {
	const view = (VIEWS[data.meta.kind] as (d: PrintData) => PrintView)(data);
	return data.cancelled ? { ...view, banner: 'Cancelled' } : view;
}
