// The forest's wonder, which comes when the whole group taps (forest.ts): fireflies, and an owl at night.
//
// As the children gather it, every tap that counts lights a firefly right where the finger landed, which
// drifts up and lingers a few seconds, with a soft bell note that climbs as they get closer; dusk begins to
// fall, and a few more fireflies wake among the trees. When they're enough, night falls for about twenty-five
// seconds: the sky goes deep blue with its stars, a big moon comes up from behind the hills, fireflies light up
// all over the clearing, and a branch grows out of one of the trees for an owl, who flies in and lands on it.
// It blinks with its big yellow eyes, looks about, and hoots softly now and then; touched, it hoots, flaps and
// turns its head. Then the owl flies off, the moon sinks, the fireflies go out, birds chirp, and dawn brings
// the day back as it was.

import * as THREE from 'three';
import { free } from '#lib/engine/cutouts.ts';
import { onPlane, pixels } from '#lib/engine/view.ts';
import { between, ramp, rise, smooth } from '#lib/maths.ts';
import { twinkle } from '#lib/media/sound.ts';
import type { Gathering } from '#lib/worlds/together.ts';
import { glow, type Host } from '../happenings.ts';
import { Kind } from '../particles.ts';
import { GROUND } from '../scenery.ts';
import { Fireflies } from './forest-fireflies.ts';
import { Owl, findPerch } from './forest-owl.ts';
import { chirps, glimmer } from './forest-sounds.ts';

/** The night's name for the world's mood (mood.ts). */
const MOOD = 'forest-night';

/** How dark the dusk gets as the children gather the night, at its fullest. */
const DUSK = 0.5;
/** A tapped firefly: how long it lingers, how big it is, and how fast it rises. */
const TAPPED = { life: 5, size: 0.8, rise: 0.25 };
/** How many fireflies wake among the trees at dusk, at its fullest. */
const DUSK_FLIES = 30;
/** The notes the taps play, as steps of the scale: from the first, up as many as the gathering has got. */
const NOTES = { from: 10, steps: 8, every: 0.12 };

/** The burst's length, in seconds, and when its parts come and go. */
const LENGTH = 24;
/** The night falls, and the dawn comes. */
const FALL = 3;
const DAWN = [17, 23] as const;
/** The moon rises, and sinks again. */
const MOONRISE = [0.5, 5.5] as const;
const MOONSET = [16.5, 20.5] as const;
/** The owl's branch grows, the owl flies in, and flies off. */
const BRANCH_AT = 1;
const OWL_IN = 2.5;
const OWL_OUT = 18;
/** The birds chirp at dawn. */
const CHIRPS_AT = 20;
/** How many fireflies light up all over the clearing at night, and until when more come. */
const NIGHT_FLIES = 200;
const FLIES_UNTIL = 17;

/**
 * The moon: how big on the screen (its radius, as a share of the screen's height), how low it starts and how high
 * it rises (shares of the height from the top), and how far across it is, from the side away from the sun.
 */
const MOON = { radius: 0.075, z: -46, rise: 0.62, high: 0.17, left: 0.3 };

/** A friendly moon cut out of paper: a pale disc with a few soft craters. */
function moonShape() {
	const group = new THREE.Group();
	const material = new THREE.MeshBasicMaterial({
		color: '#fff4c8',
		fog: false,
		transparent: true
	});
	const crater = new THREE.MeshBasicMaterial({ color: '#efe0a6', fog: false, transparent: true });
	group.add(new THREE.Mesh(new THREE.CircleGeometry(1, 32), material));
	for (const [x, y, r] of [
		[-0.32, 0.28, 0.22],
		[0.34, -0.08, 0.15],
		[-0.06, -0.42, 0.11],
		[0.3, 0.42, 0.08]
	]) {
		const mesh = new THREE.Mesh(new THREE.CircleGeometry(r, 16), crater);
		mesh.position.set(x, y, 0.01);
		group.add(mesh);
	}
	const halo = glow('#fff1c0', 6, 0.45);
	halo.position.z = -0.3;
	group.add(halo);
	group.renderOrder = -0.6;
	group.visible = false;
	return { group, paints: [material, crater], halo };
}

export class Night implements Gathering {
	private readonly fireflies: Fireflies;
	/** How dark it is now, of the dusk or the night. */
	private night = 0;
	/** Seconds into the burst. */
	private time = 0;
	private from = 0;
	private readonly moon = moonShape();
	private readonly moonFrom = new THREE.Vector3();
	private readonly moonTo = new THREE.Vector3();
	private owl: Owl | undefined;
	private spawn = 0;
	private level = 0;
	private lastNote = -9;

	constructor(private readonly host: Host) {
		this.fireflies = new Fireflies(host);
		host.scene.add(this.moon.group);
	}

