import type { LegalDocument } from '../types.ts';

// Draft text: the owner replaces it (O-7). Headings are fixed by the production plan (Task 8).
export const privacy: LegalDocument = {
	key: 'privacy',
	title: 'Privacy policy',
	updatedOn: '2026-12-17',
	sections: [
		{
			heading: 'Who we are',
			paragraphs: [
				'LeadKart is a service for pharmaceutical PCD companies: it runs their leads, orders, stock and team, and it sells verified leads. It is operated by [[owner: legal name of the company]], [[owner: registered address]].',
				'This policy says what personal data LeadKart holds, why, and what you can ask of us.'
			]
		},
		{
			heading: 'What we collect',
			paragraphs: ['We hold only what the service needs:'],
			list: [
				'Account details: name, work email, phone, role and the company you work for.',
				'What you enter in the service: leads, customers, orders, stock, documents and notes.',
				'Sign-in and security records: when and from which address you signed in, and the actions you took (every change is recorded).',
				'Contacts of the leads LeadKart sells: name, phone, business name, place and what they asked about.'
			]
		},
		{
			heading: 'Why we use it',
			paragraphs: [
				'To run the service for your company, keep it secure, answer you when you ask for help, keep the records the law asks a business to keep, and bill for the service.',
				'We do not sell the data a company enters, and we do not use it to advertise.'
			]
		},
		{
			heading: 'Leads LeadKart sells',
			paragraphs: [
				'LeadKart verifies every lead it sells on a call. On that call the contact is asked whether LeadKart may share their name, phone and business details with pharmaceutical companies looking for partners, and the answer, who asked and when are recorded. LeadKart sells only contacts who said yes.',
				'A contact who no longer wants to be called can tell us at any time; we mark them do-not-contact and sell them no further.'
			]
		},
		{
			heading: 'Who we share it with',
			paragraphs: [
				'A company that buys a lead receives that contact. Otherwise we share data only with the providers who run the service for us (hosting, email, messages), under contract and only for that purpose, or when the law requires it.'
			]
		},
		{
			heading: 'Where it is stored',
			paragraphs: ['Data is stored and processed in India, including its backups.']
		},
		{
			heading: 'How long we keep it',
			paragraphs: [
				'Business records (orders, invoices, payments and stock) are kept as long as GST law requires, 72 months at least. Server logs are kept for 180 days. A record is never deleted while the law asks us to keep it; a person or company that leaves is marked inactive.'
			]
		},
		{
			heading: 'Your rights',
			paragraphs: [
				'You may ask what data we hold about you, have it corrected, have it erased where the law does not ask us to keep it, and withdraw a consent you gave. Write to the grievance officer below; we answer within 30 days.'
			]
		},
		{
			heading: 'Security',
			paragraphs: [
				'Data travels encrypted, access is limited to the people who need it, and every change is recorded with who made it.'
			]
		},
		{
			heading: 'Grievance officer',
			paragraphs: [
				'Questions and complaints about your data go to our grievance officer, whose details are on the Grievance officer page.'
			]
		},
		{
			heading: 'Changes',
			paragraphs: [
				'When this policy changes we update the date above and tell signed-in users of any change that matters to them.'
			]
		}
	]
};
