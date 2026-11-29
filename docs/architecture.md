# Architecture

One SvelteKit application, prerendered whole to static files, which Cloudflare serves as a Worker's static assets with no code of ours running there. Everything that happens, happens in the browser: the camera, finding a sheet in its picture, the creatures' bodies, and the worlds they live in. Use strict TypeScript and Svelte 5 runes. Why it behaves as it does is in the [decisions](decisions.md).

## Pages and languages

Pages live in two route groups. `(site)` holds the privacy page and the 404 pages: static HTML without client-side JavaScript (`csr = false` in its `+layout.ts`). BubbleZoo's landing page is meant for Commit's site, at bubbleboard.fyi/apps/bubblezoo ([ADR 0001](adr/0001-an-origin-of-its-own.md)). `(app)` holds the app, which is the site's home: the screen with a world on it (`/`) and the colouring sheets (`/sheets`), prerendered as shells that then run in the browser. The root layout adds the stylesheet, the icons, and the document's language.

Croatian is served at `/` and `/sheets`, English at `/en` and `/en/sheets`: the optional `[[locale=locale]]` segment and its matcher in `src/params.ts` keep the default language unprefixed, and `src/lib/paths.ts` builds every path. The sea's language is chosen in its settings, and the other pages' with a switch in their header; either way the language is in the address, so no cookie is needed. Both languages of a page are one route, so choosing a language goes to the same page component, and the sea keeps swimming. All interface copy lives in `src/lib/i18n/en.ts` and `hr.ts`, which have the same shape; copy that names or counts something is a function, so each language builds its own sentence and plural (`Intl.PluralRules`). The pages and the settings address parents and teachers formally ("vi"), and the sea talks to children ("ti").

Canonical URLs, `hreflang` alternates, link previews, and the address printed on the sheets need the site's origin, which prerendered pages can't take from a request. It comes from `PUBLIC_SITE_URL`, a static public variable that `src/env.ts` declares and checks at build time, imported from `$app/env/public`; `src/lib/project.ts` builds absolute links with it. Each language has a web app manifest, prerendered from `src/routes/(app)/[[locale=locale]]/manifest.webmanifest/+server.ts`, with the same `id` and scope, so installing from either language gives one app.

`src/hooks.server.ts` runs only while pages are prerendered: it writes the document's language and decides which fonts each page preloads.

## The code

```text
src/lib/paper/   The colouring sheets and finding them: the drawing's geometry, the sheet's layout, the homography,
                 the scan, the worker that runs it, and the scanner that drives the camera
src/lib/worlds/  Every world as data: its species' drawings and how they move, its scene, and its touch; the
                 registry of every species of every world by number; and the room a world has (room.ts)
src/lib/sea/     The sea's own engine: its species, the creatures' bodies (mesh.ts and paint.ts, which every world
                 uses), the creatures, the water, the scene
src/lib/land/    The engine of every other world: the stage, the creatures, the scenery, the particles
src/lib/media/   The camera and the sounds
src/lib/app/     The screen's parts: the porthole, the settings, the world chooser, and the sum
```

`paper` knows nothing of the worlds but the registry of species, which it needs to read and print sheets.

## The sheets

`src/lib/paper/sheet.ts` lays out a sheet, in millimetres of A4 paper lying on its side: four markers of 20 mm, 10 mm from the edges, a title, the drawing area, a line for the name, three short steps, and the site's address. The drawing area is 1000 × 560 drawing units of 0.26 mm. A marker's number is `4 × species + corner` ([ADR 0002](adr/0002-a-sheet-that-names-itself.md)). `pageSvg` writes the whole sheet as an SVG, in the page's language, which the sheets page shows and prints, one per A4 page (`@page` in its component styles).

A species (`src/lib/sea/species.ts`) is drawn in drawing units with the helpers of `src/lib/paper/art.ts`: smooth closed shapes through points (centripetal Catmull-Rom), tapering tubes for tails and tentacles, lines, and circles. Its outline is the union of its shapes, printed as a thick black line under a white fill, so only the outer edge shows; its inner lines and eyes are drawn over it. The same drawing gives the sheet, the mask of the creature's body (`maskSvg`, the shapes grown by 6 units, so the body's edge falls in the middle of the thick line), and the sample creatures' colouring.