	gather(dt: number, level: number) {
		this.level = level;
		if (level <= 0 && this.night <= 0 && !this.fireflies.count) return;
		// Dusk follows the gathering, slowly, and goes again as it falls.
		this.night += (level * DUSK - this.night) * Math.min(1, dt * 1.2);
		if (this.night < 0.002) this.night = 0;
		this.host.mood.set(MOOD, { night: this.night });
		// A few more fireflies wake among the trees as it gets dusky.
		if (this.fireflies.count < DUSK_FLIES * level)
			this.wake(dt, 6, { life: between(5, 8), size: between(0.4, 0.55) });
		// They all go out as the gathering fades away.
		this.fireflies.update(dt, smooth(level / 0.15));
	}

	/** A tap that counted: a firefly lights up where the finger landed, with a soft note. */
	touched(x: number, y: number) {
		const at = onPlane(this.host, x, y, 1);
		at.y = Math.max(at.y, GROUND + 0.3);
		this.fireflies.add(at, { ...TAPPED, tapped: true });
		this.host.particles.burst(Kind.Sparkle, at, ['#fff6b0', '#ffd23a'], 4, {
			size: 0.3,
			speed: 1.2,
			life: 0.7
		});
		if (this.host.time - this.lastNote > NOTES.every) {
			this.lastNote = this.host.time;
			const step = NOTES.from + Math.floor(this.level * NOTES.steps);
			this.host.hear(() => glimmer(step));
		}
	}

	rehearse(host: Host) {
		const perch = findPerch(host);
		if (perch) new Owl(host, perch);
	}

	burst() {
		this.time = 0;
		this.from = this.night;
		const { host } = this;
		const perch = findPerch(host);
		if (perch) {
			// The owl's branch grows, it flies in, sits a while, and flies off.
			const owl = new Owl(host, perch);
			this.owl = owl;
			host.later(BRANCH_AT, () => owl.grow());
			host.later(OWL_IN, () => owl.arrive());
			host.later(OWL_OUT, () => owl.leave());
		}
		this.raiseMoon();
		host.hear(twinkle);
		host.later(CHIRPS_AT, () => host.hear(chirps));
	}

	update(dt: number) {
		this.time += dt;
		const t = this.time;

		// Night falls, deep, and the dawn brings the day back.
		this.night = (this.from + (1 - this.from) * smooth(t / FALL)) * (1 - rise(t, DAWN[0], DAWN[1]));
		this.host.mood.set(MOOD, { night: this.night });

		// The moon comes up from behind the hills, and sinks again at dawn.
		const { group, paints, halo } = this.moon;
		const up = rise(t, MOONRISE[0], MOONRISE[1]);
		const down = rise(t, MOONSET[0], MOONSET[1]);
		group.position.lerpVectors(this.moonFrom, this.moonTo, up * (1 - down * 0.45));
		const shown = 1 - down;
		for (const paint of paints) paint.opacity = shown;
		halo.material.opacity = 0.45 * shown * (0.92 + 0.08 * Math.sin(this.host.time * 1.3));
		group.visible = shown > 0.001;

		// Fireflies light up all over the clearing, and go out at dawn.
		const wanted = NIGHT_FLIES * ramp(t, 0, 3.5, FLIES_UNTIL - 1, FLIES_UNTIL);
		if (this.fireflies.count < wanted)
			this.wake(dt, 70, { life: between(6, 10), size: between(0.3, 0.5) });
		this.fireflies.update(dt, 1 - rise(t, DAWN[0], DAWN[1] - 1));

		if (this.owl && !this.owl.update(dt, this.night)) {
			this.owl.dispose();
			this.owl = undefined;
		}
		// By now the owl and the moon have gone, and the last fireflies went dark at dawn.
		return t < LENGTH;
	}

	touch(x: number, y: number) {
		return this.owl?.touch(x, y) ?? false;
	}

	/** Fireflies waking up here and there in the clearing and among the trees, up to `rate` a second. */
	private wake(dt: number, rate: number, look: { life: number; size: number }) {
		this.spawn -= dt * rate;
		while (this.spawn < 0) {
			this.spawn += 1;
			const z = between(-11, 2.5);
			const at = new THREE.Vector3(
				between(-0.95, 0.95) * this.host.halfWidth(z),
				GROUND + between(0.25, 4.5),
				z
			);
			this.fireflies.add(at, { ...look, rise: 0.05 });
		}
	}

	/** The moon, on the other side of the sky from where the sun will come back, low behind the hills. */
	private raiseMoon() {
		const { width, height } = this.host.screen();
		const across = this.host.world.scene.sky.sun.x > 0.5 ? MOON.left : 1 - MOON.left;
		this.moonFrom.copy(onPlane(this.host, across * width, MOON.rise * height, MOON.z));
		this.moonTo.copy(onPlane(this.host, across * width, MOON.high * height, MOON.z));
		this.moon.group.scale.setScalar((MOON.radius * height) / pixels(this.host, this.moonTo));
	}

	dispose() {
		this.fireflies.dispose();
		this.owl?.dispose();
		free(this.moon.group);
	}
}
