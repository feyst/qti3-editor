# QTI 3 Editor

A word-processor-like editor for QTI 3.0 assessment content. Runs in the browser and as a
desktop app (Tauri 2) on Windows, macOS and Linux.

Status: project skeleton, no editor features yet. Specifications live in
[`docs/specs/`](docs/specs/README.md), decisions in [`docs/besluiten/`](docs/besluiten/)
(both in Dutch).

## Repository layout

| Path                       | Contents                                                                                     |
| -------------------------- | -------------------------------------------------------------------------------------------- |
| `packages/qti-model`       | Typed QTI 3.0 model, parser/serializer, validation, response processing. No UI dependencies. |
| `packages/editor`          | ProseMirror schema, node views and commands (Tiptap 3 on ProseMirror).                       |
| `packages/ui`              | React components, panels and i18n (English source texts).                                    |
| `packages/platform`        | Platform interface (storage, dialogs), no implementation.                                    |
| `packages/preview-citolab` | Preview renderer based on Citolab `qti-components` (GPL-3.0-only).                           |
| `apps/web`                 | Vite + React 19 app, plus the web and Tauri platform implementations.                        |
| `apps/desktop`             | Tauri 2 shell that uses the Tauri build of `apps/web`.                                       |
| `spec/`                    | Official QTI 3.0 sources (fetched, not redistributed) and the coverage matrix.               |
| `licenses/`                | License texts and the NOTICE file shipped with builds.                                       |

## Prerequisites

- Node.js 24 (see `engines` in `package.json`).
- pnpm through Corepack: `corepack enable`. The version is pinned in `packageManager`.
  (Corepack is no longer bundled from Node 25; there, install pnpm with `npm i -g pnpm`.)
- For the desktop app: Rust (stable) via [rustup](https://rustup.rs) and the Tauri system
  dependencies. On Ubuntu/Debian (including WSL):

  ```sh
  sudo apt update
  sudo apt install libwebkit2gtk-4.1-dev build-essential curl wget file libxdo-dev \
    libssl-dev libayatana-appindicator3-dev librsvg2-dev
  # Media playback in the preview, building an AppImage (patchelf) and running one (libfuse2t64):
  sudo apt install gstreamer1.0-plugins-base gstreamer1.0-plugins-good \
    gstreamer1.0-plugins-bad gstreamer1.0-libav patchelf libfuse2t64
  ```

  In WSL the desktop window appears through WSLg. See
  [ADR 0004](docs/besluiten/0004-platformen-en-builds.md) for Windows and macOS.

## Developing

```sh
pnpm install
pnpm dev            # web app on http://localhost:5173
pnpm dev:desktop    # desktop app (Tauri dev window, uses the Tauri build mode of apps/web)
```

Checks:

```sh
pnpm lint           # ESLint, incl. import boundaries and no hardcoded UI texts
pnpm format:check   # Prettier
pnpm typecheck      # TypeScript (strict)
pnpm test           # Vitest unit tests
pnpm exec playwright install chromium webkit   # once (add --with-deps on a fresh machine)
pnpm e2e            # Playwright smoke test in Chromium and WebKit (builds first)
```

Desktop (Rust):

```sh
pnpm --filter @qti3-editor/web build:tauri
cargo check --manifest-path apps/desktop/src-tauri/Cargo.toml
cargo test  --manifest-path apps/desktop/src-tauri/Cargo.toml
pnpm --filter @qti3-editor/desktop tauri build   # local installer for the current OS
```

Installers for Windows, macOS and Linux are built by the `release` workflow in GitHub Actions
(tag `v*` or manual run) and published as a draft release. Builds are not code-signed yet:
see ADR 0004 for what users see on Windows and macOS.

## Conventions

- UI texts always go through i18n keys (`packages/ui/src/i18n/locales/en/*.json`); keys are
  typed, so an unknown key does not compile.
- Web and desktop share one app; the platform implementation is picked at build time through
  the `#platform` alias (`vite build` vs `vite build --mode tauri`).

## License

Source code: [MIT](LICENSE). Distributed builds include GPL-3.0-only components and are
conveyed under GPL-3.0-only as a whole. See [LICENSING.md](LICENSING.md).
