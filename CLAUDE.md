# Machine learning playground

A static Three.js and TypeScript page on GitHub Pages, plus a small store on Cloudflare Workers. Dave's personal page lists it automatically.

## Commands

- `npm run dev`, `npm run dev:store`, `npm run build`, `npm run lint`, `npm test`, `npm run test:tools`, `npm run test:e2e`
- `npm run generate` after changing `tools/generate_layouts.py` or `tools/generate_example.py`. Commit the JSON, because CI compares it.
- If Playwright's own browser is missing, set `CHROMIUM_PATH` to an installed Chromium.

## Structure

- `src/ml`: pure maths. No units, page or network.
- `src/lessons`: `lessons.ts` turns numbers into a `View` (figure, result, readout). `figure.ts` describes a picture in real units.
- `src/ui/field.ts`: what can draw a figure. `src/world/world.ts` does it in 3D, `src/ui/flat-field.ts` as a plain chart.
- `src/daylight.ts` works out the light from the clock, without asking for a location. `src/world/lighting.ts` holds the colours of dusk and night; by day they are exactly those of the season. `src/world/lamps.ts` bakes the light of every glowing part into the scenery when it first gets dark. `src/world/night.ts` holds what lights up. The field, its numbers and the player use `fieldMaterial`, which stays bright enough to read.
- `src/playground.ts` connects everything. All fixed text is in `index.html`, seasonal text in `src/words.ts`.
- `src/store`: the page's side of the store. `worker`: the store itself, one Durable Object with SQLite.
- `src/limits.ts`: limits that the page and the store share.

## Rules for this project

- Season months, daylight, night colours, fonts and palettes match the personal page (`Blondestan/Blondestan.github.io`) and the tic-tac-toe game.
- To add a lesson, add a name in `LESSONS`, a view, and its parts in `index.html`. Don't draw outside `Figure`.
- Statistics use only visitors' numbers, or only the example crowd. Never mix them.
- Anomalies are judged by earlier days only.
- Never save names, addresses, exact times or anything else about a visitor. If that changes, change "What is saved about me?" in `index.html` too. Saving always asks first and shows that text.
- Treat address options and answers from the store as hostile. Never parse HTML.
- Keep the content security policy in `vite.config.ts` strict. `VITE_STORE_URL` in `.env.production` is the only other host.
- Publishing needs no secrets: Cloudflare builds the store from the `live-store` branch, which only CI moves.

## Dave's standing rules

The same in all four repositories. Change them together.

- One look: the season picks the scenery, the scroll and the colours. New projects get names without a season.
- Every feature gets tests, and every bug fix a test that fails without it. All of them run in CI.
- Check every change for security problems. Never commit private details such as a phone number, a home or email address, or a key.
- Before publishing a larger change, have separate agents review the code, try to break it and judge the design.
- Every push to `main` is tested and then goes live. Never skip a failing check. Pin GitHub Actions to a commit and give each job only the permissions it needs.
- Don't duplicate code. Keep it clean, and keep pages fast on a phone.
- Save cost: Python scripts for whatever can be generated, small models for simple work.
- Small commits with short messages in the imperative.
- Dave's copy is in `D:\Programiranje\machine-learning-playground`. Bring it up to date after publishing; don't ask Dave to pull.
- Keep this file short and true. Update it in the commit that changes what it describes.
