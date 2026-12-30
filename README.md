# plinth

Local-first, client-side image background remover. Zero backend, zero uploads, zero accounts.

## Usage

Requires Node.js `24.22.1` via `nvm` and `pnpm`.

```sh
nvm use          # reads .nvmrc (24.22.1)
pnpm install
pnpm dev
```

Open the dev URL, drop a PNG, JPG, or WebP image (max 15 MB), wait for processing, then download the result as PNG or WebP — transparent or with a solid background fill.

## Privacy

Images are processed entirely in your browser with `@imgly/background-removal`. Files are never uploaded to a server.

## First run

The first removal downloads the model/WASM assets (one-time, cached by your browser). Subsequent images reuse the cache, so processing should start faster.

## Output

Downloads are named `<original-name>-plinth.png` or `<original-name>-plinth.webp`.

## Develop

```sh
pnpm vitest run
pnpm tsc --noEmit
pnpm build
```

<!-- Refresh the deployment from main. -->
