import { globSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createModuleGraph, type ModuleGraph } from '../../support/module-graph.ts';

/**
 * A components barrel (`src/lib/components/<group>/index.ts`) is read by the shell and by nearly every app, and a
 * Svelte component module is never tree-shaken (it registers its events when it loads), so every component a barrel
 * carries loads wherever the barrel is read: in the chunks every app shares (`scripts/size/areas.mjs`, `shared`). A piece that
 * one app renders, or only the catalogue, is imported by its own file (or its own folder's index) and is not in the
 * barrel. `readers` are the globs of the files allowed to import it: a new reader is a reviewed edit, either widening
 * the globs or putting the piece back in the barrel with this list shrinking. Stories never ship and are not readers.
 */
const DEV = 'src/routes/(dev)/**';
const BY_FILE: Readonly<Record<string, { file: string; readers: readonly string[] }>> = {
	'ui:Slider': { file: 'ui/slider/Slider.svelte', readers: [DEV] },
	'ui:Accordion': { file: 'ui/accordion/accordion.svelte', readers: [DEV] },
	'ui:AvatarGroup': { file: 'ui/avatar/avatar-group.svelte', readers: [DEV] },
	'ui:Breadcrumb': { file: 'ui/breadcrumb/breadcrumb.svelte', readers: [DEV] },
	'form:FileDropZone': {
		file: 'form/FileDropZone.svelte',
		// the import wizard's Upload step, and the picture field (ImageField)
		readers: [
			'src/lib/features/imports/**',
			'src/lib/components/form/ImageField.svelte',
			'src/lib/features/company-settings/**',
			'src/lib/features/employee-documents/**',
			DEV
		]
	},
	'form:CheckboxGroup': {
		file: 'form/CheckboxGroup.svelte',
		// the companies of a person to reset (Team, People), the cheques of a deposit slip (Payments), the forms of
		// a drug licence (Settings, a lead's) and the weekly days off (Workday rules)
		readers: [
			'src/lib/features/account-recovery/**',
			'src/lib/features/payments/**',
			'src/lib/features/tenant/**',
			'src/lib/features/workday/**',
			'src/lib/features/tasks/**',
			'src/lib/features/leads/**',
			DEV
		]
	},
	// few apps' fields (first-load task, 2026-12-10): in the barrel, every app that reads it for a text field loaded them
	'form:MfaCodeField': {
		file: 'form/MfaCodeField.svelte',
		// sign-in and enrolment (and StepUpField, its neighbour)
		readers: [
			'src/lib/features/auth/**',
			'src/lib/components/form/StepUpField.svelte',
			// through StepUpField
			'src/lib/features/operator/**',
			'src/lib/layouts/StepUpDialog.svelte',
			DEV
		]
	},
	'form:StepUpField': {
		file: 'form/StepUpField.svelte',
		// entering a company, impersonating, the shell's own "Confirm it's you", and changing one's own second factor
		readers: [
			'src/lib/features/auth/components/TwoStepDialog.svelte',
			'src/lib/features/operator/**',
			'src/lib/layouts/StepUpDialog.svelte',
			DEV
		]
	},
	'form:ActionForm': {
		file: 'form/ActionForm.svelte',
		// the server-action forms: sign-in and account, company settings, the forced password change, a new role
		readers: [
			'src/lib/features/auth/**',
			'src/lib/features/tenant/**',
			'src/routes/(app)/must-change-password/**',
			'src/routes/(app)/settings/roles/new/**',
			DEV
		]
	},
	'form:PasswordField': {
		file: 'form/PasswordField.svelte',
		// sign-in, password change, a new company's or member's first password
		readers: [
			'src/lib/features/auth/**',
			'src/lib/features/operator/**',
			'src/lib/features/users/**',
			'src/routes/(app)/must-change-password/**',
			DEV
		]
	},
	'form:Switch': {
		file: 'form/Switch.svelte',
		readers: [
			'src/lib/features/home/**',
			'src/lib/features/operator/supply/**',
			'src/lib/features/company-settings/**',
			'src/lib/features/tenant/**',
			'src/lib/features/purchase/**',
			'src/lib/features/leave/**',
			'src/lib/features/leads/settings/**',
			'src/lib/features/tasks/**',
			'src/lib/features/notifications/**',
			DEV
		]
	},
	'form:LineItemsEditor': {
		file: 'form/LineItemsEditor.svelte',
		// the documents with lines: quotations and credit notes, the purchase documents, the targets grid, and the
		// bills a credit is set against (credit, through OpenBillsSettlement)
		readers: [
			'src/lib/features/credit/**',
			'src/lib/features/orders/**',
			'src/lib/features/payments/**',
			'src/lib/features/purchase/**',
			'src/lib/features/targets/**',
			DEV
		]
	},
	'form:LineAdder': {
		file: 'form/LineAdder.svelte',
		readers: ['src/lib/features/orders/**', 'src/lib/features/purchase/**', DEV]
	},
	'form:TypeaheadField': {
		file: 'form/TypeaheadField.svelte',
		readers: [
			'src/lib/features/orders/**',
			'src/lib/features/payments/**',
			'src/lib/features/purchase/**',
			'src/lib/features/schemes/**',
			DEV
		]
	},
	'form:PaymentFields': {
		file: 'form/PaymentFields.svelte',
		readers: [
			'src/lib/features/credit/**',
			// the cancel dialogs of an order and a receipt, through MoneyChoiceFields (its refund fields)
			'src/lib/features/orders/**',
			'src/lib/features/payments/**',
			'src/lib/features/purchase/**',
			DEV
		]
	},
	'form:TimeField': {
		file: 'form/TimeField.svelte',
		// a callback's time: lead reminders and follow-ups, and a supply verification call
		readers: ['src/lib/features/leads/**', 'src/lib/features/operator/supply/**', DEV]
	},
	'form:PickList': {
		file: 'form/PickList.svelte',
		readers: ['src/lib/features/leads/**', DEV] // picking a distribution's members
	},
	'data:IdentityCell': { file: 'data/IdentityCell.svelte', readers: [DEV] },
	// the register layout of a list: Stock's medicines, batches and movements (W3 lists plan 6), and the catalogue
	'data:ListRegister': {
		file: 'data/ListRegister.svelte',
		readers: ['src/lib/features/inventory/**', DEV]
	},
	'data:EditableCell': {
		file: 'data/EditableCell.svelte',
		// the import wizard's Review step and a stock count's counted packs
		readers: ['src/lib/features/imports/**', 'src/lib/features/stock-counts/**', DEV]
	},
	'data:WidgetGrid': {
		file: 'data/WidgetGrid.svelte',
		// the Home board, and the tiles of "Complete your data" (Home's own page)
		readers: [
			'src/lib/features/home/**',
			'src/lib/features/completeness/**',
			'src/lib/features/team-today/**',
			DEV
		]
	},
	// what an import left out of a record (workbook importer): the record panes of Stock, Leads, Purchase and the
	// company settings (Leads, Purchase and the settings fetch it lazily), and an opening bill without its number (Payments, through OpeningBillGaps)
	'feedback:MissingFieldsTray': {
		file: 'feedback/MissingFieldsTray.svelte',
		// (credit: the reason-asking dialog's loader sits in the same lazy file)
		readers: [
			'src/lib/features/credit/**',
			// the reason-asking dialog's loader (revoking a share link)
			'src/lib/features/documents/**',
			'src/lib/features/inventory/**',
			// the reason-asking dialog's loader (reversing a write-off, taking back a refund)
			'src/lib/features/orders/**',
			'src/lib/features/leads/**',
			'src/lib/features/payments/**',
			'src/lib/features/purchase/**',
			'src/routes/(app)/settings/tenant/**',
			DEV
		]
	},
	// what an action Go refused for a missing field says: quoting and invoicing (Orders), dispatching (Dispatch), buying
	// (Purchase), taking stock out of a batch without its number (Stock)
	'feedback:MissingFieldNote': {
		file: 'feedback/MissingFieldNote.svelte',
		readers: [
			'src/lib/features/inventory/**',
			'src/lib/features/orders/**',
			'src/lib/features/dispatch/**',
			'src/lib/features/purchase/**',
			DEV
		]
	},
	'data:ImportAction': {
		file: 'data/ImportAction.svelte',
		// the apps with an import page: Team, Stock, Payments, Purchase, Leads; and company settings (Import a workbook)
		readers: [
			'src/lib/features/operator/supply/**',
			'src/lib/features/users/**',
			'src/lib/features/inventory/**',
			'src/lib/features/payments/**',
			'src/lib/features/purchase/**',
			'src/lib/features/leads/**',
			'src/routes/(app)/settings/tenant/**',
			DEV
		]
	},
	'data:MoneyCell': {
		file: 'data/MoneyCell.svelte',
		// Reports: the sales and the activity targets grids
		readers: ['src/lib/features/targets/**', 'src/lib/features/performance/**', DEV]
	},
	'data:ActiveListSection': {
		file: 'data/ActiveListSection.svelte',
		// the lists of records switched off, never deleted: bank accounts, GST rates, holidays
		readers: [
			'src/lib/features/company-settings/**',
			'src/lib/features/workday/**',
			'src/lib/features/leave/**',
			DEV
		]
	},
	'data:RowActionsMenu': {
		file: 'data/RowActionsMenu.svelte',
		readers: ['src/lib/features/inventory/**', 'src/lib/features/tenant/**'] // Stock (batches)
	}
};

