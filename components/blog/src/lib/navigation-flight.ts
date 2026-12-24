import { prepareGlass } from './glass';
import { animate, type Navigation } from './navigation-motion';

function panelFrame(
  panel: HTMLElement,
  radius = getComputedStyle(panel).borderRadius,
): Keyframe {
  const box = panel.getBoundingClientRect();
  return {
    left: `${box.left}px`,
    top: `${box.top}px`,
    width: `${box.width}px`,
    height: `${box.height}px`,
    borderRadius: radius,
  };
}

function labelFrame(label: HTMLElement, card: HTMLElement): Keyframe {
  const box = label.getBoundingClientRect();
  const parent = card.getBoundingClientRect();
  const style = getComputedStyle(label);
  return {
    left: `${box.left - parent.left}px`,
    top: `${box.top - parent.top}px`,
    width: `${box.width}px`,
    fontSize: style.fontSize,
    fontWeight: style.fontWeight,
    // Normalize equivalent spacing before comparing typography keyframes.
    letterSpacing:
      style.letterSpacing === 'normal' ? '0px' : style.letterSpacing,
    lineHeight: style.lineHeight,
  };
}
function singleLine(label: HTMLElement) {
  return (
    label.getBoundingClientRect().height <=
    parseFloat(getComputedStyle(label).lineHeight) * 1.5
  );
}
function flightText(source: HTMLElement) {
  return source.textContent?.replace(/\s+/g, ' ').trim() ?? '';
}

// Accelerate into the stretch. The panel and all of its contents follow
// the same path, while the glass rim can overshoot independently.
function glide(
  state: Navigation,
  node: HTMLElement,
  from: Keyframe,
  to: Keyframe,
  duration: number,
) {
  const start = { ...from };
  const end = { ...to };
  // Keep fixed typography inline. WebKit can skip position updates when the
  // same effect redundantly animates an unchanged font size.
  for (const key of ['fontSize', 'fontWeight', 'letterSpacing', 'lineHeight']) {
    if (start[key] !== end[key]) continue;
    delete start[key];
    delete end[key];
  }
  animate(
    state,
    node,
    [start, end],
    duration,
    0,
    'cubic-bezier(.32, .16, .2, 1)',
  );
}

function moveContent(
  state: Navigation,
  node: HTMLElement,
  target: HTMLElement,
  card: HTMLElement,
  duration: number,
  fixedLayout = false,
) {
  const from = labelFrame(node, state.flight!);
  const to = labelFrame(target, card);
  target.dataset.flightTarget = '';
  const morphTitle =
    node.classList.contains('glass-flight-label') &&
    singleLine(node) &&
    singleLine(target);
  if (morphTitle) node.style.whiteSpace = 'nowrap';
  if (fixedLayout || morphTitle) return glide(state, node, from, to, duration);

  // Keep two fixed layouts when lines rewrap. Soften just the glyphs as they
  // trade places at peak velocity to avoid two sharp baselines at once.
  const incoming = node.cloneNode(true) as HTMLElement;
  incoming.dataset.flightCopy = 'destination';
  Object.assign(incoming.style, to);
  state.flight!.append(incoming);
  const sharp = { opacity: 1, filter: 'blur(0px)' };
  const soft = { opacity: 0, filter: 'blur(3px)' };
  glide(state, node, from, { ...from, left: to.left, top: to.top }, duration);
  animate(state, node, [sharp, soft], 118, 52);
  glide(
    state,
    incoming,
    { ...to, left: from.left, top: from.top },
    to,
    duration,
  );
  animate(state, incoming, [soft, sharp], 176, 100);
}
export function launchFlight(state: Navigation, card: HTMLElement) {
  const original = card.querySelector<HTMLElement>(':scope > .glass-surface')!;
  const flight = document.createElement('div');
  flight.className = 'glass glass-flight';
  flight.inert = true;
  Object.assign(flight.style, panelFrame(card));
  const surface = original.cloneNode(true) as HTMLElement;
  surface.removeAttribute('style');
  surface.removeAttribute('data-nav-layer');
  flight.append(surface);
  const parts: { selector: string; kind: 'title' | 'description' | 'tags' }[] =
    [];
  if (state.item)
    parts.push({
      selector:
        state.item.kind === 'tag' ? '[data-tag-label]' : '[data-post-title]',
      kind: 'title',
    });
  if (state.item?.kind === 'post')
    parts.push(
      { selector: '[data-post-description]', kind: 'description' },
      { selector: '.tags', kind: 'tags' },
    );
  for (const { selector, kind } of parts) {
    const source = card.querySelector<HTMLElement>(selector);
    if (!source) continue;
    const node =
      kind === 'title'
        ? document.createElement('div')
        : (source.cloneNode(true) as HTMLElement);
    node.classList.add(
      kind === 'title' ? 'glass-flight-label' : 'glass-flight-content',
    );
    if (kind === 'title')
      node.textContent =
        state.item?.kind === 'tag' ? state.item.key : flightText(source);
    if (kind === 'description') node.classList.add('glass-flight-description');
    node.dataset.flightCopy = 'source';
    Object.assign(node.style, labelFrame(source, card));
    flight.append(node);
    state.content.push({ node, selector, kind });
    source.dataset.flightTarget = '';
  }
  document.querySelector('#glass-flight-layer')!.append(flight);
  state.flight = flight;
  prepareGlass(flight);
  original.dataset.flightTarget = '';
  // Lift the chosen rim while the other cards retract. The same surface
  // persists across the swap, including while a long article is laid out.
  animate(state, surface, [rest, lifted], 190);
}

