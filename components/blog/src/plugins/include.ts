import { readFile, realpath } from 'node:fs/promises';
import { dirname, isAbsolute, relative, resolve, sep } from 'node:path';
import type { Root } from 'mdast';
import type { Plugin } from 'unified';
import { visit } from 'unist-util-visit';

// Use the parser to distinguish directives from literal examples. A container
// can consume the rest of the document, so replace only its opening line.
const include: Plugin<[string], Root> = function (contentRoot) {
  return async (tree, file) => {
    if (!String(file).includes(':::include[')) return;
    const root = await realpath(contentRoot);

    const expand = async (
      source: string,
      parsed: Root,
      path: string,
      ancestors: string[],
    ): Promise<string> => {
      const lines = source.split(/(?<=\n)/);
      const includes: number[] = [];
      visit(parsed, 'containerDirective', (node) => {
        if (node.name === 'include' && node.position)
          includes.push(node.position.start.line - 1);
      });

      for (const index of includes) {
        const match = /^ {0,3}:::include\[([^\r\n]+)\][ \t]*(\r?\n)?$/.exec(
          lines[index],
        );
        if (!match) continue;
        const [, name, newline] = match;
        const location = `${path}:${index + 1}`;
        if (isAbsolute(name))
          throw new Error(`${location}: Include paths must be relative`);
        const target = await realpath(resolve(dirname(path), name)).catch(
          (error) => {
            throw new Error(
              `${location}: Cannot include ${name}: ${error.message}`,
            );
          },
        );
        const local = relative(root, target);
        if (local === '..' || local.startsWith('..' + sep) || isAbsolute(local))
          throw new Error(`${location}: Include outside blog content: ${name}`);
        if (ancestors.includes(target))
          throw new Error(
            `${location}: Circular include: ${[...ancestors, target].join(' -> ')}`,
          );

        let text = await readFile(target, 'utf8');
        if (text.includes(':::include['))
          text = await expand(text, this.parse(text) as Root, target, [
            ...ancestors,
            target,
          ]);
        lines[index] = text + (newline && !text.endsWith('\n') ? newline : '');
      }
      return lines.join('');
    };

    const source = String(file);
    const expanded = await expand(source, tree, file.path, [file.path]);
    if (expanded === source) return;
    file.value = expanded;
    return this.parse(file) as Root;
  };
};

export default include;
