import type { Messages } from './en.ts';

// Tekst sučelja na hrvatskom, istog oblika kao en.ts. Stranice i postavke obraćaju se roditeljima i
// odgojiteljicama s „vi”, a more djeci s „ti”.

const plural = new Intl.PluralRules('hr');

/** „1 bojanku”, „3 bojanke”, „5 bojanki”, kako stoji iza „Ispiši”. */
function sheets(count: number) {
	const form = plural.select(count);
	return `${count} ${form === 'one' ? 'bojanku' : form === 'few' ? 'bojanke' : 'bojanki'}`;
}

export const hr: Messages = {
	languageName: 'Hrvatski',
	ogLocale: 'hr_HR',
	title: 'Crteži oživljavaju',
	description:
		'BubbleZoo je besplatna aplikacija za vrtiće. Djeca oboje morsko stvorenje na ispisanoj bojanci i pokažu ga kameri, a ono zapliva u moru na velikom ekranu, gdje ga dodirom hrane. Bez prijave i oglasa, a radi i bez interneta.',
	skip: 'Preskoči na sadržaj',
	home: 'BubbleZoo početna',
	language: 'Jezik',
	nav: {
		open: 'Otvori more'
	},
	footer: {
		tagline: 'Oboji, pokaži i zapliva.',
		project: 'Projekt',
		github: 'Izvorni kod',
		license: 'Licenca',
		credits: 'Zasluge',
		privacy: 'Privatnost',
		madeBy: 'S ljubavlju napravio'
	},
	build: {
		label: 'Verzija',
		modified: 'izmijenjena'
	},
	privacyPolicy: {
		title: 'Privatnost',
		intro:
			'BubbleZoo o vama ne sprema ništa. Dječji crteži plivaju samo na ekranu kojem su ih djeca pokazala.',
		sections: [
			{
				title: 'Crteži',
				copy: 'Kad dijete pokaže obojanu bojanku kameri, BubbleZoo je jednom uslika i od nje napravi stvorenje u moru, a ime napisano na bojanci pokaže kao sliku: ništa ga ne čita. Stvorenja žive samo u otvorenoj stranici. Ne spremaju se na uređaj i nijedno se ne šalje nama ni bilo kome drugome. Kad se stranica zatvori, sva otplivaju.'
			},
			{
				title: 'Kamera',
				copy: 'BubbleZoo koristi kameru dok je more otvoreno, i to nakon što preglednik zatraži vaše dopuštenje, a u njezinoj slici nekoliko puta u sekundi traži bojanku. Ono što kamera vidi pregledava se na uređaju i nigdje se ne snima niti šalje.'
			},
			{
				title: 'Fotografija umjesto kamere',
				copy: 'Odrasla osoba bojanku može dodati i s fotografije. Ona se pregleda na uređaju na isti način, a ne čuva se niti šalje.'
			},
			{
				title: 'Bez računa, kolačića i praćenja',
				copy: 'Nema računa, kolačića, oglasa ni analitike. BubbleZoo ne zna tko ga koristi. Uređaj pamti samo ono što je postavila odrasla osoba: ima li zvukova i koju kameru koristiti.'
			},
			{
				title: 'Posluživanje',
				copy: 'Stranicu poslužuje Cloudflare. Kao i svaki poslužitelj, obrađuje tehničke podatke potrebne da stranica stigne do vašeg uređaja, poput IP adrese. BubbleZoo sam ne zapisuje i ne analizira posjete.'
			},
			{
				title: 'Brisanje',
				copy: 'Nema se što brisati: more se isprazni kad se stranica zatvori. Postavke obrišete brisanjem podataka stranice u postavkama preglednika.'
			}
		],
		contact: 'Imate pitanje? Pišite na'
	},
	error: {
		title: 'Nešto je pošlo krivo',
		copy: 'Nešto se na ovoj stranici pokvarilo. Obično pomogne vratiti se natrag.',
		missingTitle: 'Ova je stranica pukla',
		missingCopy: 'Kao balon od sapunice. Možda je adresa pogrešna ili je stranica premještena.',
		home: 'Na početnu',
		app: 'Natrag u more'
	},
	species: {
		fish: 'Ribica',
		dolphin: 'Dupin',
		octopus: 'Hobotnica',
		jellyfish: 'Meduza',
		turtle: 'Kornjača',
		seahorse: 'Morski konjić'
	},
	app: {
		sea: {
			filling: 'Punim more…',
			label:
				'More. Dodirni vodu i nahrani stvorenja, povuci prstom i napravi struju, a dodirni stvorenje i poigraj se s njim.',
			unsupported:
				'Ovaj preglednik ne može nacrtati more. Otvorite BubbleZoo u novijem Chromeu, Edgeu, Firefoxu ili Safariju.',
			arrived: {
				fish: 'U moru pliva nova ribica.',
				dolphin: 'U moru pliva novi dupin.',
				octopus: 'U moru pliva nova hobotnica.',
				jellyfish: 'U moru pliva nova meduza.',
				turtle: 'U moru pliva nova kornjača.',
				seahorse: 'U moru pliva novi morski konjić.'
			},
			settings: 'Postavke'
		},
		porthole: {
			label: 'Kamera',
			show: 'Pokaži crtež!',
			hold: 'Drži mirno…',
			whole: 'Cijeli papir!',
			snap: 'Škljoc!',
			swims: 'Pliva!',
			alive: 'Oživi!',
			notFound: 'Na toj fotografiji nema bojanke.',
			otherWorld: (world: string) => `Stvorenje s te bojanke živi u drugom svijetu: ${world}.`,
			start: 'Upali kameru',
			problems: {
				denied:
					'Preglednik nije dopustio kameru. Dopustite je u postavkama stranice pa dodirnite kameru.',
				missing: 'Ovaj uređaj nema kameru ili kamera odabrana u postavkama nije spojena.',
				busy: 'Kameru koristi druga aplikacija. Zatvorite je pa dodirnite kameru.',
				unsupported: 'Ovaj preglednik ne može otvoriti kameru. Treba mu sigurna adresa s https://.'
			}
		},
		gate: {
			title: 'Samo za odrasle',
			question: (a: number, b: number) => `Koliko je ${a} puta ${b}?`,
			wrong: 'Nije točno. Evo novog zadatka.',
			cancel: 'Odustani',
			settings: {
				copy: 'Postavke su za roditelje i odgojitelje. Da ih otvorite, riješite zadatak.',
				open: 'Otvori postavke'
			}
		},
		settings: {
			title: 'Postavke',
			language: 'Jezik',
			world: {
				title: 'Svijet',
				hint: 'More ili neki drugi svijet sa svojim stvorenjima. Kad se svijet promijeni, stvorenja s ekrana odu.'
			},
			sounds: {
				title: 'Zvukovi',
				hint: 'Mjehurići gdje prst dotakne vodu, zvončići za novo stvorenje i škljocaj kamere.'
			},
			camera: {
				title: 'Kamera',
				hint: 'Ona koja gleda djecu dok pokazuju bojanke.',
				unnamed: (number: number) => `Kamera ${number}`
			},
			fullscreen: {
				title: 'Cijeli zaslon',
				hint: 'More ispuni cijelu ploču, bez traka preglednika.',
				enter: 'Cijeli zaslon',
				leave: 'Izađi iz cijelog zaslona'
			},
			sheets: {
				title: 'Bojanke',
				hint: 'Ispišite morska stvorenja koja će djeca bojati. Otvaraju se u novoj kartici, pa more ovdje i dalje pliva.',
				open: 'Ispiši bojanke'
			},
			photo: {
				title: 'S fotografije',
				hint: 'Dodajte obojanu bojanku s fotografije, kad je kamera ne vidi dobro.',
				open: 'Odaberi fotografiju'
			},
			done: 'Gotovo'
		},
		sheets: {
			title: 'Bojanke',
			eyebrow: 'Za odrasle',
			intro:
				'Ispišite na papir A4, položeno. Crni kvadratići u kutovima su za kameru, pa neka ostanu čisti i vidljivi. Djeca boje unutar obrisa, a ime može napisati i odrasla osoba.',
			show: 'Kad oboji, dijete pokaže bojanku kameri u okruglom prozorčiću mora, cijelu i mirno, dok ne škljocne.',
			print: (count: number) => `Ispiši ${sheets(count)}`,
			fewer: (species: string) => `${species}: jedna bojanka manje`,
			more: (species: string) => `${species}: jedna bojanka više`,
			back: 'Natrag u more',
			name: 'Ime:',
			steps: ['Oboji.', 'Pokaži.', 'Pliva!']
		}
	}
};
