# Licensing

See [ADR 0003](docs/besluiten/0003-licentie.md) for the decision and its reasoning.

- **Source code** in this repository is licensed under the [MIT License](LICENSE). Every
  package carries its own `LICENSE` file.
- **Distributed builds** of the application (the web build in `apps/web/dist*` and the
  desktop installers) include [`@citolab/qti-components`](https://github.com/Citolab/qti-components),
  which is licensed under **GPL-3.0-only**. Those builds are therefore conveyed, as a whole,
  under [GPL-3.0-only](licenses/GPL-3.0.txt). Each build contains `LICENSE.txt` (GPL-3.0),
  `LICENSE-MIT.txt`, `NOTICE.txt` and `THIRD-PARTY-NOTICES.txt`.
- Only `packages/preview-citolab` and `apps/*` may import `@citolab/*`. ESLint enforces this,
  so `packages/qti-model`, `packages/editor`, `packages/ui` and `packages/platform` stay
  usable under MIT on their own.
