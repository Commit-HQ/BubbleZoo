# Worlds are data

Every world but the sea is described as plain data, in `src/lib/worlds/<world>/`: its species' drawings, how each moves and what it does when touched, its scene (sky, ground, water, hills, props, and what drifts in the air), and what a touch drops and bursts. One engine, `src/lib/land`, draws any such world. The sea keeps the engine it was built with, which knows water: food that sinks, schools, light from the surface.

## Considered options

- **An engine for each world**, as the sea has, so each can move its creatures and build its scene in its own way. Five more engines would each need their own care, on every board and in every browser, and a new world would cost as much as the sea did.
- **One engine for every world, the sea included.** The sea would lose what makes it the sea, or the one engine would grow every world's special cases.

## Consequences

- **A new world needs drawings and a description, not code**: its folder, its block of species numbers in the registry, and its words in the copy.
- **Motion is described, not programmed.** A creature's parts move by where they are in its drawing (below a leg line, beyond a tail's root, beyond a wing's), so a drawing has to put its legs, wings, and tail where the description says. A part that straddles the split between front and back legs bends rather than tears, but looks best kept clear of it.
- **The land worlds move more simply than the sea.** What a world needs that the description can't say, such as a volcano that erupts, is new engine work, shared by every world that wants it.
- **All of a world's props and creatures are simple shapes and one particle system**, so a world is as light on a board's graphics as the sea.