const rest = {
  top: '0px',
  bottom: '0px',
  left: '0px',
  right: '0px',
  borderRadius: 'var(--radius)',
};
const lifted = {
  top: '-7px',
  bottom: '-2px',
  left: '-4px',
  right: '-4px',
  borderRadius: '34px',
};

function stretchRim(state: Navigation, target: HTMLElement, travel: number) {
  const flight = state.flight!;
  const surface = flight.querySelector<HTMLElement>('.glass-surface')!;
  const from = flight.getBoundingClientRect();
  const to = target.getBoundingClientRect();
  // Each edge has its own travel distance. Give the leading edge more
  // reach and let the trailing edge lag. Limit the stretch on long jumps.
  const edge = (distance: number, limit: number) =>
    Math.min(limit, Math.abs(distance) * (distance < 0 ? 0.115 : 0.065));
  const top = edge(to.top - from.top, 30);
  const bottom = edge(from.bottom - to.bottom, 24);
  const left = edge(to.left - from.left, 26);
  const right = edge(from.right - to.right, 26);
  const vertical = Math.max(top, bottom);
  const horizontal = Math.max(left, right);
  const radius = parseFloat(getComputedStyle(target).borderTopLeftRadius);
  const strain = (amount: number, offset: number): Keyframe => ({
    offset,
    top: `${(horizontal * 0.18 - top) * amount}px`,
    bottom: `${(horizontal * 0.18 - bottom) * amount}px`,
    left: `${(vertical * 0.32 - left) * amount}px`,
    right: `${(vertical * 0.32 - right) * amount}px`,
    borderRadius: `${radius + vertical * amount * 0.75}px`,
    easing: 'ease-in-out',
  });
  animate(
    state,
    surface,
    [
      { ...lifted, easing: 'ease-out' },
      strain(1, 0.28),
      strain(-0.19, 0.68),
      rest,
    ],
    travel,
    0,
    'linear',
  );
}

export function moveFlight(
  state: Navigation,
  target: HTMLElement,
  travel: number,
) {
  const flight = state.flight!;
  target.querySelector<HTMLElement>(
    ':scope > .glass-surface',
  )!.dataset.flightTarget = '';
  stretchRim(state, target, travel);
  glide(
    state,
    flight,
    panelFrame(flight, flight.style.borderRadius),
    panelFrame(target),
    travel,
  );
  for (const { node, selector, kind } of state.content) {
    const counterpart = target.querySelector<HTMLElement>(selector);
    if (!counterpart) {
      animate(state, node, [{ opacity: 1 }, { opacity: 0 }], 160);
    } else {
      const sameTagLayout =
        kind === 'tags' &&
        Math.abs(
          node.getBoundingClientRect().height -
            counterpart.getBoundingClientRect().height,
        ) < 2;
      moveContent(state, node, counterpart, target, travel, sameTagLayout);
    }
  }
}
