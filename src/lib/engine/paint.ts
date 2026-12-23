// The creatures' textures: a fake "child's" colouring for the sample creatures (the parts of the drawing
// filled in with crayons), and the finish every texture gets, scanned ones too: everything outside the
// outline turns as dark as the outline, so the body's edge stays clean. The sample creatures are only there
// so a world isn't empty; real children colour on paper.

import * as THREE from 'three';
import { mulberry, pick } from '#lib/maths.ts';
import { artSvg, DRAWING } from '#lib/paper/art.ts';
import type { Figure as Species } from '#lib/worlds/types.ts';
import { rasterize, type Shape } from './mesh.ts';

const palettes = [
	['#ff5a5f', '#ffc54d', '#3fb8ff', '#6fd36f', '#ff6fb1'],
	['#ff8a3d', '#ffd84a', '#2f7de1', '#a05cff', '#5fd8b0'],
	['#e83a8a', '#7cc6ff', '#ffe066', '#8ed16f', '#ff9f43'],
	['#4f7cff', '#ff6b6b', '#ffd166', '#06d6a0', '#c86bfa'],
	['#2bb3a3', '#ff7f50', '#f9c74f', '#577590', '#f94144']
];

const hash = (x: number, y: number) => {
	const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
	return h - Math.floor(h);
};

/**
 * Fake colouring: each part of the drawing gets a crayon's colour, with strokes and white specks where the
 * paper shows through. The eyes stay white.
 */
export async function fakeColouring(
	species: Species,
	shape: Shape,
	seed: number
): Promise<HTMLCanvasElement> {
	// The sheet's drawing on white, as if just printed.
	const art = await rasterize(artSvg(species));
	const { width, height, data } = art;
	const random = mulberry(seed);
	const palette = pick(palettes, random);
	const line = new Uint8Array(width * height);
	for (let i = 0; i < line.length; i++) line[i] = data[i * 4] < 150 ? 1 : 0;
	const seen = new Uint8Array(width * height);
	const stack: number[] = [];
	let colourIndex = Math.floor(random() * palette.length);
	let coloured = 0;
	const bands = Array.from({ length: 64 }, () => random() * 6);

	const visit = (j: number) => {
		if (!seen[j] && !line[j]) {
			seen[j] = 1;
			stack.push(j);
		}
	};
	for (let start = 0; start < line.length; start++) {
		if (line[start] || seen[start]) continue;
		const pixels: number[] = [];
		stack.push(start);
		seen[start] = 1;
		while (stack.length) {
			const i = stack.pop()!;
			pixels.push(i);
			const x = i % width;
			const y = (i - x) / width;
			if (x > 0) visit(i - 1);
			if (x < width - 1) visit(i + 1);
			if (y > 0) visit(i - width);
			if (y < height - 1) visit(i + width);
		}
		if (!shape.mask[start]) continue;
		const inEye = species.eyes.some(({ x, y, r }) => {
			const p = pixels[0];
			const px = p % width;
			const py = (p - px) / width;
			return Math.hypot(px - x, py - y) < r * 1.05;
		});
		if (inEye) continue;
		let colour: string;
		if (pixels.length < 900) {
			if (random() < 0.35) continue;
			colour = pick(palette, random);
		} else {
			// A child sometimes leaves a big part white, but never the first one, so no sample is all paper.
			if (coloured > 0 && random() < 0.08) continue;
			coloured++;
			colourIndex = (colourIndex + 1 + Math.floor(random() * 2)) % palette.length;
			colour = palette[colourIndex];
		}
		const c = new THREE.Color(colour);
		const tilt = 0.5 + random() * 0.8;
		for (const i of pixels) {
			const x = i % width;
			const y = (i - x) / width;
			const stroke = 0.5 + 0.5 * Math.sin(x * 0.9 + y * tilt + bands[(y >> 3) & 63]);
			let shade = 0.84 + 0.16 * stroke;
			let paper = 0;
			if (hash(x, y) > 0.93) paper = 0.45;
			shade *= 0.96 + 0.08 * hash(x >> 2, y >> 2);
			data[i * 4] = c.r * 255 * shade * (1 - paper) + 250 * paper;
			data[i * 4 + 1] = c.g * 255 * shade * (1 - paper) + 248 * paper;
			data[i * 4 + 2] = c.b * 255 * shade * (1 - paper) + 240 * paper;
		}
	}
	const canvas = document.createElement('canvas');
	canvas.width = width;
	canvas.height = height;
	canvas.getContext('2d')!.putImageData(art, 0, 0);
	return canvas;
}

/**
 * Paints everything outside the body's outline as dark as the outline, so the edge doesn't bleed into the
 * paper when the texture is scaled down.
 */
export function finish(canvas: HTMLCanvasElement, shape: Shape) {
	const context = canvas.getContext('2d', { willReadFrequently: true })!;
	const image = context.getImageData(0, 0, DRAWING.w, DRAWING.h);
	for (let i = 0; i < shape.mask.length; i++) {
		if (shape.mask[i]) continue;
		image.data[i * 4] = 22;
		image.data[i * 4 + 1] = 20;
		image.data[i * 4 + 2] = 32;
		image.data[i * 4 + 3] = 255;
	}
	context.putImageData(image, 0, 0);
	return canvas;
}

/** A picture for a paint from a canvas; more `anisotropy` keeps it sharp where it's seen aslant. */
export function toTexture(canvas: HTMLCanvasElement, anisotropy = 1) {
	const texture = new THREE.CanvasTexture(canvas);
	texture.colorSpace = THREE.SRGBColorSpace;
	texture.anisotropy = anisotropy;
	return texture;
}

/** A bubble above the creature with its name as the child wrote it (a picture: nothing reads the writing). */
export function nameSprite(name: HTMLCanvasElement) {
	const padding = 28;
	const canvas = document.createElement('canvas');
	const scale = Math.min(1, 300 / name.width, 110 / name.height);
	const w = Math.round(name.width * scale);
	const h = Math.round(name.height * scale);
	canvas.width = w + padding * 2;
	canvas.height = h + padding * 2 + 18;
	const context = canvas.getContext('2d')!;
	context.fillStyle = 'rgba(255,255,255,0.94)';
	context.beginPath();
	context.roundRect(4, 4, canvas.width - 8, canvas.height - 26, 26);
	context.moveTo(canvas.width / 2 - 14, canvas.height - 23);
	context.lineTo(canvas.width / 2, canvas.height - 4);
	context.lineTo(canvas.width / 2 + 14, canvas.height - 23);
	context.fill();
	context.drawImage(name, padding, padding - 4, w, h);
	const sprite = new THREE.Sprite(
		new THREE.SpriteMaterial({ map: toTexture(canvas), depthTest: false, transparent: true })
	);
	const height = 0.75;
	sprite.scale.set((height * canvas.width) / canvas.height, height, 1);
	sprite.renderOrder = 10;
	return sprite;
}
