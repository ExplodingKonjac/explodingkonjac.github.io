import { test, expect } from '@playwright/test';
import { aboutProfile } from '../../components/blog/src/config/about.ts';
import { blogUrl } from '../../components/blog/src/config/site.ts';

test.beforeEach(async ({ page }) => {
  await page.route('https://uapis.cn/**', (route) => route.abort());
});

test('About renders the configured profile card and localized metadata', async ({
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
  if (aboutProfile.avatarPath) {
    const avatar = page.locator('.about-avatar img');
    await expect(avatar).toHaveAttribute(
      'src',
      blogUrl(aboutProfile.avatarPath),
    );
    await expect
      .poll(() =>
        avatar.evaluate((node) => node.complete && node.naturalWidth > 0),
      )
      .toBe(true);
  } else {
    await expect(page.locator('.about-avatar')).toHaveText(
      aboutProfile.initials,
    );
  }
  await expect(page.locator('.about-facts .about-fact')).toHaveCount(3);
  await expect(page.locator('.about-links a')).toHaveText([
    'GitHub',
    'Email',
    'Website',
  ]);

  const links = page.locator('.about-links a');
  for (const [index, link] of aboutProfile.links.entries()) {
    await expect(links.nth(index)).toHaveAttribute('href', link.href);
    if (link.external) {
      await expect(links.nth(index)).toHaveAttribute('target', '_blank');
      await expect(links.nth(index)).toHaveAttribute('rel', /noopener/);
    } else {
      await expect(links.nth(index)).not.toHaveAttribute('target', /.+/);
    }
  }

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
