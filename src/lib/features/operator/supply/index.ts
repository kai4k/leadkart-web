export * from './schemas';

/** The contacts upload and the import wizard it draws, fetched together when the upload page opens. */
export const loadSupplyUpload = (wizard: () => Promise<unknown>) =>
	Promise.all([import('./import-app.ts'), wizard()]).then(([m]) => ({ default: m.SupplyUpload }));
