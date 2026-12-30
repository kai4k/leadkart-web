/**
 * The importer's lazy entries as the routes fetch them (`LazyPage`): each page's chunk is one lazy entry of the
 * `imports` area (`scripts/size/areas.mjs`), so nothing of it is on any app's first load. This file holds only the
 * `import()` calls.
 */
export const loadBookImport = () =>
	import('./book-app.ts').then((m) => ({ default: m.BookImport }));
/** The leads workbook's import page: the same book import over the leads workbook's sheets. */
export const loadLeadsBookImport = () =>
	import('./leads-book/imports-leads-book-screens.ts').then((m) => ({
		default: m.LeadsBookImport
	}));
export const loadWorkbookImport = () =>
	import('./workbook-app.ts').then((m) => ({ default: m.WorkbookImport }));
export const loadImportInbox = () =>
	import('./inbox-app.ts').then((m) => ({ default: m.ImportInbox }));
export const loadImportWizard = () =>
	import('./imports-screens.ts').then((m) => ({ default: m.ImportWizard }));
