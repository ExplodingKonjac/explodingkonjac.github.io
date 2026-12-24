import { test, expect } from '@playwright/test';
import { load } from 'cheerio';
const image =
  '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600"><rect width="800" height="600" fill="#b4c4f0"/></svg>';

test.beforeEach(async ({ page }) => {
  await page.route('https://uapis.cn/**', (route) =>
    route.fulfill({ contentType: 'image/svg+xml', body: image }),
  );
});

async function settled(page) {
  await expect(page.locator('html')).not.toHaveAttribute('data-motion', /.+/);
}
async function configureBackground(page, source) {
  await page.route('**/blog/', async (route) => {
    const response = await route.fetch();
    const $ = load(await response.text());
    $('[data-background]').attr(
      'data-background',
      JSON.stringify({ source, position: '50% 50%' }),
    );
    await route.fulfill({ response, body: $.html() });
  });
}

test('direct image background decodes before reveal', async ({ page }) => {
  await configureBackground(page, {
    kind: 'image',
    url: 'https://wallpaper.test/image.svg',
  });
  await page.route('https://wallpaper.test/image.svg', (route) =>
    route.fulfill({ contentType: 'image/svg+xml', body: image }),
  );
  await page.goto('/blog/');
  await expect(page.locator('.wallpaper-image')).toHaveClass(/is-loaded/);
  expect(
    await page
      .locator('.wallpaper-image')
      .evaluate((node) => node.naturalWidth),
  ).toBe(800);
});

for (const failure of [
  'missing field',
  'invalid JSON',
  'network',
  'CORS',
  'decode',
  'timeout',
]) {
  test(`background falls back after ${failure}`, async ({ page }) => {
    await configureBackground(page, {
      kind: 'json',
      url: 'https://wallpaper.test/api',
      imagePath: 'data.url',
    });
    await page.route('https://wallpaper.test/api', async (route) => {
      if (failure === 'network') return route.abort();
      if (failure === 'CORS')
        return route.fulfill({
          json: { data: { url: 'https://wallpaper.test/valid.svg' } },
          headers: {
            'access-control-allow-origin': 'https://not-the-blog.test',
          },
        });
      if (failure === 'timeout') return; // The client deadline aborts the held request.
      if (failure === 'invalid JSON')
        return route.fulfill({
          body: '{broken',
          contentType: 'application/json',
          headers: { 'access-control-allow-origin': '*' },
        });
      return route.fulfill({
        json:
          failure === 'missing field'
            ? {}
            : { data: { url: 'https://wallpaper.test/broken.png' } },
        headers: { 'access-control-allow-origin': '*' },
      });
    });
    await page.route('https://wallpaper.test/broken.png', (route) =>
      route.fulfill({ body: 'not an image', contentType: 'image/png' }),
    );
    await page.route('https://wallpaper.test/valid.svg', (route) =>
      route.fulfill({ body: image, contentType: 'image/svg+xml' }),
    );
    await page.goto('/blog/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('.wallpaper')).toHaveAttribute(
      'data-state',
      'fallback',
      { timeout: 11000 },
    );
    await expect(page.locator('h1')).toBeVisible();
    expect(
      await page
        .locator('.wallpaper-base')
        .evaluate((node) => node.complete && node.naturalWidth > 0),
    ).toBe(true);
    await expect(page.locator('.wallpaper-image')).not.toHaveAttribute(
      'src',
      /.+/,
    );
  });
}

async function holdIncomingMotion(page) {
  await page.evaluate(() => {
    window.heldMotion = [];
    window.originalAnimate = Element.prototype.animate;
    Element.prototype.animate = function (frames, options) {
      const animation = window.originalAnimate.call(this, frames, options);
      if (document.documentElement.hasAttribute('data-entering')) {
        animation.pause();
        animation.currentTime = 0;
        window.heldMotion.push(animation);
      }
      return animation;
    };
  });
}
async function finishHeldMotion(page) {
  await page.evaluate(() => {
    Element.prototype.animate = window.originalAnimate;
    window.heldMotion.forEach((animation) => animation.finish());
  });
  await settled(page);
}

