import { createMutation } from '@tanstack/svelte-query';
import { createResourceMutation } from '#lib/api/mutations.ts';
import { queryRoots } from '#lib/api/query-keys.ts';
import { createInfiniteList } from '#lib/hooks/index.ts';
import { saveFile } from '#lib/utils/save-file.ts';
import * as api from './api';
import type { EmployeeDocument, UploadForm } from './schemas';

const root = [...queryRoots.users, 'documents'] as const;

export const documentsList = (member: () => string, archived: () => boolean) =>
	createInfiniteList<EmployeeDocument>({
		read: () => {
			const [id, old] = [member(), archived()];
			return {
				queryKey: [...root, id, old] as const,
				queryFn: ({ cursor, signal }) => api.listDocuments(id, old, cursor, signal)
			};
		}
	});

export const addDocumentMutation = () =>
	createResourceMutation({
		fn: (v: { member: string; form: UploadForm }) => api.addDocument(v.member, v.form),
		invalidate: (v) => [[...root, v.member]],
		successToast: 'Document added',
		inlineErrors: true
	});

export const archiveDocumentMutation = () =>
	createResourceMutation({
		fn: (v: { member: string; id: string; reason: string }) =>
			api.archiveDocument(v.member, v.id, v.reason),
		invalidate: (v) => [[...root, v.member]],
		successToast: 'Document archived',
		inlineErrors: true
	});

export const downloadDocumentMutation = () =>
	createMutation(() => ({
		mutationFn: async (v: { member: string; doc: EmployeeDocument }) => {
			const file = await api.downloadDocument(v.member, v.doc);
			saveFile(file.blob, file.name || v.doc.title);
		}
	}));
