# Draftroom
NFL scouting through competitive League of Legends. Mobile-first RedZone companion.

Open index.html or serve with python3 -m http.server 8000. No build step. GitHub Pages: Settings > Pages > Deploy from a branch > main / root.

Current v0.5 is a static MNF prototype, not a live data feed. See docs/framework.md and AGENTS.md. Champion art and team logos are bundled under assets/, so the page does not request third-party image hosts. Verify in Safari after hosting. Feedback is local, not synced.

The Rift view uses an original generated arena illustration. In Rift and NFL field views, hover or focus an icon for scouting details; tap an icon to hold the card, then tap it again or elsewhere to close. The NFL field now places all five draft picks per team, with defense above the line of scrimmage.

## Hosting and security

GitHub Pages publishes the root of main over HTTPS. The page uses local images, CSS, and JavaScript with a restrictive Content Security Policy; feedback stays in the current browser and is never sent to a server. GitHub Pages does not let this repository set custom response headers, so the policy is delivered as an HTML meta tag.
