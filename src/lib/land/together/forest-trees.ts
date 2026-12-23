// The forest's leafy trees, as its storm and its night need them (forest-storm.ts, forest-night.ts): the storm
// tears leaves off their crowns, in their own colours, and the owl sits on a branch of one of them.

import * as THREE from 'three';
import type { Host } from '../happenings.ts';

export type Tree = {
	object: THREE.Object3D;
	trunk: THREE.Color;
	leaves: THREE.Color;
};

export const trees = (host: Host): Tree[] =>
	host.props.placed.flatMap(({ prop, object }) => {
		if (prop.kind !== 'tree') return [];
		return [{ object, trunk: new THREE.Color(prop.trunk), leaves: new THREE.Color(prop.colour) }];
	});
