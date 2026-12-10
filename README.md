# jflaker.github.io

Personal hub for Jeffrey Flaker, Senior IT Support Engineer in Northwest Arkansas.
Live at https://jflaker.github.io/

One static page that ties together:

- the web resume (https://jflaker.github.io/resume/)
- in-browser tools: crontab builder, systemd timer builder, Secret Santa drawer
- short tech notes
- a generic homelab overview
- "coming soon" teasers for digital guides and a managed IT services practice
- contact links

Plain HTML, CSS and JavaScript. No build step, no trackers, no cookies, no third-party requests
(a Content-Security-Policy meta tag enforces that). Fonts are loaded from the resume site, same origin.
Theme choice is shared with the resume via `localStorage` key `jf-theme`.

The tool logic lives in `tools.js` (pure functions, no DOM) and is adapted from
[WorkStuff](https://github.com/jflaker/WorkStuff): `Linux/CronBuilder`, `Linux/SystemdTimerBuilder`, `SecretSantaWeb`.
Tests: `node test.js`.

Fonts: Inter and Geist Mono, SIL Open Font License (licenses in the resume repo's `fonts/` folder).
