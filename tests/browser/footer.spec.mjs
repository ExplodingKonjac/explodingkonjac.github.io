import { test, expect } from '@playwright/test';
import { load } from 'cheerio';
import { blogUrl } from '../../components/blog/src/config/site.ts';

const settled = (page) =>
  expect(page.locator('html')).not.toHaveAttribute('data-motion', /.+/);

async function bottom(page) {
  await page.evaluate(() =>
    window.scrollTo({
      top: document.documentElement.scrollHeight,
      behavior: 'instant',
    }),
  );
  await expect
    .poll(() =>
      page.evaluate(() =>
        Math.abs(scrollY + innerHeight - document.documentElement.scrollHeight),
      ),
    )
    .toBeLessThan(3);
}

async function wheel(page, deltaY, extras = {}) {
  await page.locator('body').dispatchEvent('wheel', { deltaY, ...extras });
}

async function layout(page) {
  return page.evaluate(() => ({
    y: scrollY,
    height: document.documentElement.scrollHeight,
    contentBottom:
      document.querySelector('main').getBoundingClientRect().bottom + scrollY,
    footerTop:
      document.querySelector('.site-footer').getBoundingClientRect().top +
      scrollY,
  }));
}

test.beforeEach(async ({ page }) => {
  await page.route('https://uapis.cn/**', (route) => route.abort());
});

