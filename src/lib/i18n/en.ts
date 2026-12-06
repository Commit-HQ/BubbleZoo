// Interface copy in English. Croatian (hr.ts) has the same shape. Copy that names or counts something is a
// function, so each language builds its own sentence and plural.

import type { WorldId } from '#lib/worlds/types.ts';

const plural = new Intl.PluralRules('en');

/** What every world says, in every language. */
type World = {
	name: string;
	alive: string;
	filling: string;
	label: string;
	species: Record<string, string>;
	arrived: Record<string, string>;
};

/** "1 sheet", "6 sheets". */
function sheets(count: number) {
	return `${count} ${plural.select(count) === 'one' ? 'sheet' : 'sheets'}`;
}

/**
 * Each world: its name; the word for a creature that has come alive, the last of a sheet's three steps, which
 * the porthole says too; what shows while it opens; what it does, for screen readers; each creature's name,
 * its sheet's title; and what's said to screen readers when a child's drawing of it arrives.
 */
const worlds: Record<WorldId, World> = {
	sea: {
		name: 'The sea',
		alive: 'It swims!',
		filling: 'Filling the sea…',
		label:
			'The sea. Touch the water to feed the creatures, drag a finger to make a current, and touch a creature to play with it.',
		species: {
			fish: 'Fish',
			dolphin: 'Dolphin',
			octopus: 'Octopus',
			jellyfish: 'Jellyfish',
			turtle: 'Turtle',
			seahorse: 'Seahorse'
		},
		arrived: {
			fish: 'A new fish swims in the sea.',
			dolphin: 'A new dolphin swims in the sea.',
			octopus: 'A new octopus swims in the sea.',
			jellyfish: 'A new jellyfish swims in the sea.',
			turtle: 'A new turtle swims in the sea.',
			seahorse: 'A new seahorse swims in the sea.'
		}
	},
	winter: {
		name: 'Winter',
		alive: 'It’s alive!',
		filling: 'Snow is falling…',
		label:
			'Winter. Touch the snow to drop carrots for the creatures, drag a finger to make the wind blow, and touch a creature to play with it.',
		species: {
			penguin: 'Penguin',
			snowman: 'Snowman',
			'polar-bear': 'Polar bear',
			reindeer: 'Reindeer',
			'snowy-owl': 'Snowy owl',
			hare: 'Hare'
		},
		arrived: {
			penguin: 'A new penguin has arrived.',
			snowman: 'A new snowman has arrived.',
			'polar-bear': 'A new polar bear has arrived.',
			reindeer: 'A new reindeer has arrived.',
			'snowy-owl': 'A new snowy owl has arrived.',
			hare: 'A new hare has arrived.'
		}
	},
	wetland: {
		name: 'Kopački rit',
		alive: 'It’s alive!',
		filling: 'The frogs are waking up…',
		label:
			'Kopački rit. Touch the ground or the water to drop crumbs for the creatures, drag a finger to make the wind blow, and touch a creature to play with it.',
		species: {
			frog: 'Frog',
			duck: 'Duck',
			stork: 'Stork',
			dragonfly: 'Dragonfly',
			'pond-turtle': 'Pond turtle',
			mosquito: 'Mosquito'
		},
		arrived: {
			frog: 'A new frog has arrived.',
			duck: 'A new duck has arrived.',
			stork: 'A new stork has arrived.',
			dragonfly: 'A new dragonfly has arrived.',
			'pond-turtle': 'A new pond turtle has arrived.',
			mosquito: 'A new mosquito has arrived.'
		}
	},
	space: {
		name: 'Space',
		alive: 'It flies!',
		filling: 'Lighting the stars…',
		label:
			'Space. Touch anywhere to leave little stars for the creatures, drag a finger to push them along, and touch a creature to play with it.',
		species: {
			rocket: 'Rocket',
			astronaut: 'Astronaut',
			alien: 'Alien',
			ufo: 'UFO',
			'ringed-planet': 'Ringed planet',
			comet: 'Comet'
		},
		arrived: {
			rocket: 'A new rocket has arrived.',
			astronaut: 'A new astronaut has arrived.',
			alien: 'A new alien has arrived.',
			ufo: 'A new UFO has arrived.',
			'ringed-planet': 'A new ringed planet has arrived.',
			comet: 'A new comet has arrived.'
		}
	},
	forest: {
		name: 'The forest',
		alive: 'It’s alive!',
		filling: 'The forest is waking up…',
		label:
			'The forest. Touch the ground to drop acorns and berries for the creatures, drag a finger to make the wind blow, and touch a creature to play with it.',
		species: {
			hedgehog: 'Hedgehog',
			squirrel: 'Squirrel',
			fox: 'Fox',
			'tawny-owl': 'Tawny owl',
			deer: 'Deer',
			'brown-bear': 'Brown bear'
		},
		arrived: {
			hedgehog: 'A new hedgehog has arrived.',
			squirrel: 'A new squirrel has arrived.',
			fox: 'A new fox has arrived.',
			'tawny-owl': 'A new tawny owl has arrived.',
			deer: 'A new deer has arrived.',
			'brown-bear': 'A new brown bear has arrived.'
		}
	},
	dinosaurs: {
		name: 'Dinosaurs',
		alive: 'It’s alive!',
		filling: 'The eggs are hatching…',
		label:
			'Dinosaurs. Touch the ground to drop leaves for the creatures, drag a finger to make the wind blow, and touch a creature to play with it.',
		species: {
			't-rex': 'T-rex',
			triceratops: 'Triceratops',
			brachiosaurus: 'Brachiosaurus',
			stegosaurus: 'Stegosaurus',
			pterodactyl: 'Pterodactyl',
			'dino-egg': 'Baby dinosaur'
		},
		arrived: {
			't-rex': 'A new T-rex has arrived.',
			triceratops: 'A new triceratops has arrived.',
			brachiosaurus: 'A new brachiosaurus has arrived.',
			stegosaurus: 'A new stegosaurus has arrived.',
			pterodactyl: 'A new pterodactyl has arrived.',
			'dino-egg': 'A new baby dinosaur has hatched.'
		}
	}
};

