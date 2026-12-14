import { fileURLToPath } from 'node:url';
import { defineConfig } from 'astro/config';
import { unified, rehypeHeadingIds } from '@astrojs/markdown-remark';
import sitemap from '@astrojs/sitemap';
import remarkDirective from 'remark-directive';
import remarkCjkFriendly from 'remark-cjk-friendly';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import { visit } from 'unist-util-visit';
import type { Root } from 'hast';
import type { Plugin } from 'unified';
import { site } from './src/config/site.ts';
import include from './src/plugins/include.ts';
import environments from './src/plugins/environments.ts';
import references from './src/plugins/references.ts';
import codeBlocks from './src/plugins/code-blocks.ts';
import tikz from './src/plugins/tikz.ts';
import { mathMacros } from './src/plugins/math-macros.ts';

const headingLinks: Plugin<[], Root> = () => (tree) => {
  visit(tree, 'element', (node) => {
    if (!/^h[2-6]$/.test(node.tagName) || !node.properties.id) return;
    node.children.push({
      type: 'element',
      tagName: 'a',
      properties: {
        href: `#${node.properties.id}`,
        className: ['heading-anchor'],
        ariaLabel: 'Link to this heading',
        'data-i18n-aria': 'heading.link',
      },
      children: [{ type: 'text', value: '#' }],
    });
  });
};

// The root dev proxy multiplexes every component on one port, so each
// WebSocket server needs a distinct path under its own base and a client port
// that points back at the proxy.
const publicPort = Number(process.env.DEV_PUBLIC_PORT) || undefined;

export default defineConfig({
  site: site.origin,
  base: site.base,
  output: 'static',
  trailingSlash: 'always',
  build: { format: 'directory' },
  devToolbar: { enabled: false },
  vite: {
    server: {
      strictPort: true,
      ws: { path: '/__hmr/blog', clientPort: publicPort },
    },
  },
  integrations: [sitemap()],
  markdown: {
    processor: unified({
      remarkRehype: {
        // Keep the accessible footnote description without a heading or TOC entry.
        footnoteLabelTagName: 'span',
        footnoteLabelProperties: { className: ['visually-hidden'] },
      },
      remarkPlugins: [
        remarkCjkFriendly,
        remarkDirective,
        remarkMath,
        [include, fileURLToPath(new URL('./content/', import.meta.url))],
        references,
        environments,
        tikz,
      ],
      rehypePlugins: [
        [
          rehypeKatex,
          // KaTeX temporarily adds macros when rendering arrays and colors.
          { macros: { ...mathMacros }, throwOnError: true, strict: 'error' },
        ],
        rehypeHeadingIds,
        headingLinks,
      ],
    }),
    shikiConfig: {
      themes: { light: 'github-light', dark: 'github-dark' },
      transformers: [codeBlocks],
    },
  },
});
