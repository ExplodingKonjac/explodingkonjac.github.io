import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test, type TestContext } from 'node:test';
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkDirective from 'remark-directive';
import remarkRehype from 'remark-rehype';
import rehypeStringify from 'rehype-stringify';
import include from './include.ts';
import environments from './environments.ts';

async function fixture(t: TestContext) {
  const root = await mkdtemp(join(tmpdir(), 'blog-include-'));
  t.after(() => rm(root, { recursive: true }));
  await mkdir(join(root, 'parts'));
  const processor = unified()
    .use(remarkParse)
    .use(remarkDirective)
    .use(include, root)
    .use(environments)
    .use(remarkRehype)
    .use(rehypeStringify);
  return {
    write: (name: string, text: string) => writeFile(join(root, name), text),
    html: async (value: string) =>
      String(await processor.process({ value, path: join(root, 'index.md') })),
  };
}

test('includes parse like pasted Markdown across file boundaries', async (t) => {
  const { write, html } = await fixture(t);
  await write('parts/_one.md', '## Heading\n\n:::include[_two.md]\n');
  await write('parts/_two.md', ':::info\n**See** [link][target]\n:::');
  const directive = ':::include[parts/_one.md]';
  const pasted = '## Heading\n\n:::info\n**See** [link][target]\n:::';
  const post = (part: string) =>
    `Before\n\n${part}\n\n${part}\n\nAfter\n\n[target]: /url`;
  assert.equal(await html(post(directive)), await html(post(pasted)));
});

test('preserves code examples and line breaks', async (t) => {
  const { write, html } = await fixture(t);
  await write('_line', 'middle\n');
  const example = '```md\n:::include[missing]\n```\n\n';
  assert.equal(
    await html(example + 'before\n:::include[_line]\nafter'),
    await html(example + 'before\nmiddle\nafter'),
  );
});

test('reports missing files, cycles and paths outside content', async (t) => {
  const { write, html } = await fixture(t);
  await write('_loop.md', ':::include[_loop.md]');
  await assert.rejects(html(':::include[_loop.md]'), /Circular include/);
  await assert.rejects(
    html(':::include[missing]'),
    /index.md:1: Cannot include missing/,
  );
  await assert.rejects(html(':::include[..]'), /outside blog content/);
});