## Catching a sheet

`src/lib/paper/scanner.ts` drives the camera that `src/lib/app/Porthole.svelte` opens, asking for a picture 1920 pixels long. Every 110 to 140 ms it hands the worker (`scan.worker.ts`) a copy of the camera's picture at most 960 pixels long, as a transferred `ImageBitmap`, and the worker looks for a sheet in it (`findPage` in `scan.ts`):

- js-aruco2 finds the markers (`src/lib/paper/aruco`, two files of the library as ES modules), and the markers of BubbleZoo's species are grouped by species; the species with the most wins.
- A homography from the sheet's millimetres to the picture's pixels is solved from every corner of every marker found, by normalised DLT and least squares (`homography.ts`). While three or more markers are left, the one that fits worst is dropped and the rest solved again, as long as it misses by more than 8 % of its size.
- The answer is the sheet's four corners in the picture, which the porthole draws over the camera.

The porthole's ring fills while the sheet holds still: no corner moving more than 2 % of the picture between looks, and at least two markers seen. After 0.9 seconds the scanner takes the camera's picture at full size and the worker extracts the drawing (`extract`):

- The drawing area and the name's line are cut out flat through the homography, with up to three by three samples a pixel where the photo is sharper than the result.
- The paper is evened out: the drawing area is split into cells 40 pixels square, the light paper in each (bright and unsaturated pixels) gives its colour under the room's light, cells mostly coloured in borrow their neighbours', and the margins around the drawing give the paper's colour overall. Every pixel is divided by its paper's colour, so a shadow, a lamp from one side, or yellow light leaves white paper white, and the colours are made 30 % more saturated, as crayons look to the eye.
- The name's crop is kept, as a picture with transparent paper, only when something is written on it. Nothing reads it.

The page receives the 1000 × 560 picture and the name, and the porthole shows a thumbnail of what it caught. It catches nothing more until no sheet has been seen for a second, so the same sheet isn't caught twice, whoever still holds it. A grown-up can add a photo of a sheet instead (`scanFile`), which goes through the same extraction.

## The creatures

`src/lib/sea/mesh.ts` makes each species' body once, as its world opens: the mask is drawn on a canvas, its edge traced (marching squares) and resampled every 6 units, the inside filled with a hexagonal grid every 14 units, and the points triangulated with Delaunator, with the edge kept by Constrainautor; triangles outside the mask are dropped. The body's height is the solution of Poisson's equation over the mask (by successive over-relaxation), which makes a circle a hemisphere, scaled by the species' `thickness`; a front and a back face share the edge. A point's UV is its place in the drawing area, so the child's picture is the body's texture. Creatures of a species share its geometry and differ only in their texture. `paint.ts` finishes a texture (everything outside the outline as dark as the line) and colours the sample creatures, region by region, with a crayon's grain.

`creature.ts` animates a creature in its vertex shader, by species (`#define FISH`, `DOLPHIN`, …): a fish's tail sweeps from side to side, wider towards its tip; a dolphin beats its tail up and down; an octopus's head squeezes as its tentacles spread and ripple; a jellyfish's bell squeezes and its tentacles trail; a turtle paddles with its flippers and can tuck its head in; a seahorse's fin flutters, its tail curls, and its body sways. Normals come from the deformation's Jacobian, so the light follows the bending. The fragment shader lights the body softly from above, with caustics, a rim of light, and the water's fog with distance.

Its behaviour is on the CPU, a few rules a frame: wander within its depth band (`zone`), to whichever of a few places it might go has the fewest creatures near it on the screen, swim to the nearest food within reach and eat it, school with the fish near it, and stay within the glass. Creatures drawn from the side turn smoothly, at a limited rate, and swim side-on to the children; those drawn from the front (the octopus and the jellyfish) move in pulses and always face them. A new creature flies out of the porthole, grows big in front of the children, and swims off; a touched one plays (`react`): the fish darts away, the dolphin flips, the octopus inks and jets off, the jellyfish glows and rises, the seahorse twirls, and the turtle tucks in.

## The sea

