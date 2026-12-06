# Decisions

Why BubbleZoo behaves the way it does. Each entry is a decision the code alone doesn't explain: a trade-off that was weighed, a simpler option that won, or a rule that shouldn't be quietly undone. Everything here describes the app as it is. The [architecture](architecture.md) says how it's built, and the [ADRs](adr/) record the larger choices.

## Where it comes from

- **A hotel's wall of fish, for any kindergarten.** Children in a hotel's kids' club coloured sea creatures on paper, put them in a box with a camera, and watched them swim on a projected wall. BubbleZoo brings the same moment to a kindergarten's smart board, or any screen with a camera, with nothing but a browser: no box, no projector, no server.
- **From Commit's prototypes.** It began as "Akvarij" among the throwaway prototypes of ideas for sister apps, tried out in November 2026, and became BubbleZoo, a name for a place where drawings come alive: the sea is its first world, and others can follow.

## For children first

- **Hands make, the screen catches.** Like BubbleCam and BubbleTale, BubbleZoo has no drawing on the screen: children colour on paper, with crayons, at the table, and the screen only catches what they made. The sheet's outline is the trick that guarantees success: however a child colours, the result is a real fish with a real body.
- **No button to press.** The camera finds a sheet by itself and snaps once it's held still, so the only thing a child does is hold the drawing up, which every child understands. A ring that fills says "nearly", and the creature flying out of the window says "done".
- **The child's name, as written.** The line on the sheet is for a name, which swims above the creature in the child's own handwriting, cut out of the sheet as a picture. Nothing reads it, so a scribble, a symbol, or a grown-up's writing all work, and no name is ever text anywhere.
- **Never an empty sea.** Seven creatures coloured by the computer swim when the sea opens, so the board invites children before the first drawing is done. Each child's drawing sends one of them away, so the children's creatures soon have the sea to themselves.
- **Touches that always do something.** The water gets food, which the creatures race to; a finger dragged through it makes a current; a creature plays when touched. Nothing a child does on the board can break the sea or open anything, and any number of children can touch at once.
- **Pictures, not words.** The sea's few words are for the grown-ups beside the children ("Show your drawing!", "Hold it still…"); a child needs none of them.

## The sheets

- **Printed sheets with markers in their corners** ([ADR 0002](adr/0002-a-sheet-that-names-itself.md)). They say which creature a sheet is and where it lies, so a sheet held at an angle, in a hand, in poor light, still becomes the creature it should.
- **Six creatures to start with**: a fish, a dolphin, an octopus, a jellyfish, a turtle, and a seahorse, which move in six different ways. Each is drawn with a thick outline that a three-year-old can colour inside, and big areas without fine detail.
- **A4, lying.** The paper every kindergarten has, and the shape of the screen the creature swims on.
- **The grown-up chooses how many of each.** A group of twenty prints twenty sheets in one go, as many fish as the children want fish.
- **The sheet speaks the page's language**: its title, the name's label, and three short steps ("Colour it. Show it. It swims!"), one under another, so a language with longer words still fits.

## Catching a sheet

- **Held still for 0.9 seconds.** Long enough that a sheet passing by isn't caught blurred, short enough for a child's patience. Two of four markers are enough, so a hand over a corner doesn't matter; with fewer, the porthole asks for "the whole sheet!".
- **One catch for each showing.** After a snap, nothing is caught until no sheet has been seen for a second, so a child who keeps holding the sheet up doesn't send a school of copies.
- **The paper comes out white.** A classroom's light is never even: the scan evens out the paper's colour across the sheet and makes the crayons a little stronger, as the eye sees them, so the creature looks like the drawing, not like a photo of it.
- **A photo instead**, for a grown-up, when the camera can't see well: a sheet photographed with a phone becomes a creature the same way.
- **The camera that faces the room** by default: a board's or a laptop's webcam, or a tablet's front camera. A grown-up chooses another in the settings, such as a document camera, and the device remembers it.

## The sea

- **Each kind moves its own way**: a fish wiggles and schools, a dolphin glides and flips, an octopus and a jellyfish pulse, a turtle paddles slowly, a seahorse bobs. Side-drawn creatures swim side-on, so the children always see the side they coloured; front-drawn ones always face them.
- **A sea that keeps up with the board.** The renderer lowers its resolution when frames are slow and raises it when they're quick, and never draws more than 2560 pixels across, which no one can tell from a 4K board's full resolution at a classroom's distance.

## Worlds

