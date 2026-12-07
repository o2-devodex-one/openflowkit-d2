<p align="center">
  <img src="public/Logo_openflowkit.svg" width="72" height="72" alt="OpenFlowKit logo">
</p>

<h1 align="center">OpenFlowKit D2</h1>

<p align="center">
  <b>Local-first visual diagramming with live two-way D2 code sync.</b><br>
  Draw on a WebGL canvas or write D2 directly — powered by the official <code>@d2lang/d2</code> WebAssembly engine.<br>
  <sub>A D2-focused fork of <a href="https://github.com/openflowkit/openflowkit">OpenFlowKit</a>.</sub>
</p>

<p align="center">
  <a href="#features">Features</a> &nbsp;·&nbsp;
  <a href="#quick-start">Quick start</a> &nbsp;·&nbsp;
  <a href="#exports-and-sharing">Exports &amp; sharing</a> &nbsp;·&nbsp;
  <a href="#keyboard-shortcuts">Shortcuts</a> &nbsp;·&nbsp;
  <a href="#self-hosting">Self-host</a> &nbsp;·&nbsp;
  <a href="CONTRIBUTING.md">Contributing</a> &nbsp;·&nbsp;
  <a href="SECURITY.md">Security</a> &nbsp;·&nbsp;
  <a href="LICENSE">MIT License</a>
</p>

---

## Features

### 1. Visual canvas with live two-way D2 sync

```d2
# D2 diagram
client -> api: Request
api -> db: Query
db.shape: cylinder
```

Open **Diagram as code** (<kbd>⌥C</kbd> / <kbd>Alt+C</kbd>) to edit D2 alongside the canvas, or paste D2 code straight onto the canvas to compile and draw it.

- **Two-way live sync:** Edits in the code panel compile through `@d2lang/d2` (WASM) to update the PixiJS WebGL canvas; visual edits (moves, styles, connectors, toolboxes) serialize back to clean D2 text.
- **Built-in D2 editor:** Syntax highlighting, autocomplete (`.` or <kbd>Ctrl+Space</kbd>), clickable line diagnostics that jump to errors, **Copy** D2 code, and **Download** `.d2`.
- **Single undo history:** Code syncs and canvas edits participate in the same undo/redo stack.

### 2. All 18 official D2 shapes and special objects

Every tool in the left creation toolbar maps directly to valid D2 syntax:

| Category | What's included |
| --- | --- |
| **Basic & D2 shapes** (`S`) | Square, Rectangle (`R`), Oval (`O`), Circle, Diamond, Parallelogram, Hexagon, Cylinder, Queue, Package, Step, Callout, Stored data, Person, C4 Person, Page, Document, Cloud |
| **D2 Objects** (`⇧S`) | **SQL Table** (`sql_table` with columns, types, `PK`/`FK`/`UNQ`/`NULL`), **UML Class** (`class` with `+`/`-`/`#` fields & methods), **Sequence Diagram** (`sequence_diagram` with actors & solid/dashed messages), **Grid Diagram** (`grid-rows`, `grid-columns`, gaps, fill order, add cell), and **Container** (`⌥⌘G`) |
| **Text & Code** (`T`) | Plain text, Markdown (`\|md`), Code blocks (`ts`, `js`, `go`, `py`, `sql`, `json`, `yaml`, `bash`, `html`, `css`, `rust`, `java`), and LaTeX (`\|tex`) |
| **Icons & Images** (`I`) | Bundled provider icon picker (serialized to `icons.d2lang.com` URLs), `Image (URL)` toolbox, plus drag-and-drop or clipboard paste of PNG, JPEG, SVG, WebP, or GIF images |

Context-sensitive toolboxes in the selection bar let you edit SQL columns, UML members, sequence actors/messages, grid layout, text/code blocks, and image dimensions visually without leaving the canvas.

### 3. D2-native styling, connections, notes, and page links

