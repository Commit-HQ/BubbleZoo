# An origin of its own

BubbleZoo's app is meant to be served from bubblezoo.bubbleboard.fyi, with its landing page on Commit's site, at bubbleboard.fyi/apps/bubblezoo, as BubbleCam's and BubbleTale's are, so a copy of this repository carries the app alone. The app never shares an origin with BubbleBoard or another of Commit's apps: a browser gives each origin one storage quota and one set of permissions, an installed app whose scope covered another's would open its links, and a flaw in one would reach the other's data.

## Considered options

- **bubbleboard.fyi/apps/bubblezoo for the app too**, on the site's origin. The camera permission a teacher gives the sea would then be the site's, and every later sister app there would share it.
- **One origin for every sister app, apps.bubbleboard.fyi**, which only moves the same problems between the sister apps.

## Consequences

- BubbleZoo keeps only its settings on the device today, so moving it would cost a board little more than allowing the camera again. That changes if the sea is ever kept on the device, when the address becomes one for good, as BubbleCam's is.
