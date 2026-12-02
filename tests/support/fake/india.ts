/**
 * The Indian pharma PCD world the fakes are drawn from: places a PCD company sells into (with the GST state code and
 * a real PIN of the city), chemists and distributors, made-up brands with a real generic and composition, carriers.
 * Small tables, not a dataset: enough variety for a list to look like one, few enough that a screenshot reads well.
 * Every brand and company name is invented.
 */
import type { Faker } from '@faker-js/faker';

export interface Place {
	city: string;
	district: string;
	state: string;
	/** GST state code: the first two characters of a GSTIN registered there. */
	stateCode: string;
	pincode: string;
}

const place = (
	city: string,
	district: string,
	state: string,
	stateCode: string,
	pincode: string
): Place => ({ city, district, state, stateCode, pincode });

export const PLACES: readonly Place[] = [
	place('Indore', 'Indore', 'Madhya Pradesh', '23', '452001'),
	place('Bhopal', 'Bhopal', 'Madhya Pradesh', '23', '462001'),
	place('Pune', 'Pune', 'Maharashtra', '27', '411001'),
	place('Nagpur', 'Nagpur', 'Maharashtra', '27', '440001'),
	place('Kolhapur', 'Kolhapur', 'Maharashtra', '27', '416001'),
	place('Latur', 'Latur', 'Maharashtra', '27', '413512'),
	place('Ahmedabad', 'Ahmedabad', 'Gujarat', '24', '380001'),
	place('Jaipur', 'Jaipur', 'Rajasthan', '08', '302001'),
	place('Lucknow', 'Lucknow', 'Uttar Pradesh', '09', '226001'),
	place('Patna', 'Patna', 'Bihar', '10', '800001'),
	place('Chandigarh', 'Chandigarh', 'Chandigarh', '04', '160017'),
	place('Baddi', 'Solan', 'Himachal Pradesh', '02', '173205'),
	place('Hyderabad', 'Hyderabad', 'Telangana', '36', '500001'),
	place('Kolkata', 'Kolkata', 'West Bengal', '19', '700001'),
	place('Coimbatore', 'Coimbatore', 'Tamil Nadu', '33', '641001'),
	place('Guwahati', 'Kamrup Metropolitan', 'Assam', '18', '781001')
];

const SHOP_NAMES = [
	'Shree Ganesh',
	'Mahalaxmi',
	'Shivam',
	'Sanjivani',
	'Arogya',
	'Navjeevan',
	'Balaji',
	'Sai Krupa',
	'Jai Ambe',
	'Vardhman',
	'Siddhivinayak',
	'Gupta'
];
const SHOP_KINDS = [
	'Medical Stores',
	'Medicals',
	'Chemists',
	'Pharma',
	'Pharma Distributors',
	'Drug House',
	'Medicos'
];
const MAKER_NAMES = ['Medinova', 'Curexa', 'Arovia', 'Zenwell', 'Trivista', 'Healsure', 'Vaidya'];
const MAKER_KINDS = ['Pharmaceuticals', 'Remedies', 'Lifesciences', 'Healthcare', 'Formulations'];

/** A chemist, clinic supplier or distributor: who a PCD company sells to. */
export const shopName = (f: Faker): string =>
	`${f.helpers.arrayElement(SHOP_NAMES)} ${f.helpers.arrayElement(SHOP_KINDS)}`;

/** A pharma company (a PCD franchisor or a contract manufacturer). */
export const makerName = (f: Faker): string =>
	`${f.helpers.arrayElement(MAKER_NAMES)} ${f.helpers.arrayElement(MAKER_KINDS)} Pvt Ltd`;

export interface Product {
	name: string;
	generic: string;
	composition: string;
	form: string;
	pack: string;
	category: string;
}

