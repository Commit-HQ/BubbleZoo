// Interface copy in English. Croatian (hr.ts) has the same shape. Copy that names or counts something is a
// function, so each language builds its own sentence and plural.

import type { SpeciesId } from '#lib/sea/species.ts';

const plural = new Intl.PluralRules('en');

/** "1 sheet", "6 sheets". */
function sheets(count: number) {
	return `${count} ${plural.select(count) === 'one' ? 'sheet' : 'sheets'}`;
}

export const en = {
	languageName: 'English',
	ogLocale: 'en_US',
	title: 'Drawings come to life',
	description:
		'BubbleZoo is a free app for kindergartens. Children colour a sea creature on a printed sheet and show it to the camera, and it swims in a sea on the big screen, where a touch feeds it. No sign-ups, no ads, and it works offline.',
	skip: 'Skip to content',
	home: 'BubbleZoo home',
	language: 'Language',
	nav: {
		open: 'Open the sea'
	},
	footer: {
		tagline: 'Colour it, show it, and it swims.',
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
			'BubbleZoo keeps nothing about you. Children’s drawings swim only on the screen they were shown to.',
		sections: [
			{
				title: 'Drawings',
				copy: 'When a child shows a coloured sheet to the camera, BubbleZoo takes one picture of it and makes it a creature in the sea, with the name written on the sheet shown as a picture: nothing reads it. The creatures live only in the open page. They aren’t saved on the device, and none of them is sent to us or to anyone else. When the page is closed, they all swim away.'
			},
			{
				title: 'The camera',
				copy: 'BubbleZoo uses the camera while the sea is open, once the browser has asked your permission, and looks for a colouring sheet in its picture a few times a second. What the camera sees is looked at on the device and never recorded or sent anywhere.'
			},
			{
				title: 'A photo instead',
				copy: 'A grown-up can also add a sheet from a photo. It’s read on the device in the same way, and isn’t kept or sent anywhere.'
			},
			{
				title: 'No accounts, cookies, or tracking',
				copy: 'There are no accounts, cookies, ads, or analytics. BubbleZoo doesn’t know who uses it. The device remembers only what a grown-up set: whether there are sounds, and which camera to use.'
			},
			{
				title: 'Hosting',
				copy: 'The site is served by Cloudflare. Like any server, it handles the technical details needed to deliver a page to your device, such as its IP address. BubbleZoo itself doesn’t log or analyse visits.'
			},
			{
				title: 'Deleting',
				copy: 'There’s nothing to delete: the sea empties when the page is closed. To remove the settings too, clear the site’s data in your browser’s settings.'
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
		app: 'Back to the sea'
	},
	/** The sea's creatures: each sheet's title. */
	species: {
		fish: 'Fish',
		dolphin: 'Dolphin',
		octopus: 'Octopus',
		jellyfish: 'Jellyfish',
		turtle: 'Turtle',
		seahorse: 'Seahorse'
	} satisfies Record<SpeciesId, string>,
	app: {
		sea: {
			filling: 'Filling the sea…',
			/** What the sea does, for screen readers. */
			label:
				'The sea. Touch the water to feed the creatures, drag a finger to make a current, and touch a creature to play with it.',
			unsupported:
				'This browser can’t draw the sea. Open BubbleZoo in a recent Chrome, Edge, Firefox, or Safari.',
			/** Said to screen readers when a child's drawing joins the sea. */
			arrived: {
				fish: 'A new fish swims in the sea.',
				dolphin: 'A new dolphin swims in the sea.',
				octopus: 'A new octopus swims in the sea.',
				jellyfish: 'A new jellyfish swims in the sea.',
				turtle: 'A new turtle swims in the sea.',
				seahorse: 'A new seahorse swims in the sea.'
			} satisfies Record<SpeciesId, string>,
			settings: 'Settings'
		},
		/** The round camera window, where a child shows a coloured sheet. */
		porthole: {
			label: 'The camera',
			show: 'Show your drawing!',
			hold: 'Hold it still…',
			whole: 'The whole sheet!',
			snap: 'Snap!',
			swims: 'It swims!',
			/** PROTOTYPE: what a land world's porthole and sheets say instead of "It swims!". */
			alive: 'It’s alive!',
			notFound: 'There’s no colouring sheet in that photo.',
			/** PROTOTYPE: a sheet of a creature from another world than the one on the screen. */
			otherWorld: (world: string) => `That sheet’s creature lives in another world: ${world}.`,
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
			question: (a: number, b: number) => `What is ${a} times ${b}?`,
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
			/** PROTOTYPE: choosing the world on the screen. */
			world: {
				title: 'World',
				hint: 'The sea, or another world with creatures of its own. The creatures on the screen swim away when it changes.'
			},
			sounds: {
				title: 'Sounds',
				hint: 'Bubbles where a finger touches, bells for a new creature, and the camera’s click.'
			},
			camera: {
				title: 'Camera',
				hint: 'The one that looks at the children showing their sheets.',
				unnamed: (number: number) => `Camera ${number}`
			},
			fullscreen: {
				title: 'Full screen',
				hint: 'The sea fills the whole board, without the browser’s bars.',
				enter: 'Full screen',
				leave: 'Leave full screen'
			},
			sheets: {
				title: 'Colouring sheets',
				hint: 'Print the sea creatures for children to colour. They open in a new tab, so the sea keeps swimming here.',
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
			show: 'Once coloured, a child holds the sheet up to the camera in the sea’s round window, whole and still, until it snaps.',
			print: (count: number) => `Print ${sheets(count)}`,
			fewer: (species: string) => `${species}: one sheet fewer`,
			more: (species: string) => `${species}: one sheet more`,
			back: 'Back to the sea',
			name: 'Name:',
			steps: ['Colour it.', 'Show it.', 'It swims!'] as [string, string, string]
		}
	}
};

export type Messages = typeof en;