- **Six worlds, one at a time.** The sea came first; winter, Kopački rit (the wetland in Baranja, near Osijek), space, the forest, and dinosaurs followed as prototypes, and all six were kept. A board shows one world at a time, which a grown-up chooses or a child's sheet opens, so a dinosaur never wades into the sea and a fish never swims in the snow, and each world can have the scene its creatures belong in.
- **A sheet takes the screen to its world.** Its creature would make no sense in the world on the screen, so the screen goes to the creature's world, the porthole says so ("Off to its world: Kopački rit!"), and the creature arrives there. Children flip through the worlds with their sheets. A grown-up who wants one world to stay, for a lesson about the sea, turns this off in the settings; then the sheet isn't added, and the porthole says where its creature lives.
- **Arrows for the worlds, when a grown-up wants them.** A grown-up can turn on two arrows high in the corner, next to the settings, which go a world back or on with a touch, with a dot for each world between them, so children can flip through the worlds without a sheet. They're off unless turned on: on a shared board, a child would tap them in passing and take the world from under the others. Since every world keeps its creatures, flipping loses nothing.
- **Every world keeps its creatures while the page is open.** One world is on the screen at a time, and the others wait as they were left: when a world opens again, every creature is back where it was, facing the same way, the children's with their drawings and the samples with the colours the computer gave them, so going away and back changes nothing a child would notice (at first only the children's creatures were kept, and the samples came back newly coloured, which looked like a different world). The children's drawings are kept as small pictures in the page's memory, about 20 kB each instead of the 2 MB of a drawing as caught, so a board can keep every world full, and a sample needs only the seed it was coloured from. The worlds themselves aren't kept running: a board's graphics can't hold six at once. Closing the page still lets every creature go.
- **Each world says its own word** for a creature come alive, on its sheets and in the porthole: the sea's creatures swim, space's fly, and the others come alive.
- **Each world feeds its creatures something of its own**: carrots in the snow, crumbs at the pond, acorns and berries in the forest, leaves for the dinosaurs, and little stars in space, which the creatures float to.
- **A world is data** ([ADR 0003](adr/0003-worlds-are-data.md)): its drawings, how they move, its scene, and its touch, which one engine draws. A new world needs drawings and a description, not code.
- **Six creatures a world**, each moving differently, so children can tell them apart on the screen. Kopački rit's sixth is a mosquito, the rit's best-known neighbour, made friendly, with a big eye and a smile; a carp was tried first, and sat upright on the water like a duck. Touched, the mosquito doesn't bite: it loops the loop twice, buzzing, and blows a kiss, a heart from its nose.
- **Touched, a creature plays.** Mostly one of its everyday plays, short and a little different each time (higher or lower, one way round or the other, one of two plays), and now and then its surprise (below). The pond turtle's surprise is going into its shell, as a real one does, peeping out and coming out; the sea turtle only tucks its head in, since a sea turtle can't hide in its shell.

## A surprise now and then

- **Every creature has a surprise**, something it does only once in a while, on the third to the sixth touch since its last one (`src/lib/worlds/plays.ts`), so a child who keeps playing with a creature is in for one, but never knows when. It began with a few big plays the user asked for (the mosquito, the rocket, the penguin, the fox, the triceratops), which were fun once and too much every time; as surprises they stay a treat, and every touch in between is a little different.
- **The surprises move the creature about**, with a sound of their own and a burst of the world's snow, leaves, dust, sparkles or bubbles: the rocket loops on its flame, the penguin and the polar bear slide on their bellies, the fox dives nose first into the ground as a fox hunting mice does, the triceratops charges, the reindeer, the stork and the squirrel run up into the sky like Santa's reindeer, the owls, the dragonfly, the pterodactyl, the astronaut and the comet loop the loop, the hare, the frog, the deer and the stegosaurus bounce higher and higher, the snowman, the hedgehog, the UFO and the egg twirl until they're dizzy, the duck, the alien, the brown bear and the brachiosaurus dance to a little tune, the T-rex stomps until every creature near it jumps, and roars, and the ringed planet shines. In the sea, the fish and the turtle loop the loop, the dolphin leaps up to the surface and splashes, the octopus goes through the rainbow, as a real one changes colour, the jellyfish flashes through it to a tune, and the seahorse dances.
- **Counted for each creature, not for the board**: each keeps its own count, so a child playing with their own creature gets its surprise, whatever the others do. The count isn't kept when a world goes off the screen and comes back.

## Now and then, something happens

- **A world that lives a little on its own.** Far off, behind the children's creatures, something happens now and then: a shooting star or a comet in space, Santa's sleigh over the snow, a fish jumping out of the pond, storks or geese flying over, rain and then a rainbow, a hot air balloon, a brachiosaurus and her baby walking by, the volcano erupting, a whale in the sea. Children spot them and point, and the board feels alive when no one is touching it. It began with a sun that looked like an egg: the sky was a picture stretched to the screen. The sky is now drawn for the screen it's on, with clouds drifting across it, trees that sway, and a volcano that smokes.
- **In the background, not in the way.** The happenings are far off and gentle, behind where the creatures play, so the children's own creatures stay the show. Small things (a shooting star, a fish's jump, a gust) come often; big ones (a comet, the sleigh, a flock, rain, the balloon, an eruption, the herd, the whale) come one at a time, with a rest between them, about once a minute or two of each kind, so a world never turns into fireworks. The first big one comes soon after a world opens, so a grown-up trying a world sees what it can do.
- **The big ones answer a touch**, as everything on the board does, and some leave a gift for the creatures: the comet leaves stars to eat, the sleigh drops a present that pops open with carrots, and the creatures race to them. The volcano erupts when touched, as children will want it to, but rests a few seconds after each eruption, so a group can't keep it erupting.
- **Quiet while far off.** Each has a sound, soft when it comes by itself and louder when touched, and none at all when a grown-up turned the sounds off. An eruption that comes by itself rumbles more softly than a touched one, so it doesn't startle a room.
- **Santa all year round in winter.** The winter world is for winter, when kindergartens are full of Saint Nicholas and Christmas, and the sleigh is the scene's treat; the reindeer pulling it are the ones the winter creatures' surprise already flies like.
- **Not yet: things the children make together.** A storm when the whole group drags across the board, a volcano that erupts when everyone taps at once, a frog chorus at dusk, stars joining into a constellation of a child's creature: events that need the group, or night to fall, are for later.