for (const width of [390, 1440]) {
  test(`cards unfold and stream content without shifting layout at ${width}px`, async ({
    page,
  }, testInfo) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto('/blog/tags/');
    await holdIncomingMotion(page);
    await page.locator('[data-nav="blog"]').click();
    await expect(page).toHaveURL('/blog/');
    const card = page.locator('.page-heading');
    const surface = card.locator('.glass-surface');
    const title = card.locator('h1');
    await expect(card).toHaveAttribute('inert', '');
    const full = await card.boundingBox();
    const text = await title.textContent();
    const font = await title.evaluate(
      (node) => getComputedStyle(node).fontSize,
    );
    const scrollHeight = await page.evaluate(
      () => document.documentElement.scrollHeight,
    );
    await expect(surface).toHaveCSS('visibility', 'hidden');
    await expect(title).toHaveCSS('visibility', 'hidden');
    let previous = 0;
    for (const time of [30, 70, 140, 260, 360]) {
      await page.evaluate(
        (time) =>
          window.heldMotion.forEach(
            (animation) => (animation.currentTime = time),
          ),
        time,
      );
      const material = await surface.boundingBox();
      expect(material.height).toBeGreaterThan(previous);
      previous = material.height;
      expect(material.width).toBeCloseTo(full.width, 1);
      expect(await card.boundingBox()).toEqual(full);
      expect(
        await page.evaluate(() => document.documentElement.scrollHeight),
      ).toBe(scrollHeight);
      await expect(surface).toHaveCSS('opacity', '1');
      await expect(card).toHaveCSS('clip-path', 'none');
      await expect(card).toHaveCSS('opacity', '1');
      await expect(title).toHaveCSS('font-size', font);
      await expect(title).toHaveCSS('transform', 'none');
      expect(await title.textContent()).toBe(text);
      const edge = await title.evaluate((node) => {
        const box = node.getBoundingClientRect();
        const bottomInset = Number(
          getComputedStyle(node).clipPath.match(/-?[\d.]+/g)[2],
        );
        return box.bottom - bottomInset;
      });
      const padding = await card.evaluate((node) =>
        parseFloat(getComputedStyle(node).paddingBottom),
      );
      expect(
        Math.abs(edge - (material.y + material.height - padding)),
      ).toBeLessThan(0.2);
      if (time === 70)
        await page.screenshot({
          path: testInfo.outputPath(`card-unfold-${width}.png`),
        });
    }
    await finishHeldMotion(page);
    await expect(card).not.toHaveAttribute('inert');
    await expect(title).toHaveCSS('clip-path', 'none');
    await expect(surface).toHaveCSS('visibility', 'visible');
    expect((await surface.boundingBox()).height).toBeCloseTo(full.height, 1);
    await expect(
      page.locator('.page-stage [inert], [data-nav-layer]'),
    ).toHaveCount(0);
  });
}

test('a shared card flexes independently of its label and releases on reduced motion', async ({
  page,
}) => {
  await page.goto('/blog/tags/');
  await holdIncomingMotion(page);
  const tile = page.locator('.tag-index a').nth(1);
  const href = await tile.getAttribute('href');
  await tile.click();
  await expect(page).toHaveURL(href);
  const flight = page.locator('.glass-flight');
  await expect(flight).toBeVisible();
  const rim = flight.locator('.glass-surface');
  await page.evaluate(() => {
    window.heldMotion.forEach((animation) => (animation.currentTime = 126));
  });
  const panel = await flight.boundingBox();
  const glass = await rim.boundingBox();
  expect(glass.y).toBeLessThan(panel.y - 8);
  expect(glass.height).toBeGreaterThan(panel.height + 12);
  await expect(rim).toHaveCSS('opacity', '1');
  await expect(flight.locator('.glass-flight-label')).toHaveCSS(
    'transform',
    'none',
  );
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await settled(page);
  await expect(
    page.locator('.glass-flight, [data-flight-target], .page-stage [inert]'),
  ).toHaveCount(0);
  await expect(page.locator('.footer-details')).toHaveAttribute('inert', '');
  await expect(page.locator('.tag-heading h1')).toBeVisible();
});

