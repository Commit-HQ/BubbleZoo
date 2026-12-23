# Development

Everything a contributor needs beyond the [README](../README.md): local setup, the commands, trying the camera without a child, and releasing.

## Start locally

Use **Node.js 24 LTS** and npm. No Cloudflare account is needed for local development.

```sh
npm ci
cp .env.example .env
npm run dev
```

`.env` sets `PUBLIC_SITE_URL`, the public origin used for canonical links, link previews, and the address printed on the sheets: `https://` and a hostname, with no path, query, or credentials (`http://localhost` also works). Pages are prerendered, so the address is written into the HTML at build time; `src/env.ts` stops the build with a message naming `PUBLIC_SITE_URL` when it's missing or invalid.

The camera needs a secure context. On the computer running the server, `localhost` is one. To try the sea on a smart board or a tablet, which is where it's meant to be used, serve it over HTTPS, for example with `npx wrangler dev --port 4173` behind a tunnel such as `cloudflared tunnel --url http://localhost:4173`, or deploy a copy (see [hosting](hosting.md)); a plain `http://` network address can't open the camera.

| Command               | Purpose                                                                    |
| --------------------- | -------------------------------------------------------------------------- |
| `npm run dev`         | Run the development server                                                 |
| `npm run check`       | Svelte and TypeScript checks, the service worker's included                |
| `npm run lint`        | Check formatting with Prettier                                             |
| `npm run format`      | Apply formatting                                                           |
| `npm test`            | Behavior tests with Vitest                                                 |
| `npm run build`       | Prerender the whole site to `build/`                                       |
| `npm run preview`     | Serve `build/` as Cloudflare does, with its headers and 404 pages          |
| `npm run validate`    | Type checks, formatting, tests, and build                                  |
| `npm run deploy`      | Build and publish to Cloudflare                                            |
| `npm run fake-camera` | Make videos of coloured sheets for Chrome's fake camera (below)            |
| `npm version minor`   | Raise the version and tag it, once the changelog has its entry (Releasing) |

The development server has no service worker, so the app doesn't work offline there, and measures nothing about speed: use a production build (`npm run build && npm run preview`) for that.

`npm test` covers what the code guarantees rather than component markup: finding a sheet in a photo drawn pixel by pixel at an angle, with and without a covered marker, and flattening it (`src/lib/paper/scan.test.ts`); the homography; every species' permanent number and markers, and every world's block of numbers; that every creature is drawn inside the drawing area and named in both languages; the settings and the sum that guards them; paths; both dictionaries; the CSP's hash of SvelteKit's announcer; and the changelog. The camera, WebGL, and the service worker need a browser: before a release, print a few sheets, colour them, and show them to the camera of a real board or tablet, in its usual light; feed, drag, and touch each kind of creature in every world with several fingers at once; and open the screen again without a network.

## A camera without a child

`npm run fake-camera` draws coloured sheets held at an angle on a table under a warm lamp, and writes them as videos into `fake-camera/` (Git ignores it): a second and a half of the empty table, then five seconds of the sheet. It needs `rsvg-convert`, ImageMagick (`magick`), and `ffmpeg`. Name the species, of any world, and `--lang en` for English sheets:

```sh
npm run fake-camera -- fish penguin t-rex --lang en
```

Chrome plays such a video as its camera when started with these flags, with the address of the development server:

```sh
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
  --user-data-dir=/tmp/bubblezoo-chrome \
  --use-fake-ui-for-media-stream --use-fake-device-for-media-stream \
  --use-file-for-fake-video-capture="$PWD/fake-camera/fish.y4m" \
  http://localhost:5173
```

The sheet appears after the table, the porthole catches it, and the fish swims in; for a creature of another world, open that world first, with `?world=winter` (or `wetland`, `space`, `forest`, `dinosaurs`) in the address. The video loops, so the same sheet is caught again each time it comes back. During development the world on the screen is also `window.sea` in the browser's console, for looking at its creatures or its food, and for making one of its happenings happen at once, such as `sea.happen('comet')` in space, `'sleigh'` in winter, `'rain'` in Kopački rit, `'eruption'` among the dinosaurs, or `'whale'` in the sea. To try what the children make together without a group, `sea.together.burst('drag')` or `sea.together.burst('tap')` makes it happen at once, and `sea.together.hold('drag', 0.6)` holds the build-up at a level to look at it (`sea.together.hold('drag')` lets it go); in a land world, `sea.mood.set('try', { night: 1 })` shows it at night, and `sea.mood.clear('try')` brings the day back. Headless Chrome draws the sea too, slowly, with `--enable-unsafe-swiftshader --use-angle=swiftshader`.

## Pictures

The app icons in `static/icons` are renderings of `src/lib/assets/favicon.svg` (the rounded tile, `icon-*.png`) and `src/lib/assets/app-icon.svg` (full bleed, `icon-maskable-*.png` and `apple-touch-icon.png`), and `static/favicon.ico` holds the favicon at 32 and 16 pixels. Render them again after changing the logo, for example with `rsvg-convert` and ImageMagick:

