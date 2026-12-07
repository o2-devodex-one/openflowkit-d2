# Contributing to OpenFlowKit D2

Thanks for helping. Bug reports, ideas, docs fixes, and code are all welcome.

- **A bug:** open a GitHub issue with the smallest D2 snippet or reproduction steps that trigger it.
- **An idea or change:** open an issue to discuss what you plan to change before sending a large PR.
- **A security problem:** report it privately, as [SECURITY.md](SECURITY.md) describes — not in a public issue.
- **Community expectations:** follow [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).

## Set up

You need Node **22.22+** and git. Everything else is in `package.json`.

```bash
git clone https://github.com/o2-devodex-one/openflowkit-d2.git
cd openflowkit-d2
npm install                       # also installs the pre-commit hook (husky + lint-staged)
npx playwright install chromium   # once, for the browser tests
npm run dev                       # http://localhost:3000
```

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Vite dev server on port 3000 |
| `npm run typecheck` | `tsc -b --pretty false` |
| `npm run lint` | ESLint 10 flat config (`eslint.config.js`), zero warnings allowed |
| `npm test -- --run` | Vitest unit and golden tests once (`npm test` watches) |
| `npm --prefix mcp-server run test:run` | Inherited `mcp-server/` tests (builds the agent bundle first) |
| `npm run verify` | Merge gate: `typecheck`, `lint`, unit tests, `mcp-server` tests + typecheck, and `@gate` Playwright specs in a **headed** browser |
| `npm run e2e:headed` | Full Playwright suite in a visible browser on your GPU, including `@local` GPU specs |
| `npm run e2e:ci` | Playwright suite headless with software WebGL (SwiftShader) for machines without a GPU or display; sets `CI=1` and skips `@local` specs |
| `npm run build` | Production build into `dist/` (`npm run build:ci` also checks bundle budgets) |

Notes:

- The canvas uses WebGL. Headless Chromium has no GPU unless SwiftShader is enabled (only `e2e:ci` turns it on), so plain `npm run e2e` fails canvas specs with `"no empty point"`.
- `npm run verify` opens a real browser window and needs a display. Without one, run `typecheck`, `lint`, `npm test -- --run`, `npm --prefix mcp-server run test:run`, `tsc --noEmit -p mcp-server`, and `npm run e2e:ci -- --grep @gate`, and note that in your PR.
- Playwright starts its own dev server on port `4173` and a stub server on `4399`. Free those ports first. Run one spec on its own with `npx playwright test e2e/d2-features.spec.ts --headed`.
- Any uncaught page error fails a Playwright test (enforced by `e2e/test.ts` and ESLint).

CI (`.github/workflows/quality.yml`) runs lint, unit tests, production build + bundle check, `mcp-server` checks, four headless Playwright shards, `docs-site` build, and the Docker image check on pushes and pull requests.

## Pull requests

1. Fork, branch from `main`, and open the PR against `main`.
2. Keep one change per PR. Explain what changed and why, and link the issue.
3. A bug fix starts with a test that fails without the fix. New domain or D2 logic gets a unit test beside it (`foo.ts` → `foo.test.ts`). A UI change adds a Playwright check in `e2e/`.
4. Run `npm run verify` (or the headless equivalent) and paste the result in the PR. For UI changes, include screenshots in light and dark mode.
5. Commit messages follow conventional style: `fix(d2): preserve grid gap on round-trip serialization`.

The [PR template](.github/pull_request_template.md) lists the full checklist.

## Releases and versions

Version metadata lives in `package.json` (`2.2.0`), with upstream release history in [CHANGELOG.md](CHANGELOG.md). Look at `.github/workflows/release.yml` before tagging (`vX.Y.Z` or `mcp-vX.Y.Z`), as the tag workflow checks package versions and changelog headings.

## Code rules

