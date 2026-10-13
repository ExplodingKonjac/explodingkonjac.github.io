import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.route('https://uapis.cn/**', (route) => route.abort());
});

test('About renders the placeholder profile card and localized metadata', async ({
  page,
}) => {
  await page.goto('/blog/about/');

  await expect(page).toHaveTitle("About · ExplodingKonjac's Blog");
  await expect(page.locator('meta[name="description"]')).toHaveAttribute(
    'content',
    'Learn more about the person behind this blog.',
  );
  await expect(page.locator('.about-card')).toBeVisible();
  await expect(page.locator('.about-card > .glass-surface')).toHaveCount(1);
  await expect(page.locator('h1')).toHaveText('About');
  await expect(page.locator('.about-profile h2')).toHaveText('Your Name');
  await expect(page.locator('.about-avatar')).toHaveText('YN');
  await expect(page.locator('.about-facts .about-fact')).toHaveCount(3);
  await expect(page.locator('.about-links a')).toHaveText([
    'GitHub',
    'Email',
    'Website',
  ]);

  const links = page.locator('.about-links a');
  await expect(links.nth(0)).toHaveAttribute(
    'href',
    'https://github.com/your-handle',
  );
  await expect(links.nth(0)).toHaveAttribute('target', '_blank');
  await expect(links.nth(0)).toHaveAttribute('rel', /noopener/);
  await expect(links.nth(1)).toHaveAttribute('href', 'mailto:you@example.com');
  await expect(links.nth(1)).not.toHaveAttribute('target', /.+/);
  await expect(links.nth(2)).toHaveAttribute('href', 'https://example.com');

  const about = page.locator('[data-nav="about"]');
  await expect(about).toHaveAttribute('aria-current', 'page');
  await expect(page.locator('[data-nav="blog"]')).not.toHaveAttribute(
    'aria-current',
  );
});

test('About follows the locale switch and navigation pill', async ({
  page,
}) => {
  await page.goto('/blog/');
  const pill = page.locator('.selection-pill');
  const about = page.locator('[data-nav="about"]');
  await about.click();
  await expect(page).toHaveURL('/blog/about/');
  await expect(page.locator('h1')).toHaveText('About');
  await expect(about).toHaveAttribute('aria-current', 'page');
  await expect(pill).toBeVisible();

  await page.locator('.language-toggle').click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-CN');
  await expect(page.locator('h1')).toHaveText('关于');
  await expect(page.locator('.about-profile h2')).toHaveText('你的名字');
  await expect(page.locator('.about-section').nth(0).locator('h2')).toHaveText(
    '个人信息',
  );
  await expect(page.locator('[data-nav="about"]')).toHaveText('关于');
  await expect(page.locator('meta[name="description"]')).toHaveAttribute(
    'content',
    '了解更多关于这个博客作者的信息。',
  );
});

for (const width of [390, 1440]) {
  test(`About remains usable without horizontal overflow at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/blog/about/');
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    await expect(page.locator('.about-card')).toBeVisible();
  });
}

test('About respects reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/blog/');
  await page.locator('[data-nav="about"]').click();
  await expect(page).toHaveURL('/blog/about/');
  await expect(page.locator('.about-card')).toBeVisible();
  await expect(
    page.locator('.page-stage [inert], [data-nav-layer]'),
  ).toHaveCount(0);
  await expect(page.locator('html')).not.toHaveAttribute('data-motion', /.+/);
});
