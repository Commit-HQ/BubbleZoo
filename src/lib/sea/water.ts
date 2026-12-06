// What every part of the sea shares: the water's colours, the time, fog that thickens with distance, caustics
// (the net of light that waves throw on the bottom and on the creatures), and night, when the children's glowing
// plankton darkens the sea (together-plankton.ts). The uniforms are the same objects in every material, so they're
// changed in one place.

import * as THREE from 'three';

/** The heights of the sandy bottom and of the water's surface, in scene units. */
export const FLOOR = -4.3;
export const SURFACE = 5.2;

/** `uDawn` by day and through a night: higher than anything on the screen, so a night is as dark everywhere. */
export const NIGHTFALL = 40;

export const water = {
	uTime: { value: 0 },
	uDeep: { value: new THREE.Color('#06244f') },
	uMid: { value: new THREE.Color('#0d63a5') },
	uTop: { value: new THREE.Color('#5fd0ee') },
	uCamera: { value: new THREE.Vector3(0, 0.4, 14) },
	/** How dark the sea is: 0 by day, 1 at night. */
	uNight: { value: 0 },
	/** As a night ends, the height down to which daylight has come back from the surface: day above it. */
	uDawn: { value: NIGHTFALL }
};

/**
 * Where a point in the sea is on the screen, as a height the way the background measures it (ocean.ts): the
 * camera's height and up or down from there. Daylight coming back after a night comes down this, so it comes down
 * the screen as one line, over the water and everything in it alike.
 */
export function screenHeight(at: THREE.Vector3, camera: THREE.Vector3) {
	const dy = at.y - camera.y;
	const length = at.distanceTo(camera);
	return camera.y + (dy / Math.max(0.25 * length, camera.z - at.z)) * 24;
}

/** GLSL: how dark the sea is at a height on the screen, or at a point in it (`screenHeight`). */
export const nightGlsl = /* glsl */ `
uniform float uNight;
uniform float uDawn;

float nightAt(float y) {
	return uNight * (1.0 - smoothstep(uDawn - 1.5, uDawn + 1.5, y));
}

float nightAt(vec3 world) {
	vec3 d = world - cameraPosition;
	return nightAt(cameraPosition.y + d.y / max(0.25 * length(d), -d.z) * 24.0);
}
`;

/** GLSL: the water's colour at height y, fog by distance from the camera, and caustics. */
export const waterGlsl = /* glsl */ `
uniform float uTime;
uniform vec3 uDeep;
uniform vec3 uMid;
uniform vec3 uTop;
${nightGlsl}

// At night the water is a deep blue, and what's in it keeps a little more light, as if from the moon.
const vec3 NIGHT_WATER = vec3(0.045, 0.07, 0.17);
const vec3 NIGHT_LIGHT = vec3(0.13, 0.17, 0.3);

vec3 waterColour(float y) {
	float t = clamp((y - ${FLOOR.toFixed(2)}) / (${(SURFACE - FLOOR).toFixed(2)}), 0.0, 1.0);
	vec3 colour = t < 0.55 ? mix(uDeep, uMid, t / 0.55) : mix(uMid, uTop, (t - 0.55) / 0.45);
	return colour * mix(vec3(1.0), NIGHT_WATER, nightAt(y));
}

// The water's colour in the direction of view: the same as the background at that spot on the screen, so
// faraway things melt into it.
vec3 fogColour(vec3 world) {
	vec3 d = world - cameraPosition;
	return waterColour(cameraPosition.y + d.y / max(0.25, -d.z / length(d)) / length(d) * 24.0);
}

vec3 underwater(vec3 colour, vec3 world, float strength) {
	float distance = length(world - cameraPosition);
	float fog = smoothstep(11.0, 36.0, distance) * strength;
	colour *= mix(vec3(1.0), NIGHT_LIGHT, nightAt(world));
	return mix(colour, fogColour(world), fog);
}

// Caustics, the net of light that waves throw on the bottom and on the creatures: the borders between the
// cells of points that drift in small circles (Worley's cellular noise), as thin bright threads. Two waves
// bend the cells first, so the threads curve and swell as real caustics do instead of looking like tiles.
// Written for BubbleZoo; one layer of cells keeps it cheap enough for a smart board's graphics.
vec2 causticPoint(vec2 cell, float time) {
	vec2 h = fract(sin(vec2(dot(cell, vec2(127.1, 311.7)), dot(cell, vec2(269.5, 183.3)))) * 43758.5453);
	return 0.5 + 0.4 * sin(time + 6.2831 * h);
}

float caustic(vec2 p, float time) {
	vec2 q = p * 3.4;
	q += 0.42 * vec2(sin(q.y * 0.9 + time * 0.8), sin(q.x * 1.1 - time * 0.7));
	q += 0.16 * vec2(sin(q.y * 2.6 - time * 1.3), sin(q.x * 2.3 + time * 1.1));
	vec2 cell = floor(q);
	vec2 f = q - cell;
	float d1 = 8.0;
	float d2 = 8.0;
	for (int y = -1; y <= 1; y++) {
		for (int x = -1; x <= 1; x++) {
			vec2 g = vec2(float(x), float(y));
			float d = length(g + causticPoint(cell + g, time * 0.8) - f);
			if (d < d1) {
				d2 = d1;
				d1 = d;
			} else if (d < d2) {
				d2 = d;
			}
		}
	}
	// Brightest where a thread is thinnest, and fading into the cells.
	return exp(-(d2 - d1) * 11.0);
}
`;
