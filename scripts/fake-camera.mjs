// A camera to try the porthole with, on a computer: a video of a coloured sheet that a "child" holds up at an
// angle under a warm lamp, after a second and a half of an empty table, for Chrome's fake camera
// (docs/development.md#a-camera-without-a-child). It needs rsvg-convert, ImageMagick (magick), and ffmpeg.
//
//   node scripts/fake-camera.mjs [species …] [--lang en]    (default: fish octopus, in Croatian)
//
// It writes <species>.y4m and the picture it's made from into fake-camera/, which Git ignores.

import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { messages } from '../src/lib/i18n/index.ts';
import { pageSvg } from '../src/lib/paper/sheet.ts';
import { speciesById, worldOf } from '../src/lib/worlds/index.ts';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const out = join(root, 'fake-camera');
mkdirSync(out, { recursive: true });

const args = process.argv.slice(2);
const language = args.includes('--lang') ? args[args.indexOf('--lang') + 1] : 'hr';
const t = messages[language] ?? messages.hr;
const chosen = args.filter((arg, i) => !arg.startsWith('--') && args[i - 1] !== '--lang');

// How each species is coloured, part by part, and the name written on the line.
const colourings = {
	fish: { fills: ['#ff8a3d', '#2f7de1', '#ffd84a', '#e83a8a'], name: 'Ana' },
	dolphin: { fills: ['#4f9dff', '#2b4fd6', '#7cc6ff', '#2b4fd6'], name: 'Luka' },
	octopus: {
		fills: ['#c86bfa', '#ff6fb1', '#ff6fb1', '#c86bfa', '#ff6fb1', '#c86bfa', '#ff6fb1'],
		name: 'Mia'
	},
	jellyfish: {
		fills: ['#ff6fb1', '#ffd166', '#ffd166', '#ffd166', '#ffd166', '#c86bfa', '#c86bfa'],
		name: 'Ivo'
	},
	turtle: { fills: ['#2bb34a', '#9be15d', '#9be15d', '#9be15d', '#2bb34a'], name: 'Sara' },
	seahorse: {
		fills: ['#ffb300', '#ff8f00', '#ff7043', '#ff7043', '#ff7043', '#ffb300', '#ff5a5f', '#ffb300'],
		name: 'Tin'
	}
};

// Any other species gets crayons from a box, part by part, and a name from a list, by its number.
const crayons = [
	'#ff8a3d',
	'#2f7de1',
	'#ffd84a',
	'#e83a8a',
	'#5fd8b0',
	'#a05cff',
	'#ff5a5f',
	'#6fd36f'
];
const names = ['Ema', 'Jan', 'Lea', 'Noa', 'Ivan', 'Lana', 'Marko', 'Nika'];
function colouringOf(species) {
	const fills = species.shapes.map((_, i) => crayons[(species.index * 3 + i) % crayons.length]);
	return { fills, name: names[species.index % names.length] };
}

const run = (command, args) =>
	execFileSync(command, args, { stdio: ['ignore', 'ignore', 'inherit'] });
const size = ['-size', '1280x720'];
const table = ['gradient:#8a6a4a-#5a4030'];
const lamp = [
	'(',
	...size,
	'radial-gradient:#fff8e8-#7a7060',
	')',
	'-compose',
	'multiply',
	'-composite'
];

const empty = join(out, 'table.png');
run('magick', [...size, ...table, ...lamp, empty]);

for (const id of chosen.length ? chosen : ['fish', 'octopus']) {
	const species = speciesById.get(id);
	if (!species)
		throw new Error(`No species "${id}". There are: ${[...speciesById.keys()].join(', ')}.`);
	const words = {
		title: t.worlds[worldOf(id).id].species[id],
		name: t.app.sheets.name,
		steps: [...t.app.sheets.steps, t.worlds[worldOf(id).id].alive],
		footer: 'BubbleZoo'
	};
	const svg = join(out, `${id}.svg`);
	const paper = join(out, `${id}-paper.png`);
	const photo = join(out, `${id}.png`);
	writeFileSync(svg, pageSvg(species, words, colourings[id] ?? colouringOf(species)));
	run('rsvg-convert', ['-w', '1600', svg, '-o', paper]);
	// The sheet at an angle on the table, warm light from one side and darker corners, a little soft, as from a
	// webcam.
	run('magick', [
		...size,
		...table,
		'(',
		paper,
		'-alpha',
		'set',
		'-virtual-pixel',
		'transparent',
		'-distort',
		'Perspective',
		'0,0 210,90  1600,0 1080,60  1600,1131 1150,640  0,1131 150,600',
		')',
		'-flatten',
		'-crop',
		'1280x720+0+0',
		'+repage',
		...lamp,
		'-blur',
		'0x0.8',
		photo
	]);
	run('ffmpeg', [
		'-y',
		'-loglevel',
		'error',
		'-loop',
		'1',
		'-t',
		'1.5',
		'-i',
		empty,
		'-loop',
		'1',
		'-t',
		'5',
		'-i',
		photo,
		'-filter_complex',
		'[0:v][1:v]concat=n=2:v=1[v]',
		'-map',
		'[v]',
		'-r',
		'15',
		'-pix_fmt',
		'yuv420p',
		join(out, `${id}.y4m`)
	]);
	console.log(join('fake-camera', `${id}.y4m`));
}
