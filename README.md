<p align="center">
  <img src="src/lib/assets/favicon.svg" width="96" alt="">
</p>

<h1 align="center">BubbleZoo 🐠</h1>

<p align="center">
  <strong>Colour it, show it, and it comes alive!</strong><br>
  A free, open-source zoo of children's drawings, for a kindergarten's big screen.
</p>

<p align="center">
  <a href="docs/hosting.md">Host it</a> ·
  <a href="docs/decisions.md">Why it works this way</a> ·
  <a href="#contributing">Contribute</a>
</p>

---

Children colour a sea creature on a printed sheet, with crayons, at the table. Then they hold the sheet up to the camera in the corner of the big screen: the round window outlines it, a ring fills while they hold still, it snaps, and their fish leaps out of the window and swims away in their colours, with the name they wrote above it. A touch on the water drops food that the creatures race to eat, a finger dragged through it makes a current, and a creature that's touched plays: the fish darts off, the dolphin flips, the octopus inks, the jellyfish glows. Every few touches, a creature plays its surprise instead: the dolphin leaps up to the surface and splashes, the octopus goes through the rainbow.

The sea is one of six worlds. In winter a penguin waddles and slides on its belly, and a snowman hops; at Kopački rit a frog jumps, a stork wades, a pond turtle hides in its shell, and a mosquito loops the loop and blows a kiss; in space a UFO floats and a rocket fires up its engine and loops on its flame; in the forest a hedgehog rolls and a fox dives nose first into the ground; and among the dinosaurs a triceratops charges and a T-rex roars until the ground shakes. A grown-up chooses the world, or a child's sheet takes the screen to its own, or, when a grown-up turns them on, arrows in the corner flip through them, and each world keeps its creatures while BubbleZoo is open.

BubbleZoo is a sister of [BubbleBoard](https://github.com/Commit-HQ/BubbleBoard), [BubbleCam](https://github.com/Commit-HQ/BubbleCam), and [BubbleTale](https://github.com/Commit-HQ/BubbleTale), made for kindergartens and their smart boards, and for any screen with a camera. No sign-ups, no ads, no tracking, and nothing ever leaves the device.

## What it does

- 🖍️ **Colouring on paper, not on the screen.** Thirty-six creatures to print, one on each A4 sheet, in six worlds: the sea, winter, Kopački rit, space, the forest, and dinosaurs.
- 📷 **A camera that snaps by itself.** The markers in a sheet's corners tell it which creature it is and where the sheet is, at any angle; held still for a moment, it's caught. A hand over one marker doesn't stop it.
- 🐙 **The drawing comes alive**, as a creature in 3D whose skin is the child's colouring, and which swims, walks, hops, flies, or floats as its kind does.
- 👆 **Many fingers at once.** Touch to drop food (fish food, carrots, crumbs, acorns, leaves, or little stars), drag to make a current or a wind, and touch a creature to play: a little differently each time, and now and then with a surprise.
- ✍️ **The child's name**, as they wrote it, goes along above their creature. Nothing reads it.
- 🌊 **Never an empty world:** a few creatures coloured by the computer play until the children's own arrive.
- ☄️ **Something happens now and then**, far off behind the creatures: a shooting star or a comet in space, Santa's sleigh over the snow, a fish jumping out of the pond and a rainbow after the rain, geese and a hot air balloon over the forest, a whale in the sea, and a volcano that erupts. Touch them: the comet leaves stars for the creatures to eat, the sleigh drops a present, and a touched volcano erupts.
- 🌩️ **Made together.** When the whole group drags across the board, weather comes: a storm with mushrooms after it, a blizzard, a downpour and a rainbow, a meteor storm, a dust storm that uncovers an egg, a whirlpool. When they all tap, the world's wonder happens: fireflies and an owl at night, the northern lights, a frogs' choir, a constellation of a child's creature, the biggest eruption, glowing plankton. One child can't do it alone, and a grown-up sets how many it takes.
- 🏡 **Room for a whole group.** A world holds 24 children's creatures, spread across the screen, or 12 or 36 for a smaller or bigger screen, and they can be made smaller or bigger. When it's full, the one that has been there longest says goodbye and goes home to its sheet, and showing the sheet again brings it back.
- 📴 **Works without the internet**, once it has been opened, and installs on boards, tablets, and computers.
- 🔒 **Nothing is kept or sent.** The camera's picture is looked at on the device, and the creatures live only in the open page.
- ⚙️ **Settings for grown-ups**, behind an easy sum: the world and whether a sheet opens its own, how many creatures and how big, how many children it takes to make something together, sounds, the camera, full screen, printing the sheets, and a sheet from a photo.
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

Svelte 5 and SvelteKit in strict TypeScript, Tailwind CSS v4, and the browser's own camera, canvas, workers, and WebGL. Every page is prerendered to a static file, so the site is hosted as plain files on Cloudflare, with no server code at all. The app ships three libraries: [three.js](https://threejs.org) draws the worlds, and [Delaunator](https://github.com/mapbox/delaunator) with [Constrainautor](https://github.com/kninnug/Constrainautor) turns a creature's outline into its body. The markers are found with two files of [js-aruco2](https://github.com/damianofalcioni/js-aruco2), kept in the repository.

## Host it

The whole site is static files, which Cloudflare serves for free without limits on requests. [docs/hosting.md](docs/hosting.md) walks through deploying your own copy in a few minutes.

## Privacy, honestly

BubbleZoo has no accounts, cookies, analytics, or server-side code. The camera's picture is searched for a colouring sheet on the device, a few times a second, and nothing of it is recorded. A sheet that's caught becomes a creature in the open page and is never saved or sent: closing the page lets every creature go. The device keeps only a grown-up's settings. The site's privacy page says the same, and describes the code as it is.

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
