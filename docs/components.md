# Adding a component

1. Create `components/app/your-app/` or `components/your-component/`. Use the existing app as a Vite configuration reference, with TypeScript source for new apps.
2. Add a manifest with a unique name such as `@site/your-app`, `private: true`, and `type: module`. Declare framework/tool dependencies locally; no shared site-config dependency is required.
3. Provide `dev`, `check`, `build`, and `preview`. Set `dev` to `pnpm --workspace-root dev` so it uses the shared dev proxy. For Vite/TypeScript the other commands are `tsc --noEmit`, `vite build`, and `vite preview`. Enable file watching and HMR, and give the component's WebSocket server a unique path under its base, for example `server.ws = { path: '/__hmr/your-app', clientPort: Number(process.env.DEV_PUBLIC_PORT) || undefined }`. Register the component as a service in `scripts/dev.mjs` with its hostname and mount prefix so the proxy can route HTTP and WebSocket traffic to it. Build to `dist/index.html` and self-contained assets in `dist/`.
4. Register `id`, `package`, `directory`, `mount`, and `title` in `scripts/components.mjs`. Use a mount such as `/app/your-app/`; the title labels its 404 recovery link. To feature it on the homepage, add a separate entry to `components/home/site.mjs` with `href`, `title`, and `description`.
5. Set the same mount as the component's framework base. Keep component-specific metadata and URL helpers local, as the blog does in `components/blog/src/config/site.ts`. Import assets through the framework; dynamically generated asset URLs need its base prefix.
6. Run `pnpm install`, `pnpm check`, `pnpm build`, `pnpm verify`, and `pnpm test:browser`. Review the component and any homepage link under production preview.

Workspace builds and registry-driven assembly include the component automatically. Add an explicit workspace glob when introducing a deeper category.

Mounts start and end with `/`, contain lowercase letters, digits or hyphens, and are unique. Non-root mounts cannot contain another mount. The homepage cannot write into mounted subtrees. Components must be static; server adapters require a separate hosting decision.

Keep shared libraries under `packages/` and import them through their package name with `workspace:*`. Libraries need neither a deployment entry nor `dist/index.html`.

Develop with `pnpm dev`: each component runs its own dev server with hot reload, and the proxy exposes them at `127.0.0.1` (homepage), `blog.localhost`, and `app.localhost`. Keep links within the component's mount; the proxy redirects cross-component links to the owning host. Run `pnpm dev:static` to check the assembled production snapshot. `pnpm preview` serves an existing assembly without rebuilding. Avoid history routing unless every URL has a generated static page.