`aquarium.ts` holds the three.js scene: a perspective camera 14 units in front of the glass, the background and the light shafts, the sand, the surface seen from below, kelp, rocks and corals (`ocean.ts`), and the particles (`fx.ts`): bubbles, stars, hearts, ink, rings on the water, and food, all one `Points` drawing whose shader draws each kind. `water.ts` holds what every material shares: the water's colours by height, the time, the fog, whose colour follows the direction of the view so far things melt into the background, and the caustics (the borders of moving Worley cells, written for BubbleZoo).

Touches are pointer events, any number at once. A touch on the water drops three pellets of food where it lands, and holding drops one more every 0.3 s; a finger that moves more than 24 pixels drags instead, pushing the creatures near it and bending the kelp. A touch on a creature makes it play. Sounds (`src/lib/media/sound.ts`) are made with Web Audio as they play: a pop, bells in the pentatonic scale for a new creature, a xylophone note for food eaten, and the camera's click.

Seven sample creatures, coloured by the computer, swim in an empty sea; each one swims away as a child's drawing arrives, and the sea makes room for the children's as every world does (below). The renderer keeps its resolution where the board keeps up: it renders at most 2560 pixels across and at most 1.75 times the device's pixels, and lowers its pixel ratio, down to half, when frames take longer than 1/40 s, and raises it again when they're quick.

## Worlds

A world is a set of species and the place they live in. `src/lib/worlds/index.ts` registers the six (the sea, winter, Kopački rit, space, the forest, and dinosaurs) and every species of every world by its number, which is how a sheet of any world is known ([ADR 0002](adr/0002-a-sheet-that-names-itself.md)). Each world has a block of six numbers: the sea 0 to 5, winter 6 to 11, Kopački rit 12 to 17, space 18 to 23, the forest 24 to 29, and dinosaurs 30 to 35. A world's words are in the interface copy, under `worlds`: its name, what shows while it opens, what it does for screen readers, the word for a creature come alive, which is the last of its sheets' three steps and what the porthole says ("It swims!", "It flies!", "It's alive!"), each creature's name, and what's said when one arrives. `words.ts` looks them up, apart from the registry, so the scanning worker carries no words.

How long a creature stays is the same in every world (`src/lib/worlds/room.ts`): a world holds 24 of the children's creatures, or 12 or 36 as a grown-up chooses (its `room`). A child's drawing first sends a sample creature away; then, and every half second, the world sees whether it holds more creatures than its room, and if it does, the creature that has been there longest goes home, unless a child touched it in the last 30 seconds, when the next one goes instead. So a smaller room chosen in a full world sends the extra creatures home one at a time. The creatures' size a grown-up chooses (`sizeCreatures`, 0.75, 1, or 1.3 of their size as drawn) applies to every creature, which grows or shrinks to it over a moment. A child's creature says goodbye as it goes: its name shows, it jumps or loops, hearts rise and two notes fall, and it leaves by the nearest side. There's no clock.

The screen (`src/routes/(app)/[[locale=locale]]/+page.svelte`) builds the world a grown-up chose (`settings.world`, or `?world=` in the address for trying one without keeping it), loading its engine with a dynamic `import()`, and lets the one before it go, after taking the drawings of its children's creatures (`keepsakes()`). `src/lib/app/keepsakes.ts` packs them as WebP pictures (PNG where a browser can't make WebP) and unpacks them when that world opens again, whose `init` brings them back at once, spread across the world, before its samples, one fewer for each. A sheet of a creature from another world opens that world (`settings.follow`, on unless a grown-up turns it off) and waits until it's ready, as every sheet caught while a world opens does; with it off, the porthole names the world the creature lives in. When a grown-up turns them on (`settings.arrows`), arrows high in the corner, next to the settings, go a world back or on, round and round, with a dot for each world; a world they open is kept as a grown-up's choice is.

## The land worlds

Every world but the sea is plain data (`src/lib/worlds/<world>/`, typed in `types.ts`) that one engine, `src/lib/land`, draws ([ADR 0003](adr/0003-worlds-are-data.md)).