for (const width of [390, 1440]) {
  test(`footer expands after content without overlapping it at ${width}px`, async ({
    page,
  }, testInfo) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/blog/');
    const footer = page.locator('.site-footer');
    const details = footer.locator('.footer-details');
    await expect(footer).toHaveAttribute('data-footer-state', 'compact');
    await expect(details).toHaveAttribute('inert', '');
    await expect(details).toHaveAttribute('aria-hidden', 'true');
    await expect(footer).toHaveCSS('position', 'relative');
    await expect(footer).not.toBeInViewport();
    await wheel(page, 480);
    await expect(footer).toHaveAttribute('data-footer-state', 'compact');
    await bottom(page);
    await expect(footer).toHaveAttribute('data-footer-state', 'compact');
    const compact = await footer.boundingBox();
    await expect(footer.locator('.footer-title')).toHaveText(
      "ExplodingKonjac's blog",
    );
    await expect(footer.locator('.footer-copyright')).toHaveText(
      '© 2026 by ExplodingKonjac',
    );
    await expect(footer.locator('.footer-credit')).toBeHidden();
    const compactTitle = await footer.locator('.footer-title').boundingBox();
    const compactCopyright = await footer
      .locator('.footer-copyright')
      .boundingBox();
    expect(
      Math.abs(
        compactTitle.x + compactTitle.width / 2 - compact.x - compact.width / 2,
      ),
    ).toBeLessThan(1);
    expect(
      Math.abs(
        compactCopyright.x +
          compactCopyright.width / 2 -
          compact.x -
          compact.width / 2,
      ),
    ).toBeLessThan(1);
    expect(compactCopyright.y).toBeGreaterThan(
      compactTitle.y + compactTitle.height,
    );
    const before = await layout(page);
    expect(before.footerTop - before.contentBottom).toBeGreaterThanOrEqual(24);
    await page.screenshot({
      path: testInfo.outputPath(`footer-compact-${width}.png`),
    });
    await page.mouse.move(width / 2, 500);
    await page.mouse.wheel(0, 180);
    await expect(footer).toHaveAttribute('data-footer-state', 'expanding');
    await expect(details).toHaveAttribute('inert', '');
    const during = await layout(page);
    expect(during.footerTop).toBeCloseTo(before.footerTop, 1);
    expect(during.contentBottom).toBeCloseTo(before.contentBottom, 1);
    await page.mouse.wheel(0, 180);
    await expect(footer).toHaveAttribute('data-footer-state', 'expanded');
    await expect(details).not.toHaveAttribute('inert');
    const expanded = await footer.boundingBox();
    expect(expanded.width).toBeGreaterThan(compact.width);
    expect(expanded.width).toBeLessThanOrEqual(620);
    expect(expanded.width).toBeLessThan(width - 30);
    expect(expanded.height).toBeGreaterThan(compact.height);
    const shell = await page.locator('.shell').boundingBox();
    expect(expanded.x + expanded.width / 2).toBeCloseTo(
      shell.x + shell.width / 2,
      1,
    );
    const after = await layout(page);
    expect(after.footerTop).toBeCloseTo(before.footerTop, 1);
    expect(after.contentBottom).toBeCloseTo(before.contentBottom, 1);
    expect(after.height).toBeGreaterThan(before.height);
    expect(
      Math.abs(
        after.height - before.height - (expanded.height - compact.height),
      ),
    ).toBeLessThan(2);
    expect(after.y).toBeGreaterThan(before.y);
    await expect(footer).toHaveCSS('opacity', '1');
    await expect(footer).toHaveCSS('clip-path', 'none');
    await expect(footer.locator('.glass-surface')).toHaveCSS('opacity', '1');
    await expect(footer.locator('nav, a, button')).toHaveCount(0);
    await expect(footer.locator('.footer-copyright')).toContainText(/© \d{4}/);
    await expect(footer.locator('.footer-title')).toHaveText(
      "ExplodingKonjac's blog",
    );
    await expect(footer.locator('.footer-copyright')).toHaveText(
      '© 2026 by ExplodingKonjac',
    );
    await expect(footer.locator('.footer-credit')).toHaveText(
      'Powered by Astro, theme designed by me',
    );
    const title = await footer.locator('.footer-title').boundingBox();
    const copyright = await footer.locator('.footer-copyright').boundingBox();
    const credit = await footer.locator('.footer-credit').boundingBox();
    const statistics = await footer.locator('.footer-statistics').boundingBox();
    const license = await footer.locator('.footer-license').boundingBox();
    expect(
      Math.abs(title.x + title.width / 2 - expanded.x - expanded.width / 2),
    ).toBeLessThan(1);
    expect(title.y - expanded.y).toBeCloseTo(16, 0);
    expect(copyright.x - expanded.x).toBeCloseTo(20, 0);
    expect(
      Math.abs(credit.x + credit.width - expanded.x - expanded.width + 20),
    ).toBeLessThan(1);
    expect(
      Math.abs(copyright.y + copyright.height - credit.y - credit.height),
    ).toBeLessThan(1);
    expect(credit.x).toBeGreaterThan(copyright.x + copyright.width + 12);
    expect(statistics.y).toBeGreaterThan(title.y + title.height);
    expect(license.y).toBeGreaterThan(statistics.y + statistics.height);
    expect(license.y + license.height).toBeLessThan(
      Math.min(copyright.y, credit.y),
    );
    await page.screenshot({
      path: testInfo.outputPath(`footer-expanded-${width}.png`),
    });
    await page.mouse.wheel(0, -100);
    await expect(footer).toHaveAttribute('data-footer-state', 'compact');
    await expect(details).toHaveAttribute('inert', '');
    expect((await layout(page)).footerTop).toBeCloseTo(before.footerTop, 1);
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await expect(footer).not.toBeInViewport();
  });
}

test('footer statistics match the published articles and selected content license', async ({
  page,
}) => {
  await page.goto('/blog/');
  const response = await page.request.get(blogUrl('search-index.json'));
  expect(response.ok()).toBe(true);
  const posts = await response.json();
  const dates = await Promise.all(
    posts.map(async (post) => {
      const response = await page.request.get(blogUrl('posts', post.id));
      expect(response.ok()).toBe(true);
      const $ = load(await response.text());
      return new Date(
        $('meta[property="article:modified_time"]').attr('content') ??
          $('meta[property="article:published_time"]').attr('content'),
      ).valueOf();
    }),
  );
  await bottom(page);
  await wheel(page, 500);
  const footer = page.locator('.site-footer');
  await expect(footer).toHaveAttribute('data-footer-state', 'expanded');
  await expect(footer.locator('[data-i18n="footer.postCount"]')).toHaveText(
    `${posts.length} posts`,
  );
  await expect(footer.locator('time')).toHaveAttribute(
    'datetime',
    new Date(Math.max(...dates)).toISOString(),
  );
  await expect(footer.locator('.footer-license')).toHaveText(
    'Content license: CC BY-NC-SA 4.0',
  );
});