- **Shape styling:** Pastel and Solid palettes plus a custom color picker, fill patterns (`none`, `dots`, `lines`, `grain`), border radius (`0–20 px`), opacity, effects (`shadow`, `3d` on rectangle/square/hexagon, `multiple`), outline width (`0–15 px`), dash (`0–10`), double border, and typography (font family, `8–100 px`, bold/italic/underline, text transform).
- **Connections (`A`):** Four D2 operators (`->`, `<-`, `<->`, `--`), 11 arrowhead shapes including crow's-foot cardinality (`cf-one`, `cf-one-required`, `cf-many`, `cf-many-required`) with filled/outline modes and source/target labels, line width/dash/opacity/corners, animated strokes, direction reversal, and label styling.
- **Shape Markdown notes:** Attach rich Markdown notes to any shape (preview & edit modes). Serialized as D2 block comments (`"""..."""`).
- **Multi-page links:** Link a shape to another page (or create & link a new page) and jump directly between pages. Serialized as `# Page link: <name>`.
- **Live-tracking badges:** Clickable note and page-link badges sit on the top-right corner of shapes and track live during drag and resize.

### 4. Local-first workspace

- **Multi-page documents & layers:** Manage pages from the top bar and inspect/reorder/lock/hide objects in the Layers panel (<kbd>L</kbd> / <kbd>⇧L</kbd>).
- **Canvas controls:** Find on canvas (<kbd>⌘F</kbd>), align/distribute/flip/reorder/group, dot grid and snap-to-grid (hold <kbd>⌘</kbd> / <kbd>Ctrl</kbd> to bypass), Light/Dark/System themes, and Comfortable/Compact interface density.
- **Home library:** Recents, Starred, Templates, Archive, search (`/`), command palette (<kbd>⌘K</kbd>), and one-click **Download all diagrams** JSON backup.
- **Browser persistence:** Saved automatically in IndexedDB (`openflowkit-persistence`) with crash recovery and cross-tab conflict detection.

## Exports and sharing

| Action | Details |
| --- | --- |
| **PNG** | `1×` or `2×` scale; Light, Dark, or Print theme; Canvas or Transparent background; download or **Copy PNG** |
| **SVG & PDF** | Vector SVG (Light/Dark/Print, Canvas/Transparent) and browser print dialog for PDF |
| **D2 source** | **Copy as D2** from the Export popover, or **Copy** / **Download `.d2`** from the code panel |
| **JSON** | Whole multi-page document (`.json`) |
| **Animation** | **Animate this page** exports animated SVG, GIF, MP4, or WebM in the browser |
| **Editable share link** | Compresses the page's D2 source into `#/from/dsl?d=...` inside the URL — nothing is uploaded |
| **View-only share link** | Available when a share backend (`VITE_SHARE_ORIGIN`) is configured: AES-GCM (256-bit) encrypted in the browser with the key in the `#` fragment |

**Supported file imports:** Open or drag-and-drop `.json` (OpenFlowKit documents and backups), `.excalidraw` files, or `.d2` / text source files.

## Quick start

Requires **Node.js 22.22+** and **git**:

```bash
git clone https://github.com/o2-devodex-one/openflowkit-d2.git
cd openflowkit-d2
npm install
npm run dev      # http://localhost:3000
```

Run the checks and production build:

```bash
npm run typecheck
npm run lint
npm test -- --run
npm run build
```

See [CONTRIBUTING.md](CONTRIBUTING.md) for Playwright browser tests (`npm run verify`, `npm run e2e:headed`, `npm run e2e:ci`) and contributor guidelines.

## Self-hosting

Build and run the Docker image (static build served by nginx on port `3045` with security and CSP headers):

```bash
docker build -t openflowkit-d2 .
docker run --rm -p 3045:3045 openflowkit-d2   # http://localhost:3045
```

## Keyboard shortcuts

Press <kbd>?</kbd> anywhere in the editor or Home to open the full cheatsheet.

