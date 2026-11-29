/**
 * The Purchase app's sections as data: for each, the record pane, what the pane shows while no record is open (a
 * section's summary) and the one create action. How the list is read is `sectionRows` in `queries.ts`. The app component
 * is one frame over this table, so a new section is a new entry, not a new branch (OCP). Lives beside the components
 * because it names them.
 */
import type { Component } from 'svelte';
import { P } from '#lib/features/auth/index.ts';
import type { PurchaseSection } from '../view-models';
import BillDetail from './BillDetail.svelte';
import BillFormSheet from './BillFormSheet.svelte';
import ChallanDetail from './ChallanDetail.svelte';
import ChallanFormSheet from './ChallanFormSheet.svelte';
import DebitNoteDetail from './DebitNoteDetail.svelte';
import DebitNoteFormSheet from './DebitNoteFormSheet.svelte';
import JobWorkOverview from './JobWorkOverview.svelte';
import MaterialDetail from './MaterialDetail.svelte';
import MaterialFormSheet from './MaterialFormSheet.svelte';
import OrderDetail from './OrderDetail.svelte';
import OrderFormSheet from './OrderFormSheet.svelte';
import PayablesOverview from './PayablesOverview.svelte';
import PaymentDetail from './PaymentDetail.svelte';
import PaymentFormSheet from './PaymentFormSheet.svelte';
import ReceiptDetail from './ReceiptDetail.svelte';
import ReceiptFormSheet from './ReceiptFormSheet.svelte';
import SupplierDetail from './SupplierDetail.svelte';
import SupplierFormSheet from './SupplierFormSheet.svelte';

/** What every create sheet takes: it opens, closes and says which record it made. */
interface CreateSheetProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	onCreated?: (id: string) => void;
}

export interface SectionView {
	Detail: Component<{ id: string }>;
	/** shown in the record pane while no record is open */
	Overview?: Component;
	create?: {
		label: string;
		permission: string;
		Sheet: Component<CreateSheetProps>;
		/** the section the new record is in, when that is not this one (a payment made from Payables) */
		opens?: PurchaseSection;
	};
}

const asSheet = <C>(sheet: C): Component<CreateSheetProps> =>
	sheet as unknown as Component<CreateSheetProps>;

export const SECTION_VIEWS: Readonly<Record<PurchaseSection, SectionView>> = {
	orders: {
		Detail: OrderDetail,
		create: {
			label: 'New order',
			permission: P.purchaseOrdersManage,
			Sheet: asSheet(OrderFormSheet)
		}
	},
	receipts: {
		Detail: ReceiptDetail,
		create: {
			label: 'Book goods in',
			permission: P.purchaseReceiptsManage,
			Sheet: asSheet(ReceiptFormSheet)
		}
	},
	bills: {
		Detail: BillDetail,
		create: {
			label: 'Enter bill',
			permission: P.purchaseBillsManage,
			Sheet: asSheet(BillFormSheet)
		}
	},
	payables: {
		Detail: BillDetail,
		Overview: PayablesOverview,
		create: {
			label: 'Pay supplier',
			permission: P.purchasePaymentsRecord,
			Sheet: asSheet(PaymentFormSheet),
			opens: 'payments'
		}
	},
	payments: {
		Detail: PaymentDetail,
		create: {
			label: 'Pay supplier',
			permission: P.purchasePaymentsRecord,
			Sheet: asSheet(PaymentFormSheet)
		}
	},
	returns: {
		Detail: DebitNoteDetail,
		create: {
			label: 'Return goods',
			permission: P.purchaseBillsManage,
			Sheet: asSheet(DebitNoteFormSheet)
		}
	},
	suppliers: {
		Detail: SupplierDetail,
		create: {
			label: 'New supplier',
			permission: P.purchaseSuppliersManage,
			Sheet: asSheet(SupplierFormSheet)
		}
	},
	materials: {
		Detail: MaterialDetail,
		create: {
			label: 'New material',
			permission: P.purchaseMaterialsManage,
			Sheet: asSheet(MaterialFormSheet)
		}
	},
	'job-work': {
		Detail: ChallanDetail,
		Overview: JobWorkOverview,
		create: {
			label: 'Send to job worker',
			permission: P.purchaseJobworkManage,
			Sheet: asSheet(ChallanFormSheet)
		}
	}
};