/** name | generic | composition | dosage form | pack | category */
export const PRODUCTS: readonly Product[] = [
	'Paracip 500|Paracetamol|Paracetamol IP 500 mg|Tablet|10 x 10|Analgesic',
	'Amoxinova 500|Amoxicillin|Amoxicillin IP 500 mg|Capsule|10 x 10|Antibiotic',
	'Azinova 250|Azithromycin|Azithromycin IP 250 mg|Tablet|10 x 6|Antibiotic',
	'Pantonova 40|Pantoprazole|Pantoprazole IP 40 mg|Tablet|10 x 15|Antacid',
	'Cetrinova 10|Cetirizine|Cetirizine IP 10 mg|Tablet|10 x 10|Antihistamine',
	'Coflin DX|Dextromethorphan|Dextromethorphan 10 mg / 5 ml|Syrup|100 ml|Cough and cold',
	'Calnova D3|Calcium + Vitamin D3|Calcium 500 mg + Vitamin D3 250 IU|Tablet|10 x 15|Supplement',
	'Diclonova Gel|Diclofenac|Diclofenac diethylamine 1.16% w/w|Gel|30 g|Analgesic',
	'Ondanova 4|Ondansetron|Ondansetron IP 4 mg|Tablet|10 x 10|Antiemetic',
	'Ceftrinova 1g|Ceftriaxone|Ceftriaxone sodium IP 1 g|Injection|1 vial|Antibiotic'
].map((row) => {
	const [name, generic, composition, form, pack, category] = row.split('|') as [
		string,
		string,
		string,
		string,
		string,
		string
	];
	return { name, generic, composition, form, pack, category };
});

/** HSN codes a medicine is billed under (chapter 30). */
export const HSN_CODES = ['30049099', '30049011', '30042019', '30049039', '30041090', '30039090'];
/** The GST slabs (GST 2.0) medicines are sold at, in basis points: Go takes only 0, 500, 1800 and 4000. */
export const GST_RATES_BPS = [0, 500, 1800];
export const CARRIERS = [
	'DTDC',
	'Blue Dart',
	'Delhivery',
	'Professional Couriers',
	'Gati',
	'Shree Maruti'
];
export const DESIGNATIONS = [
	'Medical Representative',
	'Area Sales Manager',
	'Regional Sales Manager',
	'Dispatch Executive',
	'Accounts Executive',
	'Office Manager'
];
export const DEPARTMENTS = ['Sales', 'Dispatch', 'Accounts', 'Marketing', 'Operations'];
export const ROLE_NAMES = [
	'Medical Representative',
	'Area Manager',
	'Regional Manager',
	'Dispatch',
	'Accounts',
	'Office Admin'
];
export const NOTES = [
	'Asked for the price list on WhatsApp',
	'Call back after 4 pm',
	'Wants the new antibiotic range',
	'Met at the clinic, interested in PCD',
	'Prefers delivery by Saturday',
	'Two strips returned, outer carton damaged'
];

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const B36 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/** A PAN: five letters (the fourth is the holder kind, C company or P person), four digits, a letter. */
export function pan(f: Faker, holder: 'C' | 'P' = 'C'): string {
	const letter = () => f.helpers.arrayElement([...LETTERS]);
	return `${letter()}${letter()}${letter()}${holder}${letter()}${f.string.numeric(4)}${letter()}`;
}

/** A GSTIN with its real check character: state code, the holder's PAN, entity number, `Z`, check. */
export function gstin(stateCode: string, holderPan: string, entity = 1): string {
	const body = `${stateCode}${holderPan}${B36[entity]}Z`;
	let sum = 0;
	for (let i = 0; i < body.length; i++) {
		const product = B36.indexOf(body[i]) * (i % 2 === 0 ? 1 : 2);
		sum += Math.floor(product / 36) + (product % 36);
	}
	return `${body}${B36[(36 - (sum % 36)) % 36]}`;
}

/** An Indian mobile in E.164: +91, a first digit 6 to 9, nine more. */
export const mobile = (f: Faker): string =>
	`+91${f.helpers.arrayElement(['6', '7', '8', '9'])}${f.string.numeric(9)}`;
