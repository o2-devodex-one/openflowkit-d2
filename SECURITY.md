# Security Policy

## Supported Versions

Security fixes land on the latest `main` branch of this repository. Older commits, forks, and self-hosted deployments that have not pulled the latest fix are not patched separately.

## Reporting a Vulnerability

Please do **not** open a public GitHub issue for a security vulnerability.

Use GitHub's private vulnerability reporting on this repository (**Security** → **Advisories** → **Report a vulnerability**) so maintainers can review it privately. *(Maintainers: confirm GitHub Private Vulnerability Reporting is enabled in repository settings or list your preferred security contact here.)*

When possible, include:

- A short description of the issue
- Impact and affected surface
- Reproduction steps
- Browser/environment details
- Proof-of-concept material if safe to share

## Scope Notes

OpenFlowKit D2 is a browser-first, local-first application. Relevant security areas include:

- Persisted local application data (`IndexedDB` and `localStorage`)
- D2 compilation and WebAssembly execution (`@d2lang/d2` in `src/services/d2/d2Engine.ts`) and CSP headers (`public/_headers`, `nginx/nginx.conf`)
- Imported files (`.json`, `.excalidraw`, `.d2` / text), pasted clipboard data, and exports (PNG, SVG, PDF, JSON, GIF/MP4/WebM/animated SVG)
- Markdown rendering in shape notes and `|md` text blocks
- Encrypted share links, the share Worker (`worker/`), and URL-encoded editable links (`#/from/dsl?d=...`)
- Rendering of bundled third-party icon artwork and externally loaded image URLs
- Self-hosted Docker/nginx configuration (`Dockerfile`, `nginx/nginx.conf`)

> **Note on inherited upstream code:** Upstream components such as `mcp-server/`, `cli/`, legacy `/from/github/*` and `/map/github/*` routes, and the opt-in Docker `/ai-proxy` (`nginx/ai-proxy.sh`, disabled unless `OPENFLOWKIT_AI_UPSTREAM` is set) remain in the tree, though the in-app AI assistant, live MCP bridge UI, comments/Threads, and repo map mode are not mounted in the active D2 editor.

## Data Storage Model

Diagrams and preferences stay in your browser by default. Nothing leaves the browser unless you create an encrypted view-only share link, opt into usage stats or feedback, or load external image URLs.

### Diagram data

Documents live in the browser's **IndexedDB** (`openflowkit-persistence`), with the last good copy kept for crash recovery. UI preferences and Home state are stored in `localStorage` (`openflowkit-v2-*`, `ofk.*`). Data leaves the browser only when you export files, share a link, or copy/download D2 code.

### Share links

- **Editable copy links (`#/from/dsl?d=...`):** Deflate-compress the page's D2 code into the URL query string inside the hash fragment (`src/services/discovery/dslLink.ts`). Nothing is uploaded to a server.
- **View-only share links (`#/s/<id>/<key>`):** Encrypt the document in your browser using AES-GCM with a fresh 256-bit key per link (`src/services/share/shareClient.ts`) and upload only the ciphertext to the configured share service (`VITE_SHARE_ORIGIN`, defaulting to `https://share.openflowkit.com` in `src/services/share/origin.ts`). The decryption key stays in the URL `#` fragment, which browsers do not send to servers. Creating a view-only link uses Cloudflare Turnstile (`challenges.cloudflare.com`), loaded only when creating a link. Delete tokens for links you created are stored in `localStorage` (`ofk-shares`). Details: [share-links.md](docs-site/src/content/docs/share-links.md).

### Usage stats, feedback, and external requests

- **Usage stats & feedback:** Optional basic usage stats can be turned off in **Settings** (`Share usage stats`). Feedback submissions go to the configured `VITE_SHARE_ORIGIN` endpoint (`src/services/share/origin.ts`).
- **Icons & images:** Bundled provider icon packs ship with the app; no request leaves the site when rendering them from the local bundle. Serialized D2 references `https://icons.d2lang.com/...` URLs for catalog icons, and an image inserted by URL (`Image (URL)` or pasted image URL) loads directly from that URL.
- **GitHub star count on Home:** Home (`src/opencanvas/presentation/v2/homeStars.ts`) queries `api.github.com/repos/openflowkit/openflowkit` at most once per day without credentials.
- **CSP:** `public/_headers` and `nginx/nginx.conf` include `'wasm-unsafe-eval'` / `'unsafe-eval'` in `script-src` for WebAssembly execution (`@d2lang/d2`) and restrict `frame-ancestors 'none'` and `object-src 'none'`.

## Response Policy

The maintainers will review reports and aim to:

1. Confirm the issue
2. Assess severity and impacted surfaces
3. Prepare a fix or mitigation
4. Ship the patch on the latest supported `main` branch

Response and remediation timing is best effort and depends on issue severity and maintainer availability.
