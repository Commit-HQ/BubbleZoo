// A colouring sheet on A4 paper, landscape: four ArUco markers in the corners, a title, the creature's drawing
// and a line for the name. All sizes are in millimetres of paper. The markers tell both which species is on the
// paper and which corner is which: species s has markers 4s (top left), 4s+1 (top right), 4s+2 (bottom right)
// and 4s+3 (bottom left). Needs no browser, so it also runs in Node.

import type { Figure as Species } from '#lib/worlds/types.ts';
import { artGroup, DRAWING, INK, type Pt } from './art.ts';
import { AR } from './aruco/aruco.js';

export const PAGE = { w: 297, h: 210 };

/** A marker's black square: 8 × 8 cells of 2.5 mm each. */
export const MARKER = 20;

/** The top-left corner of each marker's black square: top left, top right, bottom right, bottom left. */
export const MARKER_AT: Pt[] = [
	[10, 10],
	[PAGE.w - 10 - MARKER, 10],
	[PAGE.w - 10 - MARKER, PAGE.h - 10 - MARKER],
	[10, PAGE.h - 10 - MARKER]
];

/** The drawing area: where it is on the paper, its size in drawing units, and how many millimetres one is. */
export const ART = { x: 18.5, y: 32.4, ...DRAWING, mm: 0.26 };

/** Where the child (or a teacher) writes the name: it's cut out and shown as a picture, never read. */
export const NAME = { x: 100, y: 182, w: 110, h: 17 };

export const DICTIONARY = 'ARUCO_MIP_36h12';

/** The words printed on a sheet, in its language. */
type SheetWords = {
	/** The creature's name, the sheet's title. */
	title: string;
	/** Beside the line where the child's name goes. */
	name: string;
	/** What to do, in three short steps, one under another beside the name, so a longer language still fits. */
	steps: [string, string, string];
	/** Small print at the bottom: the app and where it is. */
	footer: string;
};

/** Text for SVG markup. */
function escape(text: string) {
	return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

let dictionary: { codeList: string[] } | undefined;

export function markerId(speciesIndex: number, corner: number) {
	return speciesIndex * 4 + corner;
}

/** From a marker's ID: which species and which corner. */
export function markerOf(id: number) {
	return { speciesIndex: Math.floor(id / 4), corner: id % 4 };
}

/** The four corners of a marker's black square on the paper (mm), in the detector's order: TL, TR, BR, BL. */
export function markerCorners(corner: number): Pt[] {
	const [x, y] = MARKER_AT[corner];
	return [
		[x, y],
		[x + MARKER, y],
		[x + MARKER, y + MARKER],
		[x, y + MARKER]
	];
}

function markerSvg(id: number, [x, y]: Pt) {
	dictionary ??= new AR.Dictionary(DICTIONARY) as unknown as { codeList: string[] };
	const code = dictionary.codeList[id];
	const cell = MARKER / 8;
	let cells = '';
	for (let row = 0; row < 6; row++) {
		for (let col = 0; col < 6; col++) {
			if (code[row * 6 + col] === '1')
				cells += `M${x + (col + 1) * cell} ${y + (row + 1) * cell}h${cell}v${cell}h${-cell}z`;
		}
	}
	return `<rect x="${x}" y="${y}" width="${MARKER}" height="${MARKER}" fill="${INK}"/><path d="${cells}" fill="#fff"/>`;
}

/**
 * The whole sheet for printing, in millimetres. `fills` and `name` are only for fake photos in tests: the shapes
 * filled with colours and a name written "by hand".
 */
export function pageSvg(
	species: Species,
	words: SheetWords,
	{ fills, name }: { fills?: string[]; name?: string } = {}
) {
	const font = `font-family="'Baloo 2', 'Arial Rounded MT Bold', 'Helvetica Neue', Arial, sans-serif"`;
	const markers = MARKER_AT.map((at, corner) =>
		markerSvg(markerId(species.index, corner), at)
	).join('');
	return (
		`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${PAGE.w} ${PAGE.h}" width="${PAGE.w}mm" height="${PAGE.h}mm">` +
		`<rect width="${PAGE.w}" height="${PAGE.h}" fill="#fff"/>` +
		markers +
		`<text x="${PAGE.w / 2}" y="25" text-anchor="middle" ${font} font-weight="700" font-size="13" fill="${INK}">${escape(words.title)}</text>` +
		`<g transform="translate(${ART.x} ${ART.y}) scale(${ART.mm})">${artGroup(species, fills)}</g>` +
		(name
			? `<text x="${NAME.x + 8}" y="${NAME.y + NAME.h - 3}" font-family="'Bradley Hand', 'Chalkboard SE', 'Comic Sans MS', cursive" font-size="11" fill="#1d3fbf">${escape(name)}</text>`
			: '') +
		`<text x="${NAME.x - 2}" y="${NAME.y + NAME.h - 1.5}" text-anchor="end" ${font} font-weight="600" font-size="6" fill="${INK}">${escape(words.name)}</text>` +
		`<path d="M${NAME.x} ${NAME.y + NAME.h}h${NAME.w}" stroke="${INK}" stroke-width="0.5" stroke-linecap="round"/>` +
		`<text y="${NAME.y + 4.4}" ${font} font-weight="700" font-size="4.6" fill="${INK}">` +
		words.steps
			.map((step, i) => `<tspan x="36" dy="${i ? 5.4 : 0}">${escape(step)}</tspan>`)
			.join('') +
		`</text>` +
		`<text x="${PAGE.w - 36}" y="${NAME.y + NAME.h - 1.5}" text-anchor="end" ${font} font-size="3" fill="#666">${escape(words.footer)}</text>` +
		`</svg>`
	);
}