test('footer text moves continuously while details and credit reveal in stages', async ({
  page,
}) => {
  await page.clock.install({ time: new Date('2026-10-13T10:00:00Z') });
  await page.goto('/blog/');
  await bottom(page);
  await page.clock.pauseAt(new Date('2026-10-13T10:01:00Z'));
  const footer = page.locator('.site-footer');
  const copyright = footer.locator('.footer-copyright');
  const details = footer.locator('.footer-details');
  const credit = footer.locator('.footer-credit');
  await page.evaluate(() => {
    window.footerTitle = document.querySelector('.footer-title');
    window.footerCopyright = document.querySelector('.footer-copyright');
  });
  const before = await copyright.boundingBox();
  await wheel(page, 360);
  await page.clock.runFor(80);
  const middle = await copyright.boundingBox();
  expect(middle.x).toBeLessThan(before.x - 5);
  expect(middle.x).toBeGreaterThan((await footer.boundingBox()).x + 22);
  expect(
    Number(await details.evaluate((node) => node.style.opacity)),
  ).toBeGreaterThan(0);
  expect(
    Number(await details.evaluate((node) => node.style.opacity)),
  ).toBeLessThan(1);
  await expect(footer).toHaveAttribute('data-footer-state', 'expanding');
  await expect(footer).toHaveCSS('opacity', '1');
  await expect(footer.locator('.glass-surface')).toHaveCSS('opacity', '1');
  await expect(copyright).toHaveCSS('font-size', '11px');
  await page.clock.runFor(80);
  expect(
    Number(await credit.evaluate((node) => node.style.opacity)),
  ).toBeGreaterThan(0);
  expect(
    Number(await credit.evaluate((node) => node.style.opacity)),
  ).toBeLessThan(1);
  await page.clock.runFor(240);
  await expect(footer).toHaveAttribute('data-footer-state', 'expanded');
  expect(
    await page.evaluate(
      () =>
        window.footerTitle === document.querySelector('.footer-title') &&
        window.footerCopyright === document.querySelector('.footer-copyright'),
    ),
  ).toBe(true);
});

test('footer supports keyboard scroll intent without visible controls on a short page', async ({
  page,
}) => {
  await page.goto('/blog/search/');
  const footer = page.locator('.site-footer');
  const shortPage = await layout(page);
  expect(shortPage.footerTop - shortPage.contentBottom).toBeGreaterThanOrEqual(
    24,
  );
  expect(
    await page.evaluate(() => document.documentElement.scrollHeight),
  ).toBeLessThanOrEqual(720);
  await page.keyboard.press('PageDown');
  await expect(footer).toHaveAttribute('data-footer-state', 'expanded');
  await expect(footer.locator('nav, a, button')).toHaveCount(0);
  await expect(footer.locator('.footer-copyright')).toContainText(/© \d{4}/);
  await page.keyboard.press('Escape');
  await expect(footer).toHaveAttribute('data-footer-state', 'compact');
  await page.keyboard.press('End');
  await expect(footer).toHaveAttribute('data-footer-state', 'expanded');
  await page.keyboard.press('PageUp');
  await expect(footer).toHaveAttribute('data-footer-state', 'compact');
});

test('footer ignores nested scrolling, horizontal gestures and zoom', async ({
  page,
}) => {
  await page.goto('/blog/search/');
  await page.evaluate(() => {
    const box = document.createElement('div');
    box.id = 'nested-scroll';
    box.style.cssText = 'height:44px;overflow:auto';
    box.innerHTML = '<div style="height:400px">Scrollable content</div>';
    document.querySelector('main').append(box);
  });
  await page.locator('#nested-scroll').dispatchEvent('wheel', { deltaY: 500 });
  await wheel(page, 500, { ctrlKey: true });
  await wheel(page, 100, { deltaX: 500 });
  await expect(page.locator('.site-footer')).toHaveAttribute(
    'data-footer-state',
    'compact',
  );
  await wheel(page, 500);
  await expect(page.locator('.site-footer')).toHaveAttribute(
    'data-footer-state',
    'expanded',
  );
});

