export const reduced = matchMedia('(prefers-reduced-motion: reduce)');

// Let the leading edge accelerate, then leave time for the rim to settle.
// Layout and type use monotonic curves. Only the material itself rebounds.
export const expand = 'cubic-bezier(.22, .72, .22, 1)';
export const collapse = 'cubic-bezier(.4, 0, .64, .68)';
export const settle = 'cubic-bezier(.22, .86, .32, 1.16)';
export const clamp = (t: number) => Math.max(0, Math.min(t, 1));
export const smooth = (t: number) => t * t * (3 - 2 * t);
