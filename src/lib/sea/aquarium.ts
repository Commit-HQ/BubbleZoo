// The sea, BubbleZoo's first world, on the whole screen of a smart board (src/lib/engine/board.ts): the water with
// all that's in it, the creatures, and what happens now and then (a whale, a school of fish). Touching the water
// drops food (holding drops more), dragging makes a current, and touching a creature, the whale or the school makes
// it react. When the whole group drags, or taps, the sea makes its weather or its wonder (together.ts).

import * as THREE from 'three';
import { Board, type Food, HALF_VIEW } from '#lib/engine/board.ts';
import type { Origin } from '#lib/engine/inhabitant.ts';
import type { Shape } from '#lib/engine/mesh.ts';
import { clamp } from '#lib/maths.ts';
import { munch } from '#lib/media/sound.ts';
import { Together } from '#lib/worlds/together.ts';
import { Creature, DEPTH, type Tank } from './creature.ts';
import { Effects, FOOD_LIFE } from './fx.ts';
import { SeaHappenings } from './happenings.ts';
import { Ocean } from './ocean.ts';
import { species, type Species } from './species.ts';
import { gatherings, type Sea } from './together.ts';
import { FLOOR, SURFACE, water } from './water.ts';

/** The species of the sample creatures the sea opens with. */
const SAMPLES = ['fish', 'turtle', 'jellyfish', 'fish', 'dolphin', 'octopus', 'seahorse'];

export class Aquarium extends Board<Species, Creature> implements Tank, Sea {
	readonly ocean = new Ocean();
	readonly effects = new Effects();
	protected readonly happenings = new SeaHappenings(this);
	readonly together = new Together(gatherings(this), (seconds) => this.happenings.hush(seconds));
	/** The screen shape the kelp, rocks and shafts were last laid out for. */
	private laidAspect = 0;

	constructor(host: HTMLElement) {
		super(host, {
			species,
			samples: SAMPLES,
			depth: DEPTH,
			height: 2.5,
			eye: 0.4,
			looks: 0,
			far: 120,
			food: { most: 90, life: FOOD_LIFE }
		});
		this.scene.add(this.ocean.group, this.effects.points);
	}

	protected make(species: Species, shape: Shape, texture: THREE.Texture, origin: Origin) {
		return new Creature(this, species, shape, texture, origin);
	}

	// Tank: what the creatures ask of the sea.
	eat(food: Food) {
		food.eaten = true;
		this.effects.bubbles(food.position, 3, 0.1);
		this.hear(munch);
	}

	protected morsel(at: THREE.Vector3): Food {
		const spread = new THREE.Vector3(
			(Math.random() - 0.5) * 0.5,
			(Math.random() - 0.5) * 0.3,
			(Math.random() - 0.5) * 0.4
		);
		// In the water, even from a touch above the surface, so no creature leaves the water to eat it.
		const position = at.clone().setY(Math.min(at.y, SURFACE - 0.8));
		return { position: position.add(spread), age: 0, eaten: false };
	}

	/** Food sinks to the sand, swaying. */
	protected fall({ position, age }: Food, dt: number) {
		if (position.y <= FLOOR + 0.15) return;
		position.y -= 0.32 * dt;
		position.x += Math.sin(this.time * 2 + age * 3 + position.z) * dt * 0.12;
	}

	protected splash(at: THREE.Vector3) {
		this.effects.ring(at);
		this.effects.bubbles(at, 4, 0.2);
	}

	protected hearts(at: THREE.Vector3) {
		this.effects.sparkles(at, 8, 'heart');
	}

	protected dragged(at: THREE.Vector3, by: THREE.Vector3) {
		if (by.length() > 0.05 && Math.random() < 0.7) this.effects.bubbles(at, 1, 0.15);
		const { current } = this.ocean;
		current.x = clamp(current.x + by.x * 0.8, -1.5, 1.5);
		current.y = at.x;
	}

	protected resized(_height: number, unit: number) {
		const { aspect } = this.camera;
		this.effects.setScale(unit);
		this.ocean.setView(HALF_VIEW, aspect, unit);
		// The layout follows only the screen's shape, not its resolution.
		if (aspect === this.laidAspect) return;
		this.laidAspect = aspect;
		this.ocean.layout((z) => this.halfWidth(z));
	}

	override step(dt: number) {
		super.step(dt);
		water.uTime.value = this.time;
		this.effects.update(dt, this.time, this.food);
		this.ocean.update(dt);
	}
}