- **A species** is a drawing, as the sea's are, with its `motion` and its `reaction`. The motion says how it gets around (walking, hopping, flying, floating without weight, or paddling, at a rate of steps or beats a second) and which parts of the drawing move: below a leg line, the front and back halves, or left and right seen from the front, step in turn, blending softly across where they part; beyond the roots of front-view wings, the wings turn up and down; above a side-view wing's root, the wing beats; beyond a tail's root, the tail wags, as strongly as asked; beyond a neck, the head nods. Tails and heads stay out of the legs. The same lines let a creature draw its parts in (`uTuck`): beyond them, a part shrinks to where it joins the body and thins to nothing, which is how the pond turtle goes into its shell. `critter.ts` bends the body in its vertex shader, with normals from the bend, as the sea's creatures do, and lights it with the world's sun, ambient light, and fog.
- **Its behaviour**, on the CPU: walkers and hoppers keep to the ground, a little lower where they wade through water, and a paddler sits in the water as deep as asked; flyers keep to the air and floaters to the whole of space's screen. Each wanders, to whichever of a few places it might go has the fewest creatures near it on the screen, those on the ground counting the ground's and those in the air the air's; goes for the nearest food it can reach; keeps out of the others' way; and turns to face where it goes, a side view turning round through facing the children. A touch makes it jump, spin, flip, roll, wiggle, grow, dash, hide, glow, roar, or buzz, lifted so a long body never rolls through the ground; a roar shakes the scenery and growls. To hide, the pond turtle draws its legs, head and tail into its shell, which comes down to the ground with a knock, peeps out with its head, and comes out again; to buzz, the mosquito loops the loop twice, nose first, with its wings a blur and a buzz that rises and falls, and blows a kiss, a heart from its nose. Every creature on the ground casts a soft shadow, fainter the higher it goes.
- **The scene** (`scenery.ts`): the sky as one picture, with a sun or a moon and stars, which in space fill it; rows of hills, snow-capped if asked; the ground, flat where the creatures go and rolling beyond; a strip of water; and props of simple low-poly shapes (pines, trees, palms, bushes, rocks, reeds, lilies, ferns, mushrooms, a volcano, planets, an igloo), scattered with a seeded random around where the creatures play, reeds on the near bank only at the sides, so a world looks the same each time it opens. `particles.ts` draws the air's small things, which drift for good (snow, leaves, fireflies, stars, dust, embers), what a touch makes, and the food, in one draw call.
- **`stage.ts`** holds it together as the sea's `aquarium.ts` does: the camera, any number of fingers, the food a touch drops (carrots, crumbs, acorns and berries, leaves, or little stars), which falls to the ground or floats in space, a wind from a drag, six sample creatures, and the renderer's resolution, which follows the board's speed.

## Settings

`src/lib/app/settings.ts` keeps what a grown-up sets in `localStorage`: the world, whether a sheet opens its world, whether there are arrows for the worlds, whether there are sounds, which camera, by the browser's ID for it, how many creatures a world holds, and how big they are. Anything missing or not understood is the default. The settings' dialog (`SettingsDialog.svelte`) first asks a sum (`Gate.svelte`, with the sum itself in `gate.ts`), then shows the language, the world (`WorldChoice.svelte`, a picture of each world as it opens), whether a sheet opens its world, the arrows, how many creatures at once and how big they are, the sounds, the camera when there's more than one, full screen, the sheets, which open in a new tab, and a sheet from a photo. The screen follows a change at once: a camera chosen there opens in the porthole straight away, and a world chosen there replaces the one on the screen.

The screen keeps itself awake with a wake lock while it's in view, and lives in its page alone: the creatures are in that page's memory, and nothing reloads it.

## Offline and updates

