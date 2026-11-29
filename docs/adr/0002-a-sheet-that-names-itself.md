# A sheet that names itself

Children colour printed sheets, and each sheet carries four ArUco markers, one in each corner, from the `ARUCO_MIP_36h12` dictionary. A marker's number says both the species and the corner: species `s` has markers `4s` (top left), `4s + 1` (top right), `4s + 2` (bottom right), and `4s + 3` (bottom left). From any two markers the camera knows which creature the sheet is and exactly where its drawing lies, at any angle, so the drawing can be cut out flat and wrapped onto a body made for that very outline. A child's colouring always becomes a real creature, which is the app's one promise.

## Considered options

- **Free drawings**, recognised by a model that guesses what was drawn and cuts it out. It would let children draw anything, but it fails in ways a child can't understand or fix, needs a large model on the device or a server to send drawings to, and gives a creature no body made for its shape.
- **A QR code on each sheet.** It names the species as well as markers do, but it says nothing about where the drawing lies unless the code itself is large and sharp, it's harder to read from across a room, and it reads as a grown-up's thing on a child's page.
- **Coloured borders or shapes for each species**, which crayons on the sheet could easily confuse.

## Consequences

- **A species' number is for good.** Sheets that were printed carry it in their markers, so it never changes and is never given to another creature; a new creature takes the next free number of its world's block of six (`index` in each world's species, registered in `src/lib/worlds/index.ts` and checked by `src/lib/paper/sheet.test.ts` and `src/lib/worlds/worlds.test.ts`). The dictionary has 250 markers, enough for 62 species, ten worlds of six.
- **So is the sheet's layout.** Where the drawing and the name's line sit (`ART` and `NAME` in `src/lib/paper/sheet.ts`) is how every printed sheet is read. A creature whose drawing changes needs a new species number; the old one stays, so old sheets still swim.
- **The corners must stay clean.** A child who colours a marker in, or a sheet cut down to the drawing, can't be read; two markers of four are enough, so a hand or a crayon line over one doesn't matter. The sheets say so to grown-ups, and the porthole asks for "the whole sheet!" while it sees too few.
- **The markers sit 10 mm from the paper's edges**, inside what any printer prints. A printer that scales the page to fit shrinks the markers and the drawing together, which reads the same.
- **The markers are found with two files of js-aruco2** (MIT), kept in `src/lib/paper/aruco` as ES modules, which run in a worker and in Node's tests.