test('a second route takes over an unfinished glass transition', async ({
  page,
}) => {
  await page.goto('/blog/tags/');
  await holdIncomingMotion(page);
  await page.locator('.tag-index a').nth(1).click();
  await expect(page.locator('.tag-heading')).toHaveAttribute('inert', '');
  await page.evaluate(() => {
    Element.prototype.animate = window.originalAnimate;
    for (const animation of window.heldMotion) animation.currentTime = 130;
  });
  await page.locator('[data-nav=about]').click();
  await expect(page).toHaveURL('/blog/about/');
  await settled(page);
  await expect(page.locator('.about-card h1')).toBeVisible();
  await expect(
    page.locator(
      '.glass-flight, [data-flight-target], [data-nav-layer], .page-stage [inert], .site-footer[inert]',
    ),
  ).toHaveCount(0);
  await expect(page.locator('.selection-pill')).toHaveCount(1);
});

test('late article growth below the fold cannot expose text past the live glass', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 920 });
  await page.goto('/blog/');
  await holdIncomingMotion(page);
  await page.locator('[data-post-key="buaa-co-wheelchair"] .post-link').click();
  const reading = page.locator('.reading-card');
  await expect(reading).toHaveAttribute('inert', '');
  const hit = await reading.evaluate((card) => {
    const prose = card.querySelector('.prose');
    const rim = card.querySelector('.glass-surface');
    const { delay, duration } = window.heldMotion
      .find((animation) => animation.effect.target === rim)
      .effect.getTiming();
    prose.style.paddingBottom = '400px';
    for (const animation of window.heldMotion)
      animation.currentTime = delay + duration * 0.18;
    const surface = rim.getBoundingClientRect();
    // Temporarily enable hit testing so the browser evaluates the actual clip.
    card.inert = false;
    const textAt = (y) =>
      document.elementsFromPoint(innerWidth / 2, y).includes(prose);
    const result = [textAt(surface.top + 35), textAt(surface.bottom + 10)];
    card.inert = true;
    return result;
  });
  expect(hit).toEqual([true, false]);
  await finishHeldMotion(page);
  await expect(reading.locator('.prose')).toHaveCSS('clip-path', 'none');
});

test('rendering offscreen code preserves the article layout', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 920 });
  await page.goto('/blog/posts/buaa-co-wheelchair/');
  const changes = await page.evaluate(async () => {
    await document.fonts.ready;
    const blocks = [...document.querySelectorAll('.code-block pre')].filter(
      (block) => block.getBoundingClientRect().top > innerHeight,
    );
    const heights = blocks.map((block) => block.getBoundingClientRect().height);
    for (const block of blocks) {
      block.style.contentVisibility = 'visible';
      block.querySelector('code').style.contentVisibility = 'visible';
    }
    return blocks.map((block, i) =>
      Math.abs(block.getBoundingClientRect().height - heights[i]),
    );
  });
  expect(changes.length).toBeGreaterThan(0);
  expect(Math.max(...changes)).toBeLessThan(1);
});

