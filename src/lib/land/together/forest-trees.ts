// The forest's leafy trees, as its storm and its night need them (forest-storm.ts, forest-night.ts): the storm
// tears leaves off their crowns, in their own colours, and the owl sits on a branch of one of them. A tree is a
// swaying prop with a trunk and a crown of leafy blobs (scenery.ts), as against a pine, a fern or a mushroom.

import * as THREE from 'three';
import type { Host } from '../happenings.ts';

export type Tree = {
	object: THREE.Object3D;
	trunk: THREE.Color;
	leaves: THREE.Color;
};

const colourOf = (mesh: THREE.Mesh) =>
	((mesh.material as THREE.MeshLambertMaterial).color ?? new THREE.Color('#6b4a2f')).clone();

export function trees(host: Host): Tree[] {
	const found: Tree[] = [];
	for (const { object } of host.props.swaying) {
		const [trunk, ...crown] = object.children as THREE.Mesh[];
		if (
			trunk?.geometry?.type === 'CylinderGeometry' &&
			crown.length >= 3 &&
			crown.every((c) => c.geometry?.type === 'IcosahedronGeometry')
		)
			found.push({ object, trunk: colourOf(trunk), leaves: colourOf(crown[0]) });
	}
	return found;
}
