// The pieces of GLSL that both engines' shaders share: where a point goes on the screen, a number that looks
// random, the shapes of the small things in the air and the water, and a creature's body that bends.

/** Vertices that cover the screen, whatever the camera sees, behind everything; `vNdc` is where, from -1 to 1. */
export const screenVertex = /* glsl */ `
varying vec2 vNdc;
void main() {
	vNdc = position.xy;
	gl_Position = vec4(position.xy, 0.9999, 1.0);
}
`;

/** Vertices in the world, where `vWorld` says. */
export const worldVertex = /* glsl */ `
varying vec3 vWorld;
void main() {
	vec4 world = modelMatrix * vec4(position, 1.0);
	vWorld = world.xyz;
	gl_Position = projectionMatrix * viewMatrix * world;
}
`;

/** Vertices of a plane that its fragments draw a picture on; `vUv` is where on it, from 0 to 1. */
export const planeVertex = /* glsl */ `
varying vec2 vUv;
void main() {
	vUv = uv;
	gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

/** `hash`: a number from 0 to 1 that looks random, always the same one for the same number or spot. */
export const hashGlsl = /* glsl */ `
float hash(float n) {
	return fract(sin(n) * 43758.5453);
}

float hash(vec2 p) {
	return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}
`;

/**
 * The shapes that dots (dots.ts) have in every world, drawn in a dot's square, `p` from -1 to 1 each way: how solid
 * each is there. A shape with a highlight brightens `colour` too.
 */
export const shapesGlsl = /* glsl */ `
vec3 lighten(vec3 colour, float amount) {
	return mix(colour, vec3(1.0), amount);
}

// A little star: four points and a glow.
float star(vec2 p, inout vec3 colour) {
	float r = length(p);
	colour = lighten(colour, smoothstep(0.35, 0.0, r));
	return clamp(max(0.0, 1.0 - abs(p.x * p.y) * 18.0 - r * 0.9) * 1.6 + smoothstep(0.55, 0.0, r) * 0.6, 0.0, 1.0);
}

float heart(vec2 p, inout vec3 colour) {
	colour = lighten(colour, smoothstep(0.25, 0.0, length(p - vec2(-0.25, -0.2))) * 0.6);
	p.y = -p.y + 0.15;
	p *= 1.25;
	float h = abs(atan(p.x, p.y) / 3.14159);
	float d = (13.0 * h - 22.0 * h * h + 10.0 * h * h * h) / (6.0 - 5.0 * h);
	return smoothstep(0.02, -0.02, length(p) - d * 0.55);
}

// A pellet of food, round, with a highlight.
float pellet(vec2 p, inout vec3 colour) {
	colour = mix(colour * 0.75, colour, smoothstep(0.9, 0.2, length(p + vec2(0.25, 0.3))));
	colour = lighten(colour, smoothstep(0.3, 0.0, length(p - vec2(-0.3, -0.35))) * 0.8);
	return smoothstep(1.0, 0.8, length(p));
}

// A ring on the water where a finger touched.
float ring(vec2 p) {
	float r = length(p);
	return smoothstep(0.78, 0.9, r) * smoothstep(1.0, 0.92, r);
}
`;

/**
 * Vertices of a creature's body, bent by the `vec3 deform(vec3 p)` it's given, which may turn a part about a joint
 * with `rotateZ`. `vNormal` stays right however it bends.
 */
export const bendingVertex = (deform: string) => /* glsl */ `
varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vWorld;

vec3 rotateZ(vec3 p, vec2 centre, float angle) {
	vec2 d = p.xy - centre;
	float s = sin(angle);
	float c = cos(angle);
	return vec3(centre + vec2(c * d.x - s * d.y, s * d.x + c * d.y), p.z);
}

${deform}

void main() {
	vec3 p = position;
	vec3 d0 = deform(p);
	float e = 0.004;
	vec3 dx = deform(p + vec3(e, 0.0, 0.0)) - d0;
	vec3 dy = deform(p + vec3(0.0, e, 0.0)) - d0;
	vec3 dz = deform(p + vec3(0.0, 0.0, e)) - d0;
	// The normal goes through the cofactor of the deformation's Jacobian.
	vec3 n = cross(dy, dz) * normal.x + cross(dz, dx) * normal.y + cross(dx, dy) * normal.z + normal * 1e-9;
	vec4 world = modelMatrix * vec4(d0, 1.0);
	vWorld = world.xyz;
	vNormal = normalize(mat3(modelMatrix) * n);
	vUv = uv;
	gl_Position = projectionMatrix * viewMatrix * world;
}
`;
