<p align="center">
  <img src="src/lib/assets/favicon.svg" width="96" alt="">
</p>

<h1 align="center">BubbleZoo 🐠</h1>

<p align="center">
  <strong>Colour it, show it, and it swims!</strong><br>
  A free, open-source sea of children's drawings, for a kindergarten's big screen.
</p>

<p align="center">
  <a href="docs/hosting.md">Host it</a> ·
  <a href="docs/decisions.md">Why it works this way</a> ·
  <a href="#contributing">Contribute</a>
</p>

---

Children colour a sea creature on a printed sheet, with crayons, at the table. Then they hold the sheet up to the camera in the corner of the big screen: the round window outlines it, a ring fills while they hold still, it snaps, and their fish leaps out of the window and swims away in their colours, with the name they wrote above it. A touch on the water drops food that the creatures race to eat, a finger dragged through it makes a current, and a creature that's touched plays: the fish darts off, the dolphin flips, the octopus inks, the jellyfish glows.

BubbleZoo is a sister of [BubbleBoard](https://github.com/Commit-HQ/BubbleBoard), [BubbleCam](https://github.com/Commit-HQ/BubbleCam), and BubbleTale, made for kindergartens and their smart boards, and for any screen with a camera. The sea is its first world. No sign-ups, no ads, no tracking, and nothing ever leaves the device.

> **On this branch, `prototip/svjetovi`:** five more worlds beside the sea, as prototypes: winter, the Kopački rit wetland, space, the forest, and dinosaurs. See [docs/worlds.md](docs/worlds.md).

## What it does

- 🖍️ **Colouring on paper, not on the screen.** Six sea creatures to print, one on each A4 sheet: a fish, a dolphin, an octopus, a jellyfish, a turtle, and a seahorse.
- 📷 **A camera that snaps by itself.** The markers in a sheet's corners tell it which creature it is and where the sheet is, at any angle; held still for a moment, it's caught. A hand over one marker doesn't stop it.
- 🐙 **The drawing comes alive**, as a creature in 3D whose skin is the child's colouring, and which swims, glides, pulses, or bobs as its kind does.
- 👆 **Many fingers at once.** Touch the water to feed, drag to make a current, touch a creature to play.
- ✍️ **The child's name**, as they wrote it, swims along above their creature. Nothing reads it.
- 🌊 **Never an empty sea:** a few creatures coloured by the computer swim until the children's own arrive.
- 📴 **Works without the internet**, once it has been opened, and installs on boards, tablets, and computers.
- 🔒 **Nothing is kept or sent.** The camera's picture is looked at on the device, and the creatures live only in the open page.
- ⚙️ **Settings for grown-ups**, behind a sum from the times table: sounds, the camera, full screen, printing the sheets, and a sheet from a photo.
- 🌍 **Croatian and English**, on the screen and on the sheets.

## Run it locally

You need **Node.js 24** and npm. No Cloudflare account required.

```sh
npm ci
cp .env.example .env
npm run dev
```

Open the address Vite prints. The camera needs a secure context: `localhost` works, a plain `http://` network address doesn't. To try it without printing and colouring, `npm run fake-camera` makes a video of a coloured sheet for Chrome's fake camera. The walkthrough is in [docs/development.md](docs/development.md).

## Built small on purpose

Svelte 5 and SvelteKit in strict TypeScript, Tailwind CSS v4, and the browser's own camera, canvas, workers, and WebGL. Every page is prerendered to a static file, so the site is hosted as plain files on Cloudflare, with no server code at all. The app ships three libraries: [three.js](https://threejs.org) draws the sea, and [Delaunator](https://github.com/mapbox/delaunator) with [Constrainautor](https://github.com/kninnug/Constrainautor) turns a creature's outline into its body. The markers are found with two files of [js-aruco2](https://github.com/damianofalcioni/js-aruco2), kept in the repository.

## Host it

The whole site is static files, which Cloudflare serves for free without limits on requests. [docs/hosting.md](docs/hosting.md) walks through deploying your own copy in a few minutes.

## Privacy, honestly

BubbleZoo has no accounts, cookies, analytics, or server-side code. The camera's picture is searched for a colouring sheet on the device, a few times a second, and nothing of it is recorded. A sheet that's caught becomes a creature in the open page and is never saved or sent: closing the page lets the whole sea swim away. The device keeps only a grown-up's settings. The site's privacy page says the same, and describes the code as it is.

## Contributing

Pull requests, ideas, and bug reports are all welcome. 💛

- Run `npm run validate` before opening a pull request. CI runs the same checks and never deploys.
- Add interface copy to both `src/lib/i18n/en.ts` and `hr.ts`.
- Bundling a new asset or library? Add its license to `static/third-party-notices.txt`.
- A new creature gets the next species number, never one already used: sheets that were printed carry it in their markers ([ADR 0002](docs/adr/0002-a-sheet-that-names-itself.md)).

Conventions live in the [architecture notes](docs/architecture.md), and the reasons behind the app's behaviour in the [decisions](docs/decisions.md).

## Made by Commit

[Commit](https://github.com/Commit-HQ) is a small team building free, open-source apps for the everyday problems regular people face. BubbleZoo started with a hotel's wall where children's drawings swam, and the wish to bring that to any kindergarten with a smart board, without a server and without anything leaving the room. Write to us at [commit-devs@proton.me](mailto:commit-devs@proton.me).

## License

[GNU AGPL v3.0](LICENSE). Bundled fonts, icons, and libraries keep their own licenses, listed in [`static/third-party-notices.txt`](static/third-party-notices.txt).
