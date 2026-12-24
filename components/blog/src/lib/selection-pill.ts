import type { TransitionBeforePreparationEvent } from 'astro:transitions/client';
import { clamp, reduced } from './motion';

const duration = 304;

export function initializePill(group: HTMLElement) {
  const items = [...group.querySelectorAll<HTMLElement>('[data-pill-item]')];
  if (!items.length) return;
  const pill = document.createElement('span');
  pill.className = 'selection-pill';
  pill.setAttribute('aria-hidden', 'true');
  group.prepend(pill);
  let hovered: HTMLElement | undefined;
  let pending: HTMLElement | undefined;
  let target: HTMLElement | undefined;
  let frame = 0;
  let started = 0;
  let stretch = 0;
  let initialStretch = 0;
  let origin = new Map<HTMLElement, number>();
  let current = new Map<HTMLElement, number>();

  // Interpolate item bounds, not stale pixel endpoints: the navbar can reshape
  // while the pill travels, and rapid pointer changes continue from its position.
  function weights(mix: number) {
    if (!target) return new Map<HTMLElement, number>();
    const result = new Map(
      [...origin].map(([item, value]) => [item, value * (1 - mix)]),
    );
    result.set(target, (result.get(target) ?? 0) + mix);
    return result;
  }
  function paint(now: number) {
    frame = 0;
    const bounds = group.getBoundingClientRect();
    let x = 0,
      y = 0,
      width = 0,
      height = 0;
    const t = reduced.matches ? 1 : clamp((now - started) / duration);
    const mix = 1 - (1 - t) ** 4 * (1 + 3 * t);
    current = weights(mix);
    let distance = 0;
    for (const [item, weight] of current) {
      const rect = item.getBoundingClientRect();
      distance +=
        (rect.left + rect.width / 2) *
        ((item === target ? 1 : 0) - (origin.get(item) ?? 0));
      if (!weight) continue;
      x +=
        (rect.left - bounds.left - group.clientLeft + group.scrollLeft) *
        weight;
      y += (rect.top - bounds.top - group.clientTop + group.scrollTop) * weight;
      width += rect.width * weight;
      height += rect.height * weight;
    }
    // The leading edge runs ahead of the centre, then the tail catches
    // up and briefly squeezes it. Carry the actual contour into a reversal.
    if (!width) return;
    const wave = 17 * t * (1 - t) ** 2 * (0.64 - t);
    const headroom = Math.max(0, width * 0.78 - initialStretch);
    const reach = Math.min(Math.abs(distance) * 0.39, headroom);
    stretch = initialStretch * (1 - mix) + reach * wave;
    const squeeze = height * (stretch / width) * 0.19;
    // The press scale must compress about the pill's own centre, without
    // scaling the distance it has travelled from the first link.
    pill.style.translate = `${x - stretch / 2}px ${y + squeeze / 2}px`;
    pill.style.width = `${width + stretch}px`;
    pill.style.height = `${height - squeeze}px`;
    pill.style.setProperty('--strain', String(Math.abs(stretch) / width));
    pill.style.setProperty('--leading-edge', distance < 0 ? '15%' : '85%');
    if (t < 1) schedule();
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(paint);
  }
  function update() {
    const next =
      hovered ??
      items.find((item) => item.matches(':focus-visible')) ??
      pending ??
      items.find((item) =>
        item.matches('[aria-current]:not([aria-current="false"])'),
      ) ??
      items[0];
    if (next === target) return;
    const now = performance.now();
    initialStretch = stretch;
    origin = target ? current : new Map([[next, 1]]);
    started = target && !reduced.matches ? now : now - duration;
    target = next;
    cancelAnimationFrame(frame);
    paint(now);
    group.dataset.pillReady = '';
  }
  function itemAt(event: PointerEvent) {
    hovered =
      event.pointerType === 'touch'
        ? undefined
        : items.find((item) => item.contains(event.target as Node));
    update();
  }
  group.addEventListener('pointerover', itemAt);
  group.addEventListener('pointermove', itemAt);
  group.addEventListener('pointerleave', () => {
    hovered = undefined;
    update();
  });
  group.addEventListener('pointercancel', () => {
    hovered = undefined;
    update();
  });
  group.addEventListener('focusin', update);
  group.addEventListener('focusout', () => queueMicrotask(update));
  // A tap has no persistent hover. Start the journey as the route loads,
  // while aria-current still describes the document on screen.
  document.addEventListener(
    'astro:before-preparation',
    (event: TransitionBeforePreparationEvent) => {
      pending = items.find(
        (item) =>
          item instanceof HTMLAnchorElement &&
          item.pathname === event.to.pathname,
      );
      update();
      event.signal.addEventListener(
        'abort',
        () => {
          pending = undefined;
          update();
        },
        { once: true },
      );
    },
  );
  document.addEventListener('astro:page-load', () => {
    pending = undefined;
    update();
  });
  // Keyboard input takes over from a stationary mouse; touch leaves no sticky hover.
  document.addEventListener('keydown', () => {
    hovered = undefined;
    update();
  });
  reduced.addEventListener('change', schedule);
  const resize = new ResizeObserver(() => {
    cancelAnimationFrame(frame);
    paint(performance.now());
  });
  resize.observe(group);
  items.forEach((item) => resize.observe(item));
  const selection = new MutationObserver(update);
  selection.observe(group, {
    subtree: true,
    attributes: true,
    attributeFilter: ['aria-current'],
  });
  update();
}