const norm = (f: string) => f.replaceAll('\\', '/');

/**
 * The modules among `modules` that load `piece`: the piece's file, and every module that imports or re-exports a
 * carrier (a folder's `import Root from './x.svelte'; export { Root as X }` as much as `export … from`).
 */
export function carriersOf(
	graph: ModuleGraph,
	modules: readonly string[],
	piece: string
): Set<string> {
	const carriers = new Set([piece]);
	for (let grew = true; grew;) {
		grew = false;
		for (const m of modules) {
			if (carriers.has(m)) continue;
			const loads = graph
				.edges(m)
				.some((e) => !e.typeOnly && e.target !== undefined && carriers.has(e.target));
			if (loads) {
				carriers.add(m);
				grew = true;
			}
		}
	}
	return carriers;
}

/** The files among `files` that load a carrier of the piece (any import but a type-only one), carriers left out. */
export function importersOf(
	graph: ModuleGraph,
	files: readonly string[],
	carriers: ReadonlySet<string>
): string[] {
	return files.filter(
		(f) =>
			!carriers.has(f) &&
			graph.edges(f).some((e) => !e.typeOnly && e.target !== undefined && carriers.has(e.target))
	);
}

describe('a components barrel carries no piece one reader renders', () => {
	const PIECE = 'src/lib/components/data/Cell.svelte';
	const fixture = createModuleGraph({
		[PIECE]: '',
		'src/lib/components/data/cell/index.ts':
			"import Root from '../Cell.svelte';\nexport { Root as Cell };",
		'src/lib/components/data/index.ts': "export * from './cell/index.ts';",
		'src/lib/components/data/other.ts': "import type { default as C } from './Cell.svelte';",
		'src/lib/features/home/A.svelte':
			'<script lang="ts">\n\timport Cell from \'#lib/components/data/Cell.svelte\';\n</script>\n<Cell />',
		'src/lib/features/leads/B.ts': "export const lazy = () => import('#lib/components/data/cell');"
	});
	const modules = [
		PIECE,
		'src/lib/components/data/cell/index.ts',
		'src/lib/components/data/index.ts',
		'src/lib/components/data/other.ts'
	];

	it('finds the modules that load a piece, through a folder index and a star re-export', () => {
		expect([...carriersOf(fixture, modules, PIECE)].sort()).toEqual([
			PIECE,
			'src/lib/components/data/cell/index.ts',
			'src/lib/components/data/index.ts'
		]);
	});

	it('finds every file that loads the piece, by its file, its folder or dynamically', () => {
		const carriers = carriersOf(fixture, modules, PIECE);
		expect(
			importersOf(
				fixture,
				[...modules, 'src/lib/features/home/A.svelte', 'src/lib/features/leads/B.ts'],
				carriers
			)
		).toEqual(['src/lib/features/home/A.svelte', 'src/lib/features/leads/B.ts']);
	});

	const graph = createModuleGraph();
	const components = globSync('src/lib/components/**/*.{ts,svelte}').map(norm);
	const sources = globSync('src/**/*.{ts,svelte}')
		.map(norm)
		.filter((f) => !/\.(test|spec|stories)\.(ts|svelte)$/.test(f));

	it.each(Object.entries(BY_FILE))(
		'%s is not in its barrel, and only its readers import it (%o)',
		(key, { file, readers }) => {
			const group = key.split(':')[0]!;
			const piece = `src/lib/components/${file}`;
			expect(components).toContain(piece);
			const carriers = carriersOf(graph, components, piece);
			expect(carriers.has(`src/lib/components/${group}/index.ts`)).toBe(false);
			const allowed = new Set(readers.flatMap((g) => globSync(g)).map(norm));
			const importers = importersOf(graph, sources, carriers);
			expect(importers.length).toBeGreaterThan(0);
			expect(importers.filter((f) => !allowed.has(f))).toEqual([]);
		}
	);
});
