# ExplodingKonjac's personal site

A source-only pnpm workspace. Components build independently; GitHub Actions assembles and deploys one complete GitHub Pages artifact.

| Package                 | Source                           | Public route            |
| ----------------------- | -------------------------------- | ----------------------- |
| `@site/home`            | `components/home`                | `/`                     |
| `@site/blog`            | `components/blog`                | `/blog/`                |
| `@site/maimai-renderer` | `components/app/maimai-renderer` | `/app/maimai-renderer/` |

## Getting started

Use Node.js 24 (the exact version is in `.node-version`) and pnpm 12.9.1 (pinned in `package.json`). Install pnpm using the [official instructions](https://pnpm.io/installation), or `npm install --global pnpm@12.9.1`.

```sh
pnpm install --frozen-lockfile
pnpm dev                             # Dev servers with hot reload on http://127.0.0.1:4173
pnpm dev --port 5180                  # Choose a different port
```

`pnpm dev` starts each component's native Astro/Vite dev server and multiplexes them through one port: the homepage at `http://127.0.0.1:4173/`, the blog at `http://blog.localhost:4173/blog/`, and the app at `http://app.localhost:4173/app/maimai-renderer/`. Links between components redirect to the owning host automatically. Edits hot-reload in the browser; Markdown, content collections, styles and templates refresh without restarting the command. Drafts are visible in development with a badge, but stay out of production indexes, feeds and sitemaps.

`pnpm dev:static` builds and assembles the production snapshot, then serves it on one origin. Use it to check routing, drafts and generated artifacts exactly as they ship.

```sh
pnpm check                 # Formatting, package checks, unit tests
pnpm build                 # All builds → _site/
pnpm verify                # Output links, anchors, assets and publishing artifacts
pnpm preview               # http://127.0.0.1:4173, ordinary static routing
pnpm exec playwright install chromium
pnpm test:browser          # Production snapshot navigation and app behavior
```

`pnpm format` formats maintained source. The existing app's HTML is excluded to preserve its byte-for-byte migration.

## Writing and extending

- [Configure blog appearance](docs/blog-appearance.md): wallpaper sources, themes, glass surfaces, and motion.
- [Write a post](docs/authoring.md): metadata, math, directives, illustrations and drafts.
- [Add a component](docs/components.md): package contract, registry and routing.
- [Architecture](docs/architecture.md): stack decisions and source-only policy.
- [Deployment and maintenance](docs/maintenance.md): Pages setup, verification and rollback.

Edit `components/blog/src/config/site.ts` for the blog's origin, base path, name, and description. Its `blogUrl()` and `absoluteUrl()` helpers keep navigation, feeds, and canonical URLs consistent. Blog appearance remains in `components/blog/src/config/appearance.ts`.

The blog's `github` setting controls its external profile button. The About profile is available at `/blog/about/`; its replaceable placeholder data lives in `components/blog/src/config/about.ts`. Search is available at `/blog/search/` and indexes titles, summaries, and post contents during the build. Fixed interface text is translated in `components/blog/src/config/i18n.ts`; the language button switches between English and Simplified Chinese without translating posts or tags.

The homepage owns its identity and project links in `components/home/site.mjs`; its introduction lives in `components/home/index.html`. Deployment entries live in `scripts/components.mjs`. Changing blog metadata does not change the homepage or other apps.

## Publishing

Select **GitHub Actions** in **Settings → Pages → Build and deployment**. Push to `main` to run the verified build and deploy workflow. Pull requests run checks without publishing. Manual dispatch deploys only when run on `main`; also restrict the `github-pages` environment to `main` as described in the maintenance guide.

Only source, authored assets, configuration, documentation and the shared lockfile belong in Git. `_site/`, `dist/`, generated types, dependencies, and browser reports are disposable outputs.