## How long a creature stays

- **Until its place is needed, not for a set time.** A world holds 24 of the children's creatures, enough for a whole group to have one each, unless a grown-up chooses 12 or 36 in the settings. When one more arrives, the creature that has been there longest goes home. A clock was weighed and left: creatures that left after so many minutes would be gone when the parents come at the end of the day, and still wouldn't stop a crowd when twenty sheets are shown in ten minutes. A count stops the crowd exactly, and keeps the morning's creatures until the afternoon's need their places.
- **24, not 30.** With 30 the creatures heaped up and hid each other, and every one more costs a board's graphics a little; at 24, spread out, every drawing can still be found on the screen.
- **The screen decides how many fit, so a grown-up can choose.** A small screen, such as a laptop's, is full with 12; a big board or a projected wall has room for 36. The creatures can be made smaller or bigger too: smaller ones leave room for more on a big board, and bigger ones are easier to see from across a room on a small screen. A choice of three of each, not a number to type, since a grown-up knows their screen, not how many creatures it holds. Choosing fewer while the world holds more sends the extra creatures home one at a time, each saying goodbye, and the creatures grow or shrink to a new size, so nothing jumps. Showing more of the world instead, as if the camera stepped back, was weighed and left: each scene is laid out for the screen it's on, with trees and reeds framing where the creatures play.
- **Spread out, not heaped up.** Each creature chooses where to go next among a few places it might go, taking the one with the fewest creatures near it on the screen, so a full world spreads across the screen instead of heaping up in its middle.
- **It says goodbye.** A child's creature doesn't vanish: its name shows, it jumps, or loops in the air, hearts rise, two notes fall, and it goes off by the nearest side. The child whose creature it is sees that it went, and where.
- **It goes home to its sheet.** The drawing is on the paper, so nothing is lost: showing the sheet again brings the creature back, and the next one that has been there longest goes instead.
- **Not the one being played with.** A creature a child touched in the last 30 seconds is passed over, and the next goes, so a creature isn't taken from under a finger. If every creature is being played with, the one that has been there longest goes anyway.

## Privacy

- **Nothing is kept.** A drawing lives only in the open page's memory: it isn't saved on the device, sent anywhere, or read, and closing the page empties the screen. That keeps BubbleZoo as simple to trust as it is to use, and it's the first thing to weigh again if teachers want a world to last from one day to the next.
- **The camera's picture is looked at, not recorded.** A few times a second a small copy of it is searched for markers, in a worker, on the device. Only a caught sheet's drawing and name are kept, in the page, as the creature.
- **Settings stay on the device**: the world, whether there are sounds, which camera, and how many creatures a world holds and how big they are. A world opened with `?world=` in the address is only being tried, and isn't kept. There's no account to keep them in.

## For grown-ups

- **Settings behind a sum**, an addition within ten such as 3 + 4, as in BubbleCam, opened from a small cog in the corner opposite the porthole, so children at the board don't wander into them. A grown-up answers it at a glance; a child who touches the cog by chance doesn't get past it, since the answer is typed.
- **The sheets open in a new tab.** The sea lives in its page, so leaving it would let its creatures go; printing happens beside it.
- **Full screen and an awake screen.** A board shows the sea best without the browser's bars, which a grown-up turns on in the settings, and the sea keeps the screen from dimming while it's in view.
- **Updates wait for the next opening.** A new version of the site never reloads an open sea; it comes the next time the sea is opened.

## Not yet

- **A world doesn't last.** Closing the page or turning the board off empties it, and the next day starts with the sample creatures. Keeping it on the device, for a day or a week, is a choice to make with teachers.
- **No events that the children make together.** Things happen now and then by themselves, and the bigger ones answer one child's touch, but nothing yet needs the whole group, such as a storm when everyone drags at once, and no world has a night.
- **The land worlds move more simply than the sea**, whose engine was made for water alone, and have no sounds of their own beyond a growl and a boing.
- **No video to take home.** A family can't yet get a clip of their child's creature swimming.
- **Tried on computers, not yet on boards.** It has run with a fake camera in Chrome; a real smart board, its camera, and real children's sheets come next.
