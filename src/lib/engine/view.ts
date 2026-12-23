// Between the screen and the world, for either engine: where a point of the world is on the screen, and what is
// under a touch. Spots on the screen are in its pixels, from its top left corner.

import * as THREE from 'three';

/** A world as it's seen: its camera, and the screen's size in the pixels a touch is measured in. */
export interface View {
	readonly camera: THREE.PerspectiveCamera;
	screen(): { width: number; height: number };
}

/** How near a touch may always be to something to be on it, in pixels: a finger's width. */
const FINGER = 56;

const tmp = new THREE.Vector3();
const raycaster = new THREE.Raycaster();

/** Where a point of the world is on the screen. */
export function onScreen(view: View, at: THREE.Vector3) {
	const { width, height } = view.screen();
	tmp.copy(at).project(view.camera);
	return { x: ((tmp.x + 1) / 2) * width, y: ((1 - tmp.y) / 2) * height };
}

/** How many of the screen's pixels a unit of the world is, at a point. */
export function pixels(view: View, at: THREE.Vector3) {
	const distance = view.camera.position.distanceTo(at);
	const tan = Math.tan(THREE.MathUtils.degToRad(view.camera.fov / 2));
	return view.screen().height / (2 * distance * tan);
}

/** Whether a touch is within `radius` units of a point, or a finger's width of it, whichever is more. */
export function near(view: View, at: THREE.Vector3, radius: number, x: number, y: number) {
	const spot = onScreen(view, at);
	return Math.hypot(spot.x - x, spot.y - y) < Math.max(FINGER, radius * pixels(view, at));
}

/** Looks from the camera through a spot of the screen; what it returns is only good until the next look. */
export function aim(view: View, x: number, y: number) {
	const { width, height } = view.screen();
	raycaster.setFromCamera(
		new THREE.Vector2((x / width) * 2 - 1, -(y / height) * 2 + 1),
		view.camera
	);
	return raycaster;
}

/** The point under a spot of the screen on the upright plane at depth z. */
export function onPlane(view: View, x: number, y: number, z: number) {
	const { origin, direction } = aim(view, x, y).ray;
	return origin.clone().addScaledVector(direction, (z - origin.z) / direction.z);
}
