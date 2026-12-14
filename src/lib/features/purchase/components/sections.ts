/**
 * The Purchase app's sections as data: for each, the record pane, what the pane shows while no record is open (a
 * section's summary) and the one create action. How the list is read is `sectionRows` in `queries.ts`. The app component
 * is one frame over this table, so a new section is a new entry, not a new branch (OCP). Lives beside the components
 * because it names them.
 *
 * The record panes and summaries are the route's own (small, and every section shows one). Every form sheet is a
 * dynamic import, fetched the first time it is opened: the sheets are the heavy part (the lines editor, the pickers) and
 * a person who only reads never loads them.
 */
import type { Component } from 'svelte';
import { P } from '#lib/features/auth/index.ts';
import type { PurchaseSection } from '../view-models';
import BillDetail from './BillDetail.svelte';
import ChallanDetail from './ChallanDetail.svelte';
import DebitNoteDetail from './DebitNoteDetail.svelte';
import JobWorkOverview from './JobWorkOverview.svelte';
import MaterialDetail from './MaterialDetail.svelte';
import OpeningPayableDetail from './OpeningPayableDetail.svelte';
import OrderDetail from './OrderDetail.svelte';
import PayablesOverview from './PayablesOverview.svelte';
import PaymentDetail from './PaymentDetail.svelte';
import ReceiptDetail from './ReceiptDetail.svelte';
import ReorderDetail from './ReorderDetail.svelte';
import SupplierDetail from './SupplierDetail.svelte';

type Loader<Props extends Record<string, unknown>> = () => Promise<{ default: Component<Props> }>;

/** What every create sheet takes: it opens, closes and says which record it made. */
type CreateSheetProps = {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	onCreated?: (id: string) => void;
};

export interface SectionView {
	Detail: Component<{ id: string }>;
	/** a row of the old books (an opening, lane OA): its own resource and route, never the section's document */
	OpeningDetail?: Component<{ id: string }>;
	/** shown in the record pane while no record is open */
	Overview?: Component;
	create?: {
		label: string;
		permission: string;
		Sheet: Loader<CreateSheetProps>;
		/** the section the new record is in, when that is not this one (a payment made from Payables) */
		opens?: PurchaseSection;
	};
}

/** A sheet takes more props than every create sheet shares (the record it starts from): they are all optional. */
const asSheet = (load: () => Promise<{ default: unknown }>): Loader<CreateSheetProps> =>
	load as unknown as Loader<CreateSheetProps>;

const paymentSheet = () => import('./PaymentFormSheet.svelte');

export const SECTION_VIEWS: Readonly<Record<PurchaseSection, SectionView>> = {
	orders: {
		Detail: OrderDetail,
		create: {
			label: 'New order',
			permission: P.purchaseOrdersManage,
			Sheet: asSheet(() => import('./OrderFormSheet.svelte'))
		}
	},
	receipts: {
		Detail: ReceiptDetail,
		create: {
			label: 'Book goods in',
			permission: P.purchaseReceiptsManage,
			Sheet: asSheet(() => import('./ReceiptFormSheet.svelte'))
		}
	},
	bills: {
		Detail: BillDetail,
		create: {
			label: 'Enter bill',
			permission: P.purchaseBillsManage,
			Sheet: asSheet(() => import('./BillFormSheet.svelte'))
		}
	},
	payables: {
		Detail: BillDetail,
		OpeningDetail: OpeningPayableDetail,
		Overview: PayablesOverview,
		create: {
			label: 'Pay supplier',
			permission: P.purchasePaymentsRecord,
			Sheet: asSheet(paymentSheet),
			opens: 'payments'
		}
	},
	payments: {
		Detail: PaymentDetail,
		create: {
			label: 'Pay supplier',
			permission: P.purchasePaymentsRecord,
			Sheet: asSheet(paymentSheet)
		}
	},
	returns: {
		Detail: DebitNoteDetail,
		create: {
			label: 'Return goods',
			permission: P.purchaseBillsManage,
			Sheet: asSheet(() => import('./DebitNoteFormSheet.svelte'))
		}
	},
	suppliers: {
		Detail: SupplierDetail,
		create: {
			label: 'New supplier',
			permission: P.purchaseSuppliersManage,
			Sheet: asSheet(() => import('./SupplierFormSheet.svelte'))
		}
	},
	materials: {
		Detail: MaterialDetail,
		create: {
			label: 'New material',
			permission: P.purchaseMaterialsManage,
			Sheet: asSheet(() => import('./MaterialFormSheet.svelte'))
		}
	},
	// a list of what to buy: no create action of its own (the record pane starts the order)
	reorder: { Detail: ReorderDetail },
	'job-work': {
		Detail: ChallanDetail,
		Overview: JobWorkOverview,
		create: {
			label: 'Send to job worker',
			permission: P.purchaseJobworkManage,
			Sheet: asSheet(() => import('./ChallanFormSheet.svelte'))
		}
	}
};
