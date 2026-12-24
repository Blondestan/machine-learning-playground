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
- `src/playground.ts` connects everything. All fixed text is in `index.html`, seasonal text in `src/words.ts`.
- `src/store`: the page's side of the store. `worker`: the store itself, one Durable Object with SQLite.
- `src/limits.ts`: limits that the page and the store share.

## Rules

- Season months, fonts and palettes match the personal page (`Blondestan/Blondestan.github.io`) and the tic-tac-toe game. Project names never mention the season.
- To add a lesson, add a name in `LESSONS`, a view, and its parts in `index.html`. Don't draw outside `Figure`.
- Statistics use only visitors' numbers, or only the example crowd. Never mix them.
- Anomalies are judged by earlier days only.
- Never save names, addresses, exact times or anything else about a visitor. If that changes, change "What is saved about me?" in `index.html` too. Saving always asks first and shows that text.
- Treat address options and answers from the store as hostile. Never parse HTML.
- Keep the content security policy in `vite.config.ts` strict. `VITE_STORE_URL` in `.env.production` is the only other host.
- Every bug fix comes with a test that fails without it. Don't duplicate code.
- Pin GitHub Actions to commit hashes. Use small commits with clear messages. No secrets are needed: Cloudflare builds the store from the `live-store` branch, which only CI moves.
