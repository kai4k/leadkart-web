/** Gateway for a member's employee documents. HTTP shape and parse only. */
import { api } from '#lib/api/bff-client.ts';
import { FileCreated } from '#lib/api/generated/contract/documents.ts';
import { seg } from '#lib/utils/path-segment.ts';
import { documentListSchema, type EmployeeDocument, type UploadForm } from './schemas';

const documents = (member: string) => `/v1/users/${seg(member)}/documents` as const;

export const listDocuments = (
	member: string,
	archived: boolean,
	cursor?: string,
	signal?: AbortSignal
) =>
	api.get(documents(member), documentListSchema, {
		query: { archived: archived || undefined, cursor },
		signal
	});

export async function addDocument(member: string, { file, kind, title }: UploadForm) {
	const form = new FormData();
	form.set('file', file);
	const { id } = await api.postForm('/v1/files/employee-documents', form, FileCreated);
	await api.post(documents(member), { file_id: id, kind, title });
}

export const archiveDocument = (member: string, id: string, reason: string) =>
	api.post(`${documents(member)}/${seg(id)}/archivals`, { reason });

export const downloadDocument = (member: string, doc: EmployeeDocument) =>
	api.postFile(`${documents(member)}/${seg(doc.id)}/export`, doc.content_type);
