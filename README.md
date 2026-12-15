# Draftroom
NFL scouting through competitive League of Legends. Mobile-first RedZone companion.

Open index.html or serve with python3 -m http.server 8000. No build step. GitHub Pages: Settings > Pages > Deploy from a branch > main / root.

Current v0.5 keeps its scouting presentation static while the live stats harness runs in the background. See docs/framework.md and AGENTS.md. Champion art and team logos are bundled under assets/, so the page does not request third-party image hosts. Verify in Safari after hosting. The scouting notebook is hidden for now.

The Rift view uses an original generated arena illustration. In Rift and NFL field views, hover or focus an icon for scouting details; tap an icon to hold the card, then tap it again or elsewhere to close. The NFL field now places all five draft picks per team, with defense above the line of scrimmage.

## Hosting and security

GitHub Pages publishes the root of main over HTTPS. The page uses local images, CSS, and JavaScript with a restrictive Content Security Policy; the page has no accounts or user-data submission. GitHub Pages does not let this repository set custom response headers, so the policy is delivered as an HTML meta tag.

## Live stats harness

`assets/live-stats.js` reads the public ESPN summary for the December 14 Steelers–Jaguars game (event `401873123`) while the page is visible. It uses fixed GET URLs, omits credentials, times out, limits response size, validates the game/teams, and normalizes only selected box-score fields for the ten featured players. It never writes to ESPN or stores data locally. The browser exposes a read-only `window.DraftroomLive.getState()` snapshot and `subscribe(callback)` for a later presentation layer. The header shows the live game score, period/clock, feed status, update time, and the most recent play. Completed-quarter recaps combine validated per-quarter scores and play signals with explicitly labeled, rule-based team-comp interpretations. A newest-first play-by-play list uses the same validated response and can expand to all loaded plays; player stats remain available only through the harness for now. The feed is unofficial and may change; a future production source should have explicit data rights and keep any API key off GitHub Pages.

## Later presentation work

When a player outside the featured five on either team makes a play, show that player with a League character too. This needs an expanded player mapping and a visible play-by-play layer; keep any champion analogy clearly separate from the live NFL event fact.
