import { prepareGlass } from './glass';
import { clamp, reduced } from './motion';
import {
  animate,
  finishCards,
  playCards,
  revealCard,
  type CardMotion,
} from './navigation-motion';
import { blogUrl } from '../config/site.ts';
import { searchPosts, type SearchEntry } from './search';

let entries: SearchEntry[] | undefined;
let loading: Promise<SearchEntry[]> | undefined;
async function loadSearchIndex() {
  if (entries) return entries;
  if (!loading)
    loading = fetch(blogUrl('search-index.json'))
      .then((response) => {
        if (!response.ok) throw new Error('Search index unavailable');
        return response.json();
      })
      .then((data) => {
        if (
          !Array.isArray(data) ||
          !data.every((entry) =>
            ['id', 'title', 'summary', 'content'].every(
              (key) => typeof entry[key] === 'string',
            ),
          )
        )
          throw new Error('Invalid search index');
        entries = data;
        return data;
      })
      .catch((error) => {
        loading = undefined;
        throw error;
      });
  return loading;
}
function setSearchStatus(root: HTMLElement, key: string, count = 0) {
  const node = root.querySelector<HTMLElement>('[data-search-status]')!;
  node.dataset.i18n = key;
  node.dataset.i18nParams = JSON.stringify({ count });
  node.textContent = window.__blogLocale!.text(key, { count });
}
function planSearch(root: HTMLElement, query: string) {
  const results = root.querySelector<HTMLElement>('[data-search-results]')!;
  const list = results.querySelector('.post-list')!;
  const matches = entries ? searchPosts(entries, query) : [];
  const cards = new Map(
    [...list.querySelectorAll<HTMLElement>('[data-post-key]')].map((card) => [
      card.dataset.postKey!,
      card,
    ]),
  );
  const visible = new Set(matches.map(({ id }) => id));
  const leaving = [...cards.values()].filter(
    (card) => !card.hidden && !visible.has(card.dataset.postKey!),
  );
  // Follow the new ranking for both layout and the entrance stagger.
  const ordered = matches.flatMap(({ id, excerpt }) => {
    const card = cards.get(id);
    return card ? [{ card, excerpt }] : [];
  });
  function apply() {
    leaving.forEach((card) => (card.hidden = true));
    for (const { card, excerpt: text } of ordered) {
      const excerpt = card.querySelector<HTMLElement>('.search-excerpt')!;
      excerpt.textContent = text;
      excerpt.hidden = !text;
      card.hidden = false;
      list.append(card);
    }
    results.hidden = !matches.length;
    root.querySelector<HTMLButtonElement>('.search-clear')!.hidden = !query;
    setSearchStatus(
      root,
      !query.trim()
        ? 'search.idle'
        : !entries
          ? 'search.loading'
          : !matches.length
            ? 'search.empty'
            : matches.length === 1
              ? 'search.one'
              : 'search.many',
      matches.length,
    );
  }
  return { leaving, ordered, apply };
}

// Keep the old results in flow until their rims have withdrawn. A new query
// or route cancels this batch before it can replace a more recent result set.
export async function updateSearch(
  root: HTMLElement,
  query: string,
  signal: AbortSignal,
) {
  if (query.trim() && !entries) {
    root.querySelector<HTMLButtonElement>('.search-clear')!.hidden = false;
    setSearchStatus(root, 'search.loading');
    try {
      await loadSearchIndex();
    } catch {
      if (!signal.aborted) setSearchStatus(root, 'search.error');
      return;
    }
  }
  if (signal.aborted || !root.isConnected) return;
  const { leaving, ordered, apply } = planSearch(root, query);
  if (reduced.matches || document.documentElement.hasAttribute('data-motion')) {
    apply();
    prepareGlass(root);
    return;
  }
  const motion: CardMotion = { animations: [], cards: new Map() };
  const cancel = () => finishCards(motion);
  const finish = () => motion.animations.forEach((a) => a.finish());
  signal.addEventListener('abort', cancel, { once: true });
  reduced.addEventListener('change', finish);
  try {
    const footer = document.querySelector<HTMLElement>('.site-footer')!;
    const changed = leaving.length || ordered.some(({ card }) => card.hidden);
    if (changed) {
      for (const card of [...leaving, footer])
        revealCard(motion, card, false, 0, 136);
      await playCards(motion);
      if (signal.aborted) return;
    }
    const positions = ordered.map(({ card }) => card.getBoundingClientRect());
    apply();
    prepareGlass(root);
    if (reduced.matches) return;
    for (const [index, { card }] of ordered.entries()) {
      const rect = card.getBoundingClientRect();
      if (rect.top >= innerHeight || rect.bottom <= 0) continue;
      const from = positions[index];
      // A previous match below the viewport is still new to the reader.
      if (from.top >= innerHeight || from.bottom <= 0) {
        revealCard(motion, card, true, Math.min(index * 24, 72), 280);
        continue;
      }
      const distance = from.top - rect.top;
      if (!distance) continue;
      const stretch = clamp(Math.abs(distance) / rect.height);
      animate(
        motion,
        card,
        [{ translate: `0 ${distance}px` }, { translate: '0 0' }],
        260,
      );
      animate(
        motion,
        card.querySelector<HTMLElement>('.glass-surface')!,
        [
          { scale: '1 1' },
          {
            scale: `${1 - stretch * 0.018} ${1 + stretch * 0.054}`,
            offset: 0.52,
          },
          { scale: '1 1' },
        ],
        300,
      );
    }
    if (changed)
      revealCard(motion, footer, true, Math.min(ordered.length * 24, 72), 280);
    await playCards(motion);
  } finally {
    signal.removeEventListener('abort', cancel);
    reduced.removeEventListener('change', finish);
    if (!signal.aborted) cancel();
  }
}

export function prepareSearch(doc: Document, url: URL) {
  const root = doc.querySelector<HTMLElement>('[data-search]');
  if (!root) return;
  const input = root.querySelector<HTMLInputElement>('input[name="q"]')!;
  input.value = url.searchParams.get('q') ?? '';
  planSearch(root, input.value).apply();
}