The service worker (`src/service-worker/index.ts`) keeps the whole site on the device. Installing a version stores every file of the build, every static file, and every prerendered page in a cache named after the build (`version.name` in `vite.config.ts`, the build's time in base 36), bypassing the HTTP cache. The app's pages and the build's files are then answered from this version's cache, else the previous version's, else the network; the privacy page comes from the network, and from the cache without one; a page that isn't stored, without a network, gets the 404 page.

A new version takes over as soon as it's stored (`skipWaiting` and `clients.claim`). The previous version's cache stays until the next version arrives, so a screen still running it can load the code it hasn't needed yet. The open screen is never reloaded to bring a new version, since reloading would let its creatures go: the new version comes the next time BubbleZoo is opened (`src/routes/(app)/+layout.svelte`). A board left on for days asks for news whenever the screen comes back into view. SvelteKit's own polling for new versions is off. The app registers the worker itself, after the page has loaded, as a classic script: it's built as one file without imports, which browsers without module service workers run too. During development there's no service worker.

## Speed

- The screen shows "Filling the sea…" on the sea's colours in its prerendered HTML, so the first paint is its largest; three.js and the world load after it, with a dynamic `import()`, and the species' bodies are made once, as it opens. A land world shows its own words on its sky's colours while it loads.
- Finding a sheet runs in a worker, on a picture at most 960 pixels long, so a world doesn't stutter while the camera looks.
- The privacy page carries no JavaScript. Fonts are self-hosted variable fonts, only Latin and Latin Extended, with metric-matched local fallbacks; `src/hooks.server.ts` preloads Baloo 2 everywhere, Hanken Grotesk only on the privacy page, and Latin Extended only on Croatian pages.
- Files whose names change with their content are cached for a year (`static/_headers`).

## Design

The pages for grown-ups have the family's cheerful glass: translucent white surfaces over soft sky, pink, mint, and sun gradients on a warm cream canvas, with Baloo 2, a rounded display font, for headings and the sea's words, and Hanken Grotesk for text. The sea is the screen itself, edge to edge, with two things on it: the porthole low in a corner, and a small cog for grown-ups in the opposite one. The logo is BubbleBoard's three bubbles on a sky-to-violet tile, with a fish in the big one.

`src/lib/styles/app.css`, the only stylesheet, holds the theme tokens and the utilities `glass`, `frosted`, `bg-brand`, `text-brand`, and `sea`, which turns off text selection, long-press callouts, double-tap zoom, and overscroll over a world. Style with Tailwind utilities in markup; component `<style>` blocks hold what Tailwind can't say well, such as the sheets' `@page`.

Children use BubbleZoo before they can read, so the screen has no words they need: a window that shows them, a ring that fills, a snap, and their creature. Its few words, "Show your drawing!", "Hold it still…", "Snap!", are said big, next to the window, for the grown-ups beside them, and announced to screen readers, as each new creature is. Settings are the one place with words to read. Icons come from `src/lib/components/Icon.svelte`, Lucide paths joined into one path each. Font, icon, and library licenses are in `static/third-party-notices.txt`, which the site serves; update it when bundling a new asset or library.

## Security

A hash-mode CSP (`csp` in `vite.config.ts`) allows same-origin resources only, plus images from the `blob:` URLs the app makes itself: each species' outline, drawn from its SVG to make its body, and the porthole's thumbnail. No inline scripts or styles beyond SvelteKit's hashed ones, no plugins, no framing. The camera plays from its stream, which needs no source the CSP would have to allow. Pages carry the CSP as a `<meta>` tag and get the other security headers, including `frame-ancestors`, from `static/_headers`. SvelteKit's route announcer has one fixed inline style attribute, which `style-src-attr` allows by hash (`'unsafe-hashes'`, never `'unsafe-inline'`); `src/csp.test.ts` fails when a SvelteKit update changes it. The prerendered HTML has no `style` attributes; sizes and colours set while a world runs go through the CSSOM, which the CSP doesn't restrict. `Permissions-Policy` allows the camera to this site only, and nothing else.

## Dependency policy

Use platform APIs and Svelte first. Add a library only for an implemented need, after checking maintenance, licensing, bundle cost, and transitive dependencies. three.js (MIT) draws the worlds; writing WebGL by hand for a scene of this size would be a library of our own. Delaunator (ISC, with robust-predicates) and Constrainautor (ISC) triangulate a body within its outline, which is subtle to get right. js-aruco2 (MIT, on ArUco and OpenCV, BSD) finds the markers; two of its files are kept in the repository as ES modules, since the package is a script for the page's global scope. Vitest runs the tests. No component UI library, global state package, analytics, remote fonts, or remote images.