See [AGENTS.md](AGENTS.md#code-rules) and `eslint.config.js` for the enforced rules:

- **Domain and DSL stay pure.** `src/opencanvas/domain` and `src/dsl` are pure TypeScript: no React, Pixi, Zustand, DOM, or presentation/infrastructure/application imports (enforced by ESLint). Presentation (`src/opencanvas/presentation`) stays thin.
- **One undo step per user intent.** Edits go through commands with exact inverses (`src/opencanvas/domain/commands`).
- **Heavy work runs off the main thread.** ELK layout and video export run in workers; D2 compilation runs through `@d2lang/d2` (`src/services/d2/d2Engine.ts`).
- **File size cap.** Source files under `src/` and `mcp-server/src/` (excluding tests and `.d.ts`) are capped at 500 lines by ESLint (`max-lines`).
- **Every action has a key**, listed in `src/opencanvas/presentation/v2/v2Shortcuts.ts`.
- **Shortest thing that works.** No new dependency without a one-line reason in the PR. No flags or "for later" code. Delete dead code you find.
- **Deliberate shortcuts are marked** `// ponytail: <ceiling> — <upgrade path>`.
- **Keep new components small.** Split along the layers in [ARCHITECTURE.md](ARCHITECTURE.md).
- **Avoid `any`.** ESLint warns on `any`; if unavoidable, add a comment explaining why.

### Storage keys

Documents live in IndexedDB (`openflowkit-persistence`). Settings and UI state use `openflowkit-v2-*` and `ofk.*` `localStorage` keys (`ofk-shares` stores share delete tokens). **Do not rename a store or key** without a migration that reads the old one, or users will lose saved data.

## Common changes

New to the codebase? Read [ARCHITECTURE.md](ARCHITECTURE.md) first for the scene-document and PixiJS pipeline.

### Add or extend a D2 feature

1. Add catalog types/helpers in `src/dsl/d2/d2Catalog.ts` and AST/statement handling in `src/dsl/d2/d2AstMapper.ts`, `d2StatementReader.ts`, `parseD2ToPage.ts`, `serializePageToD2.ts`, `d2SerializeHelpers.ts`, and `highlightD2.ts`.
2. Add or update domain node commands/models in `src/opencanvas/domain/nodes/` (such as `d2SpecialNodes.ts`, `d2GridNodes.ts`, `d2SequenceNodes.ts`, `nodeMetadata.ts`) and wire rendering/SVG export in `src/opencanvas/infrastructure/pixi/` and `src/opencanvas/infrastructure/export/`.
3. Expose toolbar or context-bar UI in `src/opencanvas/presentation/v2/` (`v2ToolCatalog.ts`, `V2D2SpecialToolboxes.tsx`, `V2D2ContainerToolboxes.tsx`, `V2NodeStyle.tsx`, `V2ConnectorStyle.tsx`, `V2CodePanel.tsx`).
4. Add unit tests alongside your modules (`src/dsl/d2/d2Codec.test.ts`, `src/opencanvas/domain/nodes/d2SpecialNodes.test.ts`, `src/services/d2/d2Engine.test.ts`) and browser coverage in `e2e/d2-features.spec.ts`.

### Add an icon

1. Put the SVG in `assets/third-party-icons/<provider>/processed/<Category>/<name>.svg` and record its source and licence in that provider's `SOURCE.md`. Its id becomes `<provider>/<category>-<name>` (for example `developer/monitoring-sentry`).
2. Run `node scripts/gen-icon-manifest.mjs` to regenerate `src/services/shapeLibrary/providerIconManifest.ts`.
3. Check: `npx vitest run src/services/shapeLibrary`.

### Inherited OpenFlow DSL families (`src/dsl/families/`)

The v2 editor UI now uses D2 exclusively (`src/dsl/d2/`), while `src/dsl/families/` and `mcp-server/` remain in the repository from upstream OpenFlowKit. If modifying a legacy OpenFlow DSL family (`src/dsl/ast.ts`, `src/dsl/families/types.ts`, `src/dsl/families/index.ts`, `src/dsl/roundTrip.test.ts`, `src/dsl/grammar.md`), check `docs-site` (`npm run generate:dsl -w docs-site`) and `mcp-server` (`npm --prefix mcp-server run build:grammar`).