<details>
<summary><b>Common editor shortcuts</b> (on Windows/Linux, <kbd>Ctrl</kbd> and <kbd>Alt</kbd> replace <kbd>⌘</kbd> and <kbd>⌥</kbd>)</summary>

| Key | Action |
| --- | --- |
| <kbd>V</kbd> · <kbd>H</kbd> | Select · Hand |
| <kbd>R</kbd> · <kbd>O</kbd> · <kbd>S</kbd> | Rectangle · Oval · D2 Shapes |
| <kbd>A</kbd> · <kbd>T</kbd> · <kbd>I</kbd> · <kbd>⇧S</kbd> | Connector · Text & Code · Icons · D2 Objects |
| <kbd>⌥C</kbd> | Toggle Diagram as code panel |
| <kbd>L</kbd> / <kbd>⇧L</kbd> | Toggle Layers panel |
| <kbd>⌘F</kbd> | Find on canvas |
| <kbd>⇧1</kbd> · <kbd>⇧2</kbd> · <kbd>⇧0</kbd> | Zoom to fit · Zoom to selection · Zoom to 100% |
| <kbd>⌘G</kbd> · <kbd>⇧⌘G</kbd> · <kbd>⌥⌘G</kbd> | Group · Ungroup · Wrap in a container |
| <kbd>⌘D</kbd> · <kbd>⌘L</kbd> | Duplicate · Lock / unlock |
| <kbd>Enter</kbd> / <kbd>F2</kbd> | Edit selected label |
| <kbd>?</kbd> | Keyboard shortcuts dialog |

</details>

## Architecture and repository layout

Domain and DSL modules (`src/opencanvas/domain/`, `src/dsl/`) are pure TypeScript with no React, Pixi, or DOM dependencies (enforced by ESLint). The editor renders via PixiJS 8 (`src/opencanvas/infrastructure/pixi/`), compiles D2 via `@d2lang/d2` (`src/services/d2/d2Engine.ts`), and keeps presentation components under `src/opencanvas/presentation/v2/`. See [ARCHITECTURE.md](ARCHITECTURE.md) for the broader architecture overview.

<details>
<summary><b>Repository layout</b></summary>

| Path | What |
| --- | --- |
| `src/dsl/d2/` | D2 catalog, AST mapper, parser (`parseD2ToPage.ts`), serializer (`serializePageToD2.ts`), syntax tokenizer (`highlightD2.ts`) |
| `src/services/d2/` | `@d2lang/d2` WebAssembly engine wrapper (`d2Engine.ts`) |
| `src/opencanvas/` | Document model, commands, D2 special/grid/sequence node models, PixiJS renderer, exporters, and React v2 UI |
| `e2e/` | Playwright browser test suite (including `e2e/d2-features.spec.ts`) |
| `nginx/` | Nginx configuration and container entrypoint for self-hosting |
| `worker/` | Cloudflare Worker for encrypted share links |
| `src/dsl/`, `mcp-server/`, `cli/`, `action/`, `plugin/`, `skills/`, `docs-site/`, `stats/` | Inherited from upstream OpenFlowKit (see [STATE.md](STATE.md) for fork status) |

</details>

## Privacy

Diagrams are stored locally in your browser's IndexedDB (`openflowkit-persistence`) with no account required. Basic usage stats can be toggled off in **Settings**. See [SECURITY.md](SECURITY.md) for the full storage and network request breakdown.

## Contributing and project state

- [CONTRIBUTING.md](CONTRIBUTING.md) — setup, test commands, code rules, and how to extend D2 support
- [STATE.md](STATE.md) — current fork status, known ceilings, and next steps
- [CHANGELOG.md](CHANGELOG.md) — upstream release history
- [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) — community guidelines
- [SECURITY.md](SECURITY.md) — supported versions, security model, and vulnerability reporting
- [LICENSE](LICENSE) — MIT License
