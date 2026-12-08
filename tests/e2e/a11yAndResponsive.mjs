import { chromium } from 'playwright';
import AxeBuilder from '@axe-core/playwright';

const url = process.env.TEST_URL ?? 'http://localhost:5173';
const browser = await chromium.launch({ channel: 'chrome', headless: true });

let failures = 0;

const ROUTES = ['/', '/shop', '/buyers-offers', '/campaigns', '/sales-improve', '/about'];
const LINK_MAP = {
  '/shop': /your shop/i,
  '/buyers-offers': /buyers & offers/i,
  '/campaigns': /create campaign/i,
  '/sales-improve': /sales & improve/i,
  '/about': /about marketmate/i,
};

async function scanViewport(width, height) {
  const isDesktopSidebar = width >= 1024;
  const ctx = await browser.newContext({ viewport: { width, height } });
  const page = await ctx.newPage();
  await page.goto(url, { waitUntil: 'networkidle' });

  const onboardingAxe = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  const obOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  console.log(
    `VIEWPORT ${width}x${height} /onboarding: overflow=${obOverflow}, axe=${onboardingAxe.violations.length}`,
  );
  if (obOverflow || onboardingAxe.violations.length) failures += 1;

  // Keyboard Enter to enter Demo Shop
  await page.getByRole('button', { name: /try demo shop/i }).focus();
  await page.keyboard.press('Enter');
  await page.getByRole('heading', { name: /welcome, saffron crumb/i }).waitFor();

  if (!isDesktopSidebar) {
    // Verify mobile drawer opens and closes on Escape
    await page.getByRole('button', { name: /open navigation menu/i }).click();
    await page.waitForSelector('[role="dialog"]');
    await page.keyboard.press('Escape');
    const dialogCount = await page.locator('[role="dialog"]').count();
    if (dialogCount !== 0) {
      console.error(`Drawer did not close on Escape at ${width}px`);
      failures += 1;
    }
  }

  for (const r of ROUTES) {
    if (r !== '/') {
      if (r === '/about' && !isDesktopSidebar) {
        await page.getByRole('button', { name: /open navigation menu/i }).click();
        await page.getByRole('dialog').getByRole('link', { name: LINK_MAP[r] }).click();
      } else if (isDesktopSidebar) {
        await page
          .getByRole('navigation', { name: /main navigation/i })
          .getByRole('link', { name: LINK_MAP[r] })
          .click();
      } else {
        await page
          .getByRole('navigation', { name: /four-step campaign workflow/i })
          .getByRole('link', { name: LINK_MAP[r] })
          .click();
      }
      await page.waitForTimeout(150);
    }

    const overflow = await page.evaluate(() => ({
      scrollW: document.documentElement.scrollWidth,
      innerW: window.innerWidth,
      hasOverflow: document.documentElement.scrollWidth > window.innerWidth,
    }));
    const axeRes = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();

    if (width === 1366 && r === '/buyers-offers') {
      const typoSample = await page.evaluate(() => {
        const getFs = (sel) => {
          const el = document.querySelector(sel);
          return el ? getComputedStyle(el).fontSize : null;
        };
        const getLh = (sel) => {
          const el = document.querySelector(sel);
          return el ? getComputedStyle(el).lineHeight : null;
        };
        return {
          h1: getFs('h1'),
          h2: getFs('main h2'),
          h3: getFs('main h3'),
          bodyP: getFs('main p'),
          bodyLineHeight: getLh('main p'),
          label: getFs('main label'),
        };
      });
      console.log('COMPUTED_TYPOGRAPHY_1366:', JSON.stringify(typoSample));
    }

    console.log(
      `VIEWPORT ${width}x${height} ${r}: overflow=${overflow.hasOverflow} (${overflow.scrollW}/${overflow.innerW}), axe=${axeRes.violations.length}`,
    );
    if (overflow.hasOverflow || axeRes.violations.length) {
      failures += 1;
      if (axeRes.violations.length) {
        console.log(
          JSON.stringify(
            axeRes.violations.map((v) => ({
              id: v.id,
              impact: v.impact,
              help: v.help,
              nodes: v.nodes.map((n) => n.html),
            })),
            null,
            2,
          ),
        );
      }
    }
  }

  await ctx.close();
}

try {
  await scanViewport(320, 700);
  await scanViewport(375, 760);
  await scanViewport(768, 900);
  await scanViewport(1024, 768);
  await scanViewport(1366, 768);
} finally {
  await browser.close();
}

if (failures > 0) {
  process.exit(1);
}
console.log('ALL_VIEWPORTS_A11Y_AND_RESPONSIVE: PASS');
