import { prepareGlass } from './glass';
import { clamp, collapse, expand, reduced } from './motion';

type Item = { kind: 'post' | 'tag'; key: string };
type ContentFlight = {
  node: HTMLElement;
  selector: string;
  kind: 'title' | 'description' | 'tags';
};
export type CardMotion = {
  animations: Animation[];
  cards: Map<HTMLElement, boolean>;
};
export type Navigation = CardMotion & {
  mode: 'open' | 'close' | 'reveal';
  item?: Item;
  keyboard: boolean;
  traversal: boolean;
  hash: string;
  flight?: HTMLElement;
  content: ContentFlight[];
  pageLoaded?: boolean;
  motionFinished?: boolean;
};
export function cardFor(doc: Document, item: Item) {
  const attribute = `data-${item.kind}-key`;
  return [...doc.querySelectorAll<HTMLElement>(`[${attribute}]`)].find(
    (card) => card.getAttribute(attribute) === item.key,
  );
}
export function visible(card: HTMLElement) {
  const rect = card.getBoundingClientRect();
  const bottom = document
    .querySelector('.site-header')!
    .getBoundingClientRect().bottom;
  return rect.top >= bottom + 8 && rect.bottom <= innerHeight && rect.width > 0;
}
export function layers(doc: Document) {
  doc.querySelectorAll('.page-stage .glass').forEach((card) => {
    for (const child of card.children) {
      if (child instanceof HTMLElement) {
        child.dataset.navLayer = child.classList.contains('glass-surface')
          ? 'surface'
          : 'text';
      }
    }
  });
}
export function animate(
  state: CardMotion,
  element: HTMLElement,
  frames: Keyframe[],
  duration: number,
  delay = 0,
  curve = frames.at(-1)?.opacity === 0 ? 'ease-in-out' : expand,
) {
  const animation = element.animate(frames, {
    duration: reduced.matches ? 0 : duration,
    delay: reduced.matches ? 0 : delay,
    easing: curve,
    fill: 'both',
  });
  state.animations.push(animation);
}

export function playCards(state: CardMotion) {
  // DocumentTimeline can still point at the frame before a costly article
  // layout. Start all new layers together now so that work cannot consume
  // the first part of the animation. Earlier effects keep their final frame.
  const start = performance.now();
  return Promise.allSettled(
    state.animations.map((animation) => {
      if (animation.playState === 'running') animation.startTime = start;
      return animation.finished;
    }),
  );
}

export function revealText(
  state: CardMotion,
  element: HTMLElement,
  opening: boolean,
  duration: number,
  delay = 0,
  start = 0,
  end?: number,
) {
  const height = element.getBoundingClientRect().height;
  const bottom = end ?? height;
  // Text drifts just behind the rim. Offset the clip by the same distance so
  // the moving edge stays attached even on a paragraph that spans many screens.
  const drift = Math.min(9, height / 4);
  // Fonts and code controls below the fold can change the article's height
  // mid-reveal. Measure its edge from the top, independent of that reflow.
  const clip = (edge: number) => {
    const inset = element.classList.contains('prose')
      ? `calc(100% - ${edge}px)`
      : `${height - edge}px`;
    return `inset(0px -24px ${inset} -24px)`;
  };
  const closed: Keyframe = {
    clipPath: clip(start - drift),
    translate: `0 ${drift}px`,
    opacity: 0,
    visibility: 'hidden',
  };
  const open: Keyframe = {
    clipPath: clip(bottom),
    translate: '0 0',
    opacity: 1,
    visibility: 'visible',
  };
  const clear = clamp(
    (Math.min(height, 90) - start) / Math.max(1, bottom - start),
  );
  const readable = { opacity: 1, offset: opening ? clear : 1 - clear };
  animate(
    state,
    element,
    opening ? [closed, readable, open] : [open, readable, closed],
    duration,
    delay,
    opening ? expand : collapse,
  );
}

export function revealCard(
  state: CardMotion,
  card: HTMLElement,
  opening: boolean,
  delay = 0,
  duration = opening ? 360 : 210,
) {
  if (reduced.matches) return;
  const box = card.getBoundingClientRect();
  if (!box.width || box.bottom <= 0 || box.top >= innerHeight) {
    // Offscreen cards are immediately usable if the reader starts scrolling.
    for (const child of card.children) child.removeAttribute('data-nav-layer');
    return;
  }
  if (!state.cards.has(card)) state.cards.set(card, card.inert);
  card.inert = true;
  const style = getComputedStyle(card);
  const inset = parseFloat(style.paddingBottom) || 0;
  const surface = card.querySelector<HTMLElement>(':scope > .glass-surface');
  // Keep the layout's full height for scroll restoration and stable neighboring
  // cards. Long articles unfold within the viewport; their offscreen remainder
  // is restored on handoff without a scroll-height jump.
  const start = Math.max(0, -box.top - 32);
  const end = Math.min(box.height, innerHeight - box.top + inset + 32);
  if (surface && !surface.hasAttribute('data-flight-target')) {
    surface.dataset.navLayer = 'surface';
    // The soft lower lip fans out as the surface opens, then relaxes back
    // into the card's real corners. Keep the layout box and text width fixed.
    const radius = parseFloat(style.borderTopLeftRadius);
    const lip = Math.min(box.width * 0.38, 174);
    const closed = {
      height: `${start}px`,
      visibility: 'hidden',
      borderRadius: `${lip / 2}px ${lip / 2}px ${lip}px ${lip}px / ${radius}px ${radius}px ${radius * 2}px ${radius * 2}px`,
    };
    const open = {
      height: `${end}px`,
      visibility: 'visible',
      borderRadius: style.borderRadius,
    };
    const recoil = {
      offset: opening ? 0.9 : 0.1,
      borderRadius: `${radius}px ${radius}px ${radius * 0.8}px ${radius * 0.8}px`,
    };
    animate(
      state,
      surface,
      opening ? [closed, recoil, open] : [open, recoil, closed],
      duration,
      delay,
      opening ? expand : collapse,
    );
  }
  // The footer keeps its bottom row in a static positioning wrapper.
  const children = card.classList.contains('site-footer')
    ? card.querySelectorAll(
        '.footer-title, .footer-copyright, :is(.footer-details, .footer-credit):not([aria-hidden="true"])',
      )
    : card.children;
  for (const child of children) {
    if (
      !(child instanceof HTMLElement) ||
      child === surface ||
      child.hasAttribute('data-flight-target')
    )
      continue;
    const top = child.getBoundingClientRect().top - box.top;
    revealText(
      state,
      child,
      opening,
      duration,
      delay,
      start - top - inset,
      end - top - inset,
    );
  }
}
export function finishCards(state: CardMotion) {
  state.animations.forEach((animation) => animation.cancel());
  state.cards.forEach((inert, card) => {
    card.inert = inert;
    card.querySelector('.glass-surface')?.removeAttribute('data-nav-layer');
  });
}

export function clean(state: Navigation) {
  finishCards(state);
  state.flight?.remove();
  document
    .querySelectorAll<HTMLElement>('[data-nav-layer], [data-flight-target]')
    .forEach((element) => {
      delete element.dataset.navLayer;
      delete element.dataset.flightTarget;
    });
  delete document.documentElement.dataset.entering;
  delete document.documentElement.dataset.motion;
  prepareGlass();
}