```sh
rsvg-convert -w 512 -h 512 src/lib/assets/favicon.svg -o static/icons/icon-512.png
rsvg-convert -w 192 -h 192 src/lib/assets/favicon.svg -o static/icons/icon-192.png
rsvg-convert -w 512 -h 512 src/lib/assets/app-icon.svg -o static/icons/icon-maskable-512.png
rsvg-convert -w 192 -h 192 src/lib/assets/app-icon.svg -o static/icons/icon-maskable-192.png
rsvg-convert -w 180 -h 180 src/lib/assets/app-icon.svg -o static/icons/apple-touch-icon.png
rsvg-convert -w 64 -h 64 src/lib/assets/favicon.svg -o favicon-64.png
magick favicon-64.png -define icon:auto-resize=32,16 static/favicon.ico
```

`src/lib/assets/share.jpg`, the link preview, is the sea with the logo and the name, 1200 by 630 pixels; take it again when either changes.

### The worlds' pictures

The settings show each world as a picture (`src/lib/assets/worlds/`, used by `src/lib/app/WorldChoice.svelte`): the world as it opens, with its sample creatures, taken in headless Chrome at 1600 by 900 pixels about ten seconds after it opens, with the porthole and the cog hidden, cut to its middle and made a 480 by 270 WebP. Take a world's picture again when its look changes; a new world needs one, or the type check fails. With a screenshot `winter.png`:

```sh
magick winter.png -gravity center -crop 1280x720+0+40 +repage -resize 480x270 -quality 82 src/lib/assets/worlds/winter.webp
```

## Releasing

Features collect on `main` and go out together as a version: `0.1.1` for fixes, `0.2.0` for new features. The privacy page's footer shows the version, and links to [CHANGELOG.md](../CHANGELOG.md) as it was at that version's tag.

1. Add the version's entry at the top of `CHANGELOG.md`, `## 0.2.0 (date)` and a few plain lines about what's new, in English, and commit it.
2. `npm version minor` (or `patch`, `major`) raises the version in `package.json`, commits it, and tags the commit `v0.2.0`. It stops before committing when the changelog has no entry for the new version; put `package.json` and `package-lock.json` back (`git checkout package.json package-lock.json`) and start again from step 1.
3. `git push --follow-tags`, then `npm run deploy`. The pushed tag gets its GitHub release, with the version's changelog entry as its notes (`.github/workflows/release.yml`).

The footer shows the version alone only for a build of the tagged commit with no uncommitted changes. Any other build shows its commit next to the version and links to that commit instead.

## Small by design

| Layer       | Choice                                                            |
| ----------- | ----------------------------------------------------------------- |
| Application | Svelte 5 + SvelteKit 3 + strict TypeScript                        |
| Build       | Vite                                                              |
| Hosting     | Cloudflare Workers static assets, prerendered by adapter-static   |
| Styles      | Tailwind CSS v4, self-hosted fonts                                |
| The sea     | three.js, with shaders of its own                                 |
| Bodies      | Delaunator and Constrainautor, and Poisson's equation             |
| Camera      | `getUserMedia`, a worker, js-aruco2's marker finder, a homography |
| Storage     | `localStorage`, for a grown-up's settings only                    |
| Offline     | A service worker that keeps every file of a version               |
| Formatting  | Prettier + Svelte and Tailwind plugins                            |
| Tests       | Vitest                                                            |

```text
src/
  lib/
    app/                The screen's parts: the porthole, the settings, the world chooser, the sum that guards them
    assets/             The logo, the popped bubble, and the link preview
    components/         Components shared by the pages: header, icons, language switch
    i18n/               Croatian and English copy, for the screens, the worlds, and the sheets
    media/              The camera and the sounds
    paper/              The colouring sheets: layout, markers, homography, scanning, and its worker
    engine/             What both engines share: the board, what every creature does alike, bodies, and drawing
    land/               The engine of every world but the sea: stage, creatures, scenery, particles
    sea/                The sea's engine: species, creatures, water, and the scene
    worlds/             Every world as data, and every species by number
    styles/             Tailwind entry, fonts, theme tokens, base styles
    maths.ts            Small sums that more than one part needs
    paths.ts            Site paths
    project.ts          Project links and absolute URLs
  routes/
    (site)/             Privacy and 404 pages: static HTML without JavaScript
    (app)/              The sea, the sheets to print, and the manifests
  service-worker/       The site kept on the device, offline
  env.ts                Build-time settings, checked
  hooks.server.ts       Document language and font preloads, while prerendering
  params.ts             The language prefix matcher
scripts/                The fake camera's videos
static/                 Icons, headers, robots.txt, and third-party notices
docs/                   Architecture, decisions, development, hosting
wrangler.jsonc          The Cloudflare Worker that serves build/
```
