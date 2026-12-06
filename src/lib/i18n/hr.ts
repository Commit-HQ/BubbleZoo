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
		'BubbleZoo je besplatna aplikacija za vrtiće. Djeca oboje stvorenje na ispisanoj bojanci i pokažu ga kameri, a ono oživi na velikom ekranu: u moru, u zimi, u Kopačkom ritu, u svemiru, u šumi ili među dinosaurima. Dodirom ga hrane. Bez prijave i oglasa, a radi i bez interneta.',
	skip: 'Preskoči na sadržaj',
	home: 'BubbleZoo početna',
	language: 'Jezik',
	nav: {
		open: 'Otvori BubbleZoo'
	},
	footer: {
		tagline: 'Oboji, pokaži i oživi.',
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
			'BubbleZoo o vama ne sprema ništa. Dječji crteži oživljavaju samo na ekranu kojem su ih djeca pokazala.',
		sections: [
			{
				title: 'Crteži',
				copy: 'Kad dijete pokaže obojanu bojanku kameri, BubbleZoo je jednom uslika i od nje napravi stvorenje na ekranu, a ime napisano na bojanci pokaže kao sliku: ništa ga ne čita. Stvorenja žive samo u otvorenoj stranici. Ne spremaju se na uređaj i nijedno se ne šalje nama ni bilo kome drugome. Kad se stranica zatvori ili odabere drugi svijet, sva odu.'
			},
			{
				title: 'Kamera',
				copy: 'BubbleZoo koristi kameru dok je otvoren, i to nakon što preglednik zatraži vaše dopuštenje, a u njezinoj slici nekoliko puta u sekundi traži bojanku. Ono što kamera vidi pregledava se na uređaju i nigdje se ne snima niti šalje.'
			},
			{
				title: 'Fotografija umjesto kamere',
				copy: 'Odrasla osoba bojanku može dodati i s fotografije. Ona se pregleda na uređaju na isti način, a ne čuva se niti šalje.'
			},
			{
				title: 'Bez računa, kolačića i praćenja',
				copy: 'Nema računa, kolačića, oglasa ni analitike. BubbleZoo ne zna tko ga koristi. Uređaj pamti samo postavke koje je odabrala odrasla osoba, poput zvukova, kamere i svijeta na ekranu.'
			},
			{
				title: 'Posluživanje',
				copy: 'Stranicu poslužuje Cloudflare. Kao i svaki poslužitelj, obrađuje tehničke podatke potrebne da stranica stigne do vašeg uređaja, poput IP adrese. BubbleZoo sam ne zapisuje i ne analizira posjete.'
			},
			{
				title: 'Brisanje',
				copy: 'Nema se što brisati: ekran se isprazni kad se stranica zatvori. Postavke obrišete brisanjem podataka stranice u postavkama preglednika.'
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
		app: 'Natrag stvorenjima'
	},
	worlds: {
		sea: {
			name: 'More',
			alive: 'Pliva!',
			filling: 'Punim more…',
			label:
				'More. Dodirni vodu i nahrani stvorenja, povuci prstom i napravi struju, a dodirni stvorenje i poigraj se s njim.',
			species: {
				fish: 'Ribica',
				dolphin: 'Dupin',
				octopus: 'Hobotnica',
				jellyfish: 'Meduza',
				turtle: 'Kornjača',
				seahorse: 'Morski konjić'
			},
			arrived: {
				fish: 'U moru pliva nova ribica.',
				dolphin: 'U moru pliva novi dupin.',
				octopus: 'U moru pliva nova hobotnica.',
				jellyfish: 'U moru pliva nova meduza.',
				turtle: 'U moru pliva nova kornjača.',
				seahorse: 'U moru pliva novi morski konjić.'
			}
		},
		winter: {
			name: 'Zima',
			alive: 'Oživi!',
			filling: 'Pada snijeg…',
			label:
				'Zima. Dodirni snijeg i baci stvorenjima mrkve, povuci prstom i napravi vjetar, a dodirni stvorenje i poigraj se s njim.',
			species: {
				penguin: 'Pingvin',
				snowman: 'Snjegović',
				'polar-bear': 'Polarni medvjed',
				reindeer: 'Sob',
				'snowy-owl': 'Snježna sova',
				hare: 'Zec'
			},
			arrived: {
				penguin: 'Stigao je novi pingvin.',
				snowman: 'Stigao je novi snjegović.',
				'polar-bear': 'Stigao je novi polarni medvjed.',
				reindeer: 'Stigao je novi sob.',
				'snowy-owl': 'Stigla je nova snježna sova.',
				hare: 'Stigao je novi zec.'
			}
		},
		wetland: {
			name: 'Kopački rit',
			alive: 'Oživi!',
			filling: 'Bude se žabe…',
			label:
				'Kopački rit. Dodirni tlo ili vodu i baci stvorenjima mrvice, povuci prstom i napravi vjetar, a dodirni stvorenje i poigraj se s njim.',
			species: {
				frog: 'Žaba',
				duck: 'Patka',
				stork: 'Roda',
				dragonfly: 'Vretenac',
				'pond-turtle': 'Barska kornjača',
				mosquito: 'Komarac'
			},
			arrived: {
				frog: 'Stigla je nova žaba.',
				duck: 'Stigla je nova patka.',
				stork: 'Stigla je nova roda.',
				dragonfly: 'Stigao je novi vretenac.',
				'pond-turtle': 'Stigla je nova barska kornjača.',
				mosquito: 'Stigao je novi komarac.'
			}
		},
		space: {
			name: 'Svemir',
			alive: 'Leti!',
			filling: 'Palimo zvijezde…',
			label:
				'Svemir. Dodirni bilo gdje i ostavi stvorenjima zvjezdice, povuci prstom i pogurni ih, a dodirni stvorenje i poigraj se s njim.',
			species: {
				rocket: 'Raketa',
				astronaut: 'Astronaut',
				alien: 'Svemirac',
				ufo: 'NLO',
				'ringed-planet': 'Planet s prstenom',
				comet: 'Komet'
			},
			arrived: {
				rocket: 'Stigla je nova raketa.',
				astronaut: 'Stigao je novi astronaut.',
				alien: 'Stigao je novi svemirac.',
				ufo: 'Stigao je novi NLO.',
				'ringed-planet': 'Stigao je novi planet s prstenom.',
				comet: 'Stigao je novi komet.'
			}
		},
		forest: {
			name: 'Šuma',
			alive: 'Oživi!',
			filling: 'Budi se šuma…',
			label:
				'Šuma. Dodirni tlo i baci stvorenjima žireve i bobice, povuci prstom i napravi vjetar, a dodirni stvorenje i poigraj se s njim.',
			species: {
				hedgehog: 'Jež',
				squirrel: 'Vjeverica',
				fox: 'Lisica',
				'tawny-owl': 'Sova',
				deer: 'Srna',
				'brown-bear': 'Smeđi medvjed'
			},
			arrived: {
				hedgehog: 'Stigao je novi jež.',
				squirrel: 'Stigla je nova vjeverica.',
				fox: 'Stigla je nova lisica.',
				'tawny-owl': 'Stigla je nova sova.',
				deer: 'Stigla je nova srna.',
				'brown-bear': 'Stigao je novi smeđi medvjed.'
			}
		},
		dinosaurs: {
			name: 'Dinosauri',
			alive: 'Oživi!',
			filling: 'Legu se jaja…',
			label:
				'Dinosauri. Dodirni tlo i baci stvorenjima lišće, povuci prstom i napravi vjetar, a dodirni stvorenje i poigraj se s njim.',
			species: {
				't-rex': 'T-rex',
				triceratops: 'Triceratops',
				brachiosaurus: 'Brahiosaurus',
				stegosaurus: 'Stegosaurus',
				pterodactyl: 'Pterodaktil',
				'dino-egg': 'Dinosaurić u jajetu'
			},
			arrived: {
				't-rex': 'Stigao je novi T-rex.',
				triceratops: 'Stigao je novi triceratops.',
				brachiosaurus: 'Stigao je novi brahiosaurus.',
				stegosaurus: 'Stigao je novi stegosaurus.',
				pterodactyl: 'Stigao je novi pterodaktil.',
				'dino-egg': 'Izlegao se novi dinosaurić.'
			}
		}
	},
	app: {
		world: {
			unsupported:
				'Ovaj preglednik ne može nacrtati BubbleZoo. Otvorite ga u novijem Chromeu, Edgeu, Firefoxu ili Safariju.',
			settings: 'Postavke',
			worlds: 'Svjetovi',
			previous: (world: string) => `Prethodni svijet: ${world}`,
			next: (world: string) => `Sljedeći svijet: ${world}`
		},
		porthole: {
			label: 'Kamera',
			show: 'Pokaži crtež!',
			hold: 'Drži mirno…',
			whole: 'Cijeli papir!',
			snap: 'Škljoc!',
			notFound: 'Na toj fotografiji nema bojanke.',
			otherWorld: (world: string) => `Stvorenje s te bojanke živi u drugom svijetu: ${world}.`,
			goingTo: (world: string) => `Idemo u njegov svijet: ${world}!`,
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
			question: (a: number, b: number) => `Koliko je ${a} plus ${b}?`,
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
				hint: 'Svaki ima svoja stvorenja i svoje bojanke. Stvorenja svakog svijeta čekaju dok je na ekranu drugi, sve dok je BubbleZoo otvoren.'
			},
			follow: {
				title: 'Bojanka vodi u svoj svijet',
				hint: 'Kad dijete pokaže bojanku iz drugog svijeta, ekran prijeđe u taj svijet i stvorenje stigne tamo. Kad je isključeno, prozorčić kaže gdje stvorenje živi.'
			},
			arrows: {
				title: 'Strelice za svjetove',
				hint: 'Strelice u gornjem kutu ekrana jednim dodirom mijenjaju svijet, pa svjetove može listati i dijete. Stvorenja svakog svijeta čekaju dok se ne vrati.'
			},
			room: {
				title: 'Koliko stvorenja odjednom',
				hint: 'Kad dođe još jedno, ono koje je najduže na ekranu pozdravi se i ode kući. Na veliku ploču stane ih više.'
			},
			size: {
				title: 'Veličina stvorenja',
				small: 'Mala',
				medium: 'Srednja',
				large: 'Velika',
				hint: 'Manja stvorenja ostave više mjesta na velikoj ploči, a veća se bolje vide na malom ekranu.'
			},
			together: {
				title: 'Svi zajedno',
				off: 'Isključeno',
				easy: 'Lako',
				medium: 'Srednje',
				hard: 'Teško',
				hint: 'Kad djeca zajedno povlače prstima po ploči, dođe nevrijeme, a kad zajedno tapkaju, u svijetu se dogodi čudo. Za lako je dovoljno dvoje djece, a za teško ih treba više, raširenih uz ploču. Isključeno ostavlja svijet mirnim.'
			},
			sounds: {
				title: 'Zvukovi',
				hint: 'Pucketanje gdje prst dotakne, zvončići za novo stvorenje i škljocaj kamere.'
			},
			camera: {
				title: 'Kamera',
				hint: 'Ona koja gleda djecu dok pokazuju bojanke.',
				unnamed: (number: number) => `Kamera ${number}`
			},
			fullscreen: {
				title: 'Cijeli zaslon',
				hint: 'BubbleZoo ispuni cijelu ploču, bez traka preglednika.',
				enter: 'Cijeli zaslon',
				leave: 'Izađi iz cijelog zaslona'
			},
			sheets: {
				title: 'Bojanke',
				hint: 'Ispišite stvorenja koja će djeca bojati. Otvaraju se u novoj kartici, pa stvorenja ostaju ovdje.',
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
			show: 'Kad oboji, dijete pokaže bojanku kameri u okruglom prozorčiću na ekranu, cijelu i mirno, dok ne škljocne.',
			worlds: 'Svjetovi',
			all: 'Svi svjetovi',
			choose:
				'Odaberite jedan svijet ili više njih. Bojanke svih odabranih svjetova ispisuju se zajedno.',
			none: 'Odaberite barem jedan svijet.',
			print: (count: number) => `Ispiši ${sheets(count)}`,
			fewer: (species: string) => `${species}: jedna bojanka manje`,
			more: (species: string) => `${species}: jedna bojanka više`,
			name: 'Ime:',
			steps: ['Oboji.', 'Pokaži.']
		}
	}
};
