# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

Angular 21 workspace, npm. Run `npm install` first if `node_modules` is missing.

```bash
npm start                      # all five dev servers (4200 shell, 4201..4204 remotes)
npm run build                  # production build of all apps into dist/
npm test                       # all unit tests (Vitest)
npx ng serve <project>         # app-1 or mfe1..mfe4
npx ng test <project> --watch=false --include='**/home.spec.ts'   # single spec file
npx prettier --write <files>   # no linter is configured
```

Dev servers, builds and tests share `dist/` and `.angular/`. Building while dev servers run can break them until restarted.

Each app needs its own `ng serve` process. A shell tool route only works while its remote is running.

## Architecture

A client-side clone of the iLovePDF site, split into micro-frontends with `@angular-architects/native-federation`.

| Project | Path             | Port | Exposes       | Shell route     |
| ------- | ---------------- | ---- | ------------- | --------------- |
| app-1   | `src/`           | 4200 | (host)        | `/`             |
| mfe1    | `projects/mfe1/` | 4201 | `./Merge`     | `/merge_pdf`    |
| mfe2    | `projects/mfe2/` | 4202 | `./Split`     | `/split_pdf`    |
| mfe3    | `projects/mfe3/` | 4203 | `./Compress`  | `/compress_pdf` |
| mfe4    | `projects/mfe4/` | 4204 | `./PdfToWord` | `/pdf_to_word`  |

- **Wiring a remote** takes four places: `exposes` in `projects/<mfe>/federation.config.js`, `public/federation.manifest.json`, `loadRemoteModule` in `src/app/app.routes.ts`, and the project entry in `angular.json`.
- **The manifest points at `localhost`**; dev servers bind `0.0.0.0`. LAN or production use needs other URLs there.
- **`jszip` is skipped from sharing** in every `federation.config.js` because its CommonJS build fails as a shared external. Keep it that way.
- **Tests need `buildTarget: <project>:esbuild:development`** (set in `angular.json`); the federation `build` target breaks the test builder.
- **Bootstrap is split:** `main.ts` calls `initFederation()` and only then imports `bootstrap.ts`. Keep Angular bootstrap code out of `main.ts`.
- **Shared dependencies** are singletons with `strictVersion` in every `federation.config.js`.
- **In `angular.json`**, `build` and `serve` are federation wrappers. The real Angular options (assets, styles, budgets, port) are under the `esbuild` and `serve-original` targets.
- **Remotes run standalone** with their own `App` and routes, but the shell loads only the exposed component. Providers in a remote's `app.config.ts` do not apply inside the shell.

Code shared between remotes lives in `projects/shared/` and is imported by relative path, so each remote bundles its own copy.

## Styling

Tailwind 4 is set up through PostCSS, but the markup mostly uses the original site's class names (`tool__*`, `uploader__*`) from the large `src/styles.css` (about 750 KB). Every remote's `styles.css` imports that file. It is wrapped in `@layer vendor` so Tailwind utilities win; the `@layer` order line must stay above `@import 'tailwindcss'`. Do not read it whole; grep it.

The copied CSS still collides with some utility names and elements (for example `.block` adds large padding, and number inputs get their own `flex` and `top`). Check new screens in a browser.

## Tools

Each tool has a `step` signal (`select`, `upload`, an options screen, `process`, `done`) and works entirely in the browser. `projects/shared/` holds the common screens (`file-select`, `upload-progress`, `tool-layout`, `done-screen`), window-wide drag and drop, file loading and download helpers, and the pdf.js helpers.

- `compress-pdf.ts` re-encodes only plain RGB or grey JPEG images and returns the original if the result is not smaller.
- `docx.ts` builds a minimal `.docx` from extracted text; there is no layout reconstruction.
- pdf.js runs on the main thread (the worker module is imported directly), which avoids worker URLs across federated origins.