test('footer persists through routes, resets expansion, and translates its text', async ({
  page,
}) => {
  await page.goto('/blog/');
  await page.evaluate(() => {
    window.initialFooter = document.querySelector('.site-footer');
  });
  const footer = page.locator('.site-footer');
  await bottom(page);
  await wheel(page, 500);
  await expect(footer).toHaveAttribute('data-footer-state', 'expanded');
  await page.locator('[data-nav="about"]').click();
  await expect(page).toHaveURL('/blog/about/');
  await settled(page);
  await expect(footer).toHaveAttribute('data-footer-state', 'compact');
  expect(
    await page.evaluate(
      () => window.initialFooter === document.querySelector('.site-footer'),
    ),
  ).toBe(true);
  await page.locator('.language-toggle').click();
  await expect(footer.locator('.footer-title')).toHaveText(
    "ExplodingKonjac's blog",
  );
  await expect(footer.locator('.footer-copyright')).toHaveText(
    '© 2026 by ExplodingKonjac',
  );
  await bottom(page);
  await wheel(page, 500);
  await expect(footer).toHaveAttribute('data-footer-state', 'expanded');
  await expect(footer.locator('[data-i18n="footer.postCount"]')).toContainText(
    '篇文章',
  );
  await expect(footer.locator('.footer-license')).toHaveText(
    '内容许可： CC BY-NC-SA 4.0',
  );
  await expect(footer.locator('.footer-updated')).toContainText('最后更新：');
  await expect(footer.locator('nav, a, button')).toHaveCount(0);
  await page.goBack();
  await settled(page);
  await expect(footer).toHaveAttribute('data-footer-state', 'compact');
  await expect(page.locator('.site-footer')).toHaveCount(1);
});

test('touch gestures expand at the bottom and reverse to collapse', async ({
  browser,
}) => {
  const context = await browser.newContext({
    hasTouch: true,
    viewport: { width: 390, height: 900 },
  });
  const page = await context.newPage();
  await page.route('https://uapis.cn/**', (route) => route.abort());
  await page.goto('/blog/');
  await bottom(page);
  await page.evaluate(() => {
    const send = (type, y) => {
      const touch = new Touch({
        identifier: 1,
        target: document.body,
        clientX: 100,
        clientY: y,
      });
      document.body.dispatchEvent(
        new TouchEvent(type, { bubbles: true, touches: [touch] }),
      );
    };
    send('touchstart', 650);
    send('touchmove', 490);
  });
  await expect(page.locator('.site-footer')).toHaveAttribute(
    'data-footer-state',
    'expanded',
  );
  await page.evaluate(() => {
    const touch = new Touch({
      identifier: 1,
      target: document.body,
      clientX: 100,
      clientY: 520,
    });
    document.body.dispatchEvent(
      new TouchEvent('touchmove', { bubbles: true, touches: [touch] }),
    );
  });
  await expect(page.locator('.site-footer')).toHaveAttribute(
    'data-footer-state',
    'compact',
  );
  await context.close();
});

test('footer respects reduced motion and stays within a resized viewport', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/blog/search/');
  await wheel(page, 500);
  await expect(page.locator('.site-footer')).toHaveAttribute(
    'data-footer-state',
    'expanded',
  );
  await page.setViewportSize({ width: 320, height: 480 });
  const footer = page.locator('.site-footer');
  await expect
    .poll(async () => (await footer.boundingBox()).width)
    .toBeLessThanOrEqual(280);
  const box = await footer.boundingBox();
  expect(box.y).toBeGreaterThan(0);
  expect(box.x).toBeGreaterThan(0);
  await wheel(page, -100);
  await expect(footer).toHaveAttribute('data-footer-state', 'compact');
});

test('footer remains usable without JavaScript', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('/blog/about/');
  const footer = page.locator('.site-footer');
  await expect(footer.locator('.footer-details')).toBeVisible();
  await expect(footer.locator('.footer-copyright')).toContainText(/© \d{4}/);
  await expect(footer).toHaveCSS('position', 'relative');
  await expect(footer.locator('nav, a, button')).toHaveCount(0);
  await context.close();
});