test('mobile contents can reverse mid-expansion and finish at the natural height', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto('/blog/posts/basic-programming-2026-special/');
  const contents = page.locator('.toc-mobile');
  const summary = contents.locator('summary');
  const closed = await contents.boundingBox();
  const [opening, reversed] = await contents.evaluate((details) => {
    const trigger = details.querySelector('summary');
    trigger.click();
    const animation = details.getAnimations()[0];
    animation.pause();
    animation.currentTime = 65;
    const from = details.getBoundingClientRect().height;
    trigger.click();
    return [from, details.getBoundingClientRect().height];
  });
  expect(opening).toBeGreaterThan(closed.height + 10);
  expect(reversed).toBeCloseTo(opening, 0);
  await expect(contents).not.toHaveAttribute('open');
  expect((await contents.boundingBox()).height).toBeCloseTo(closed.height, 0);
  await summary.press('Enter');
  await expect(contents).toHaveAttribute('open', '');
  await expect(contents).not.toHaveAttribute('data-disclosure-motion');
  expect((await contents.boundingBox()).height).toBeGreaterThan(opening);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await summary.click();
  await expect(contents).not.toHaveAttribute('open');
  await expect(contents).not.toHaveAttribute('data-disclosure-motion');
});

test('a search interrupted by another query or route leaves only current results interactive', async ({
  page,
}) => {
  await page.goto('/blog/search/');
  const input = page.getByRole('searchbox');
  await input.fill('Leafy-Splay');
  const first = page.locator('[data-post-key="leafy-splay"]');
  await expect(first).toBeVisible();
  await input.evaluate((field) => {
    for (const query of ['does-not-exist', 'Makefile']) {
      field.value = query;
      field.form.requestSubmit();
    }
  });
  const last = page.locator('[data-post-key="how-to-build-cp-problems"]');
  await expect(last).toBeVisible();
  await expect(last).not.toHaveAttribute('inert');
  await expect(first).toBeHidden();
  await expect(page).toHaveURL('/blog/search/?q=Makefile');
  await page.locator('.search-clear').click();
  await page.locator('[data-nav=about]').click();
  await expect(page).toHaveURL('/blog/about/');
  await settled(page);
  await expect(
    page.locator('.site-footer[inert], .about-card[inert]'),
  ).toHaveCount(0);
  await expect(page.locator('[data-nav-layer], .glass-flight')).toHaveCount(0);
});

test('the traveling lens matches the destination before the card handoff', async ({
  page,
  browserName,
}) => {
  test.skip(
    browserName !== 'chromium',
    'SVG backdrop refraction is enabled on Blink.',
  );
  await page.goto('/blog/tags/');
  await holdIncomingMotion(page);
  await page.locator('.tag-index a').nth(1).click();
  await expect(page.locator('.tag-heading')).toBeAttached();
  await page.evaluate(() => {
    for (const animation of window.heldMotion)
      animation.currentTime = animation.effect.getComputedTiming().endTime;
  });
  await expect
    .poll(() =>
      page.evaluate(() => {
        const lens = (selector) => {
          const node = document.querySelector(selector);
          const id = node.style
            .getPropertyValue('--refraction')
            .match(/#[\w-]+/)?.[0];
          return (
            id && document.querySelector(id + ' feImage')?.getAttribute('href')
          );
        };
        const moving = lens('.glass-flight .glass-surface');
        return Boolean(
          moving && moving === lens('.tag-heading .glass-surface'),
        );
      }),
    )
    .toBe(true);
  await finishHeldMotion(page);
  await expect(page.locator('.glass-flight')).toHaveCount(0);
});

test('closing an opening preview returns to the source image without a stray dialog', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto('/blog/posts/basic-programming-2026-special/');
  const image = page.locator('.prose img').first();
  await image.scrollIntoViewIfNeeded();
  await image.press('Enter');
  const dialog = page.locator('.image-lightbox');
  await expect(dialog).toBeVisible();
  await dialog.evaluate((node) => {
    for (const animation of node.getAnimations({ subtree: true })) {
      animation.pause();
      animation.currentTime = 85;
    }
    node.click();
  });
  await expect(dialog).toBeHidden();
  await expect(image).toBeFocused();
  await expect(image).not.toHaveAttribute('data-lightbox-source');
  await expect(dialog.locator('img')).not.toHaveAttribute('src');
});