export const en = {
	languageName: 'English',
	ogLocale: 'en_US',
	title: 'Drawings come to life',
	description:
		'BubbleZoo is a free app for kindergartens. Children colour a creature on a printed sheet and show it to the camera, and it comes alive on the big screen: in the sea, in winter, at Kopački rit, in space, in the forest, or among the dinosaurs. A touch feeds it. No sign-ups, no ads, and it works offline.',
	skip: 'Skip to content',
	home: 'BubbleZoo home',
	language: 'Language',
	nav: {
		open: 'Open BubbleZoo'
	},
	footer: {
		tagline: 'Colour it, show it, and it comes alive.',
		project: 'Project',
		github: 'Source code',
		license: 'License',
		credits: 'Credits',
		privacy: 'Privacy',
		madeBy: 'Made with care by'
	},
	build: {
		label: 'Version',
		modified: 'modified'
	},
	// The privacy policy (/privacy). It describes what the code does, so change it with anything that alters that.
	privacyPolicy: {
		title: 'Privacy',
		intro:
			'BubbleZoo keeps nothing about you. Children’s drawings come alive only on the screen they were shown to.',
		sections: [
			{
				title: 'Drawings',
				copy: 'When a child shows a coloured sheet to the camera, BubbleZoo takes one picture of it and makes it a creature on the screen, with the name written on the sheet shown as a picture: nothing reads it. The creatures live only in the open page. They aren’t saved on the device, and none of them is sent to us or to anyone else. When the page is closed, or another world is chosen, they all go.'
			},
			{
				title: 'The camera',
				copy: 'BubbleZoo uses the camera while it’s open, once the browser has asked your permission, and looks for a colouring sheet in its picture a few times a second. What the camera sees is looked at on the device and never recorded or sent anywhere.'
			},
			{
				title: 'A photo instead',
				copy: 'A grown-up can also add a sheet from a photo. It’s read on the device in the same way, and isn’t kept or sent anywhere.'
			},
			{
				title: 'No accounts, cookies, or tracking',
				copy: 'There are no accounts, cookies, ads, or analytics. BubbleZoo doesn’t know who uses it. The device remembers only the settings a grown-up chose, such as the sounds, the camera, and the world on the screen.'
			},
			{
				title: 'Hosting',
				copy: 'The site is served by Cloudflare. Like any server, it handles the technical details needed to deliver a page to your device, such as its IP address. BubbleZoo itself doesn’t log or analyse visits.'
			},
			{
				title: 'Deleting',
				copy: 'There’s nothing to delete: the screen empties when the page is closed. To remove the settings too, clear the site’s data in your browser’s settings.'
			}
		],
		contact: 'Questions? Write to'
	},
	error: {
		title: 'Something went wrong',
		copy: 'Something on this page broke. Going back usually helps.',
		missingTitle: 'This page has popped',
		missingCopy: 'Like a soap bubble. Maybe the address is wrong, or the page has moved.',
		home: 'Back to the start',
		app: 'Back to the creatures'
	},
	worlds,
	app: {
		/** The screen where a world's creatures live. */
		world: {
			unsupported:
				'This browser can’t draw BubbleZoo. Open it in a recent Chrome, Edge, Firefox, or Safari.',
			settings: 'Settings',
			worlds: 'Worlds',
			previous: (world: string) => `Previous world: ${world}`,
			next: (world: string) => `Next world: ${world}`
		},
		/** The round camera window, where a child shows a coloured sheet. */
		porthole: {
			label: 'The camera',
			show: 'Show your drawing!',
			hold: 'Hold it still…',
			whole: 'The whole sheet!',
			snap: 'Snap!',
			notFound: 'There’s no colouring sheet in that photo.',
			/** A sheet of a creature from another world than the one on the screen. */
			otherWorld: (world: string) => `That sheet’s creature lives in another world: ${world}.`,
			goingTo: (world: string) => `Off to its world: ${world}!`,
			start: 'Turn on the camera',
			problems: {
				denied:
					'The browser didn’t allow the camera. Allow it in the site’s settings, then tap the camera.',
				missing: 'This device has no camera, or the one chosen in the settings isn’t connected.',
				busy: 'Another app is using the camera. Close it, then tap the camera.',
				unsupported: 'This browser can’t open the camera. It needs a secure https:// address.'
			}
		},
		/** The sum that keeps the settings for grown-ups. */
		gate: {
			title: 'Grown-ups only',
			question: (a: number, b: number) => `What is ${a} plus ${b}?`,
			wrong: 'Not quite. Here’s another sum.',
			cancel: 'Cancel',
			settings: {
				copy: 'The settings are for parents and teachers. To open them, answer the sum.',
				open: 'Open settings'
			}
		},
		settings: {
			title: 'Settings',
			language: 'Language',
			world: {
				title: 'World',
				hint: 'Each has creatures of its own, with sheets of their own. Each world’s creatures wait while another is on the screen, as long as BubbleZoo stays open.'
			},
			follow: {
				title: 'A sheet opens its world',
				hint: 'When a child shows a sheet from another world, the screen goes to that world, and its creature arrives there. Turned off, the window says where the creature lives.'
			},
			arrows: {
				title: 'Arrows to change worlds',
				hint: 'Arrows high in the corner of the screen change the world with a touch, so a child can flip through the worlds too. Each world’s creatures wait until it’s back.'
			},
			room: {
				title: 'How many creatures at once',
				hint: 'When one more comes, the one that has been on the screen longest says goodbye and goes home. A big board has room for more.'
			},
			size: {
				title: 'Creature size',
				small: 'Small',
				medium: 'Medium',
				large: 'Large',
				hint: 'Smaller creatures leave room for more on a big board; bigger ones are easier to see on a small screen.'
			},
			together: {
				title: 'All together',
				off: 'Off',
				easy: 'Easy',
				medium: 'Medium',
				hard: 'Hard',
				hint: 'When the children all drag across the board, a storm comes; when they all tap, something wonderful happens in the world. Easy takes two children, hard takes more, spread along the board. Off keeps the world calm.'
			},
			sounds: {
				title: 'Sounds',
				hint: 'A pop where a finger touches, bells for a new creature, and the camera’s click.'
			},
			camera: {
				title: 'Camera',
				hint: 'The one that looks at the children showing their sheets.',
				unnamed: (number: number) => `Camera ${number}`
			},
			fullscreen: {
				title: 'Full screen',
				hint: 'BubbleZoo fills the whole board, without the browser’s bars.',
				enter: 'Full screen',
				leave: 'Leave full screen'
			},
			sheets: {
				title: 'Colouring sheets',
				hint: 'Print the creatures for children to colour. They open in a new tab, so the creatures stay here.',
				open: 'Print sheets'
			},
			photo: {
				title: 'From a photo',
				hint: 'Add a coloured sheet from a photo, when the camera can’t see it well.',
				open: 'Choose a photo'
			},
			done: 'Done'
		},
		/** The colouring sheets, for a grown-up to print (/sheets), and the words printed on them. */
		sheets: {
			title: 'Colouring sheets',
			eyebrow: 'For grown-ups',
			intro:
				'Print on A4 paper, landscape. The black squares in the corners are for the camera, so keep them clean and in view. Children colour inside the lines, and a grown-up can write the name.',
			show: 'Once coloured, a child holds the sheet up to the camera in the round window on the screen, whole and still, until it snaps.',
			/** The row of worlds, for screen readers. */
			worlds: 'Worlds',
			/** Chooses every world at once, or none when they all are. */
			all: 'All worlds',
			choose: 'Choose one world or more. The sheets of every chosen world print together.',
			none: 'Choose at least one world.',
			print: (count: number) => `Print ${sheets(count)}`,
			fewer: (species: string) => `${species}: one sheet fewer`,
			more: (species: string) => `${species}: one sheet more`,
			name: 'Name:',
			/** The first two of a sheet's three steps; the third is its world's `alive`. */
			steps: ['Colour it.', 'Show it.'] as [string, string]
		}
	}
};

export type Messages = typeof en;
