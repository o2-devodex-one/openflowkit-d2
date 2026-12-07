# State
What is done and what is next. Maintainers' plan and logs live in the untracked `docs/` folder.

## Now (2026-12-07): OpenFlowKit D2 (`o2-devodex-one/openflowkit-d2` on `main`)
- Forked from `openflowkit/openflowkit` at `v2.2.0` (`1e87d40c`) with D2-first editor refactoring (`e04355bb`, `e2212d33`) and toolchain updates (`4cc7401b`: Vite 8, ESLint 10 flat config, TS 6, PixiJS 8.23, React 19.3).
- Gate: `npm run verify` (`typecheck`, `lint`, `vitest`, `mcp-server` tests + typecheck, headed `@gate` Playwright). CI: `.github/workflows/quality.yml` (`quality`, 4 headless `e2e` shards → `e2e-report`, `docs`, `docker`).

## Shipped in the D2 editor
- Live two-way D2 sync via `@d2lang/d2` WASM (`src/services/d2/d2Engine.ts`, `src/dsl/d2/`, `V2CodePanel.tsx`): syntax highlighting, autocomplete, line diagnostics, Copy/Download `.d2`, paste D2 onto canvas.
- All 18 official D2 shapes, 4 connector ops (`->`, `<-`, `<->`, `--`), 11 arrowheads (incl. crow's-foot), and D2-native styling (fill patterns, 3D, double-border, multiple, shadow, opacity, text transform).
- D2 Objects (`⇧S`) & toolboxes: SQL Table (`sql_table`), UML Class (`class`), Sequence Diagram (`sequence_diagram`), Grid Diagram (`grid-rows`/`columns`/`gaps`), Container, Text/Markdown/Code/LaTeX, Icons & Image URL.
- Shape Markdown notes (`"""..."""`) and multi-page links (`# Page link: ...`) with live-tracking badges (`V2ShapeBadges.tsx`).
- Copy as D2 & editable D2 URL links (`#/from/dsl?d=...`); PNG/SVG/PDF/JSON & GIF/MP4/WebM/animated SVG exports; `.json`/`.excalidraw`/`.d2` import.

## Retired from the editor UI
- Removed/unmounted: canvas comments & Threads panel, AI assistant (`⌘J`), live MCP/WebMCP bridge UI, Architecture/C4 model panel & tag perspective, GitHub repo map mode (`M`), OpenFlow DSL in code panel, Copy as Mermaid, and non-D2 tools (Emoji, Chart, Frame, Pen, Highlighter, Eraser, Comment).

## Known ceilings (`// ponytail:` in code)
- Whole SVG re-emitted per export; GIF 256 colours ≤ 20 fps; headless layout 1000 shapes / 400 connections.
- Translucent `#rrggbbaa` fills count as opaque for label ink; `V2HomePage` preloads the editor (~1.1 MB) on idle.
- Unmounted upstream modules (`mcp-server/`, `cli/`, `action/`, `docs-site/`, `V2Agent*`, `V2ThreadsPanel`, `/from/github/*`, `/map/github/*`) and residual UI items (`Include comments` in `V2ExportMenu.tsx`, `OpenFlowKit Pro` waitlist in `V2HomeSidebar.tsx`) remain in tree.

## Next
- Decide whether to prune or update inherited upstream modules (`mcp-server/`, `cli/`, `docs-site/`, `V2Agent*`, `V2ThreadsPanel`, legacy routes, and `openflowkit/openflowkit` URLs in `package.json`, `homeStars.ts`, `origin.ts`, `.github/`).
- Add D2-specific README screenshots/GIFs and update `docs-site` inventory/pages + legacy E2E specs to match the D2 editor.
- Verify GitHub Private Vulnerability Reporting and release/deployment targets for `o2-devodex-one/openflowkit-d2`.
