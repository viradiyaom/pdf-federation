# PDF Tools: micro-frontends with Native Federation

**The main goal of this project is to learn and show module federation the way large companies (MNCs) structure big frontends:** one host application, and several independent micro-frontends that are built, served and deployed separately, then joined in the browser at runtime. It uses Native Federation, which brings the Module Federation model to Angular's esbuild-based builder using standard import maps.

PDF tools are the example domain. Each tool is a self-contained feature, so it maps naturally to "one team, one app". The UI is modelled on iLovePDF. Everything runs in the browser: files are never uploaded and there is no backend.

**Stack:** Angular 21, [Native Federation](https://www.npmjs.com/package/@angular-architects/native-federation), TypeScript, Tailwind CSS 4, pdf-lib, pdf.js, JSZip, Vitest.

> **Before publishing:** this project is not affiliated with iLovePDF, but it uses their name, logo, styling and links. Replace the branding before putting it on a public address.

## Contents

- [Why micro-frontends](#why-micro-frontends)
- [Architecture](#architecture)
- [Screenshots](#screenshots)
- [Features](#features)
- [Getting started](#getting-started)
- [Build and test](#build-and-test)
- [Deploying](#deploying)
- [Adding a new micro-frontend](#adding-a-new-micro-frontend)
- [Project structure](#project-structure)
- [Compared with a large company setup](#compared-with-a-large-company-setup)

## Why micro-frontends

In a large organisation, many teams work on one product. With a single frontend app, they share one build and one release: a slow or broken change from one team holds up everyone. Micro-frontends split the app along feature lines:

| Benefit              | How it shows up here                                                |
| -------------------- | ------------------------------------------------------------------- |
| Team ownership       | Each tool lives in its own project folder                           |
| Independent releases | A remote can be rebuilt and redeployed without rebuilding the shell |
| Failure isolation    | If a remote is down, only its page is unavailable                   |
| Load on demand       | A tool's code is downloaded only when someone opens it              |

The cost is more moving parts: several servers, shared dependency versions to keep in step, and cross-origin hosting. For an app this small a single project would be simpler; the split is here to practise the architecture.

## Architecture

```mermaid
flowchart LR
    B[Browser] --> S["Shell (host) app-1 :4200<br/>header, home page, routing"]
    S -. reads .-> M[federation.manifest.json]
    S -->|/merge_pdf| R1["mfe1 :4201<br/>./Merge"]
    S -->|/split_pdf| R2["mfe2 :4202<br/>./Split"]
    S -->|/compress_pdf| R3["mfe3 :4203<br/>./Compress"]
    S -->|/pdf_to_word| R4["mfe4 :4204<br/>./PdfToWord"]
```

### How a tool loads

1. The shell starts and calls `initFederation('federation.manifest.json')` (`src/main.ts`). The manifest lists the URL of every remote.
2. The user opens a route such as `/merge_pdf`.
3. The router calls `loadRemoteModule('mfe1', './Merge')` (`src/app/app.routes.ts`).
4. The browser downloads that component from the remote and renders it inside the shell.
5. If the download fails, the shell shows "This tool is unavailable right now" and the rest keeps working.

### Rules the apps follow

- **The contract is small.** A remote exposes one component (`exposes` in its `federation.config.js`). The shell knows only the remote name, the exposed name and the exported class.
- **URLs are runtime configuration.** Moving a remote means editing the manifest, not rebuilding the shell.
- **Dependencies are shared.** Angular and other packages are `singleton` and `strictVersion`, so the page does not load two copies of Angular. Upgrade them together. (`jszip` is the exception: each app bundles it.)
- **The shell owns the page.** Global styles and providers come from the shell. A remote's `app.config.ts` and `styles.css` apply only when it runs on its own.
- **Remotes run standalone**, so one can be developed at its own port without the shell.

## Screenshots

![Home page with the four tools](docs/screenshots/home.png)

| Merge PDF                                                   | Split PDF                                                  | Compress PDF                                                       |
| ----------------------------------------------------------- | ---------------------------------------------------------- | ------------------------------------------------------------------ |
| ![Merge PDF: reorder files](docs/screenshots/merge-pdf.png) | ![Split PDF: fixed ranges](docs/screenshots/split-pdf.png) | ![Compress PDF: choose a level](docs/screenshots/compress-pdf.png) |

## Features

| Tool        | Route           | App  | What it does                                                          |
| ----------- | --------------- | ---- | --------------------------------------------------------------------- |
| Merge PDF   | `/merge_pdf`    | mfe1 | Combine files; drag to reorder or sort by name                        |
| Split PDF   | `/split_pdf`    | mfe2 | Custom or fixed ranges, or single pages. One PDF, or a ZIP if several |
| Compress    | `/compress_pdf` | mfe3 | Three levels. Re-encodes JPEG images; text stays selectable           |
| PDF to Word | `/pdf_to_word`  | mfe4 | Selectable text to `.docx`, with page breaks                          |

All tools accept files by picker or drag and drop.

### Limitations

- Password-protected PDFs are rejected.
- Compress only shrinks JPEG images. Text-only PDFs, and PDFs whose images use other formats, get little or no saving.
- PDF to Word keeps text only: no images, tables, fonts or layout. Scanned PDFs need OCR, which is not available.
- Split by file size and "Smart" ranges are shown but disabled.
- Very large files are processed on the main thread and can freeze the tab.
- Login, Sign up and the other company links in the header are placeholders.

## Getting started

You need Node.js (tested with 24) and npm, on macOS or Linux.

```bash
npm install
npm start        # all five apps; Ctrl+C stops them
```

Open <http://localhost:4200>.

To work on one tool, run the shell and that remote in separate terminals:

```bash
npx ng serve app-1   # shell, port 4200
npx ng serve mfe1    # remote, port 4201 (mfe2 to mfe4 use 4202 to 4204)
```

To open the app from another device on your network, replace `localhost` in `public/federation.manifest.json` with your machine's IP.

## Build and test

```bash
npm run build        # production build of all five apps into dist/
npm test             # unit tests for all five apps
npx ng build mfe2    # build one app
npx ng test mfe2     # one app, in watch mode
```

The build warns that the initial bundle is over the 500 kB budget (about 565 kB), mostly the global stylesheet.

## Deploying

1. `npm run build`.
2. Host each `dist/<app>/browser/` folder as a static site.
3. In the shell's `federation.manifest.json`, point each remote at its public `remoteEntry.json` URL.
4. On the remotes, allow cross-origin requests from the shell (`Access-Control-Allow-Origin`).
5. On the shell, serve `index.html` for unknown paths, so links such as `/merge_pdf` work on reload.
6. Do not cache `remoteEntry.json` or `federation.manifest.json` for long. Other build files have hashed names.

If a remote is down, its page shows "This tool is unavailable right now" and the rest keeps working.

## Adding a new micro-frontend

1. Create the app and set it up as a remote:

   ```bash
   npx ng generate application mfe5
   npx ng generate @angular-architects/native-federation:init --project mfe5 --port 4205 --type remote
   ```

2. Expose your component in `projects/mfe5/federation.config.js`, and add `'jszip'` to `skip`.
3. Add its `remoteEntry.json` URL to `public/federation.manifest.json`.
4. Add a `tool(...)` route in `src/app/app.routes.ts`.
5. In `angular.json`, set the new `test` target's `buildTarget` to `mfe5:esbuild:development`.
6. Add `mfe5` to the `start`, `build` and `test` scripts in `package.json`.

## Project structure

```text
.
├── src/                     # Shell (host) app: header, home page, routing
│   └── app/pages/
├── projects/
│   ├── mfe1/src/app/merge/
│   ├── mfe2/src/app/split/
│   ├── mfe3/src/app/compress/
│   ├── mfe4/src/app/pdf-to-word/
│   └── shared/              # File picking and drop, upload, layout, done screen, PDF helpers
├── docs/screenshots/        # Images used in this README
├── public/                  # Shell assets and federation manifest
├── angular.json             # Workspace config for all five apps
└── federation.config.js     # Shell federation config (each remote has its own)
```

Code in `projects/shared/` is imported by relative path, so each remote compiles in its own copy. A change there needs every remote that uses it to be rebuilt.

## Compared with a large company setup

This repository covers the runtime architecture. A production organisation would usually add:

| Here                                | Typical at scale                                                    |
| ----------------------------------- | ------------------------------------------------------------------- |
| One repository, one `package.json`  | Monorepo tooling (such as Nx) or a repository per team              |
| `shared/` imported by relative path | A versioned design system and shared libraries                      |
| Builds run by hand                  | A CI/CD pipeline per micro-frontend                                 |
| One manifest with `localhost` URLs  | A manifest per environment (dev, staging, production)               |
| Errors logged to the console        | Central monitoring and logging                                      |
| No login                            | Single sign-on handled by the shell                                 |
| Unit tests                          | Also contract tests between shell and remotes, and end-to-end tests |
