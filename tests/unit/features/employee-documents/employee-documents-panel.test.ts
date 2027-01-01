/** The documents panel says when Go answered only part of a member's documents. */
import { describe, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ read: undefined as unknown }));

vi.mock('#lib/api/bff-client.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	api: { get: vi.fn(() => Promise.resolve(h.read)) }
}));
vi.mock('#lib/features/auth/index.ts', async () => ({
	P: (await import('#lib/features/auth/permissions.ts')).P,
	session: { can: () => false, canAny: () => false, capabilities: undefined }
}));

import EmployeeDocumentsPanel from '#lib/features/employee-documents/components/EmployeeDocumentsPanel.svelte';
import { show } from '../../helpers/mount-with-query.ts';
import { shown } from '../../helpers/wait.ts';

describe('documents', () => {
	it('says the list was cut when Go has more', async () => {
		h.read = { items: [], has_more: true };
		show(EmployeeDocumentsPanel, { member: '00000000-0000-4000-8000-000000000001' });
		await shown('section', 'there are more');
	});
});
