import { chromium } from 'playwright';

const url = process.env.TEST_URL ?? 'http://localhost:5178';
const browser = await chromium.launch({ channel: 'chrome', headless: true });

try {
  const context = await browser.newContext({
    acceptDownloads: true,
    viewport: { width: 1280, height: 860 },
  });
  const page = await context.newPage();
  await page.goto(url, { waitUntil: 'networkidle' });

  // 1. Enter Demo Shop
  await page.getByRole('button', { name: /try demo shop/i }).click();
  await page.getByRole('heading', { name: /welcome, saffron crumb bakehouse/i }).waitFor();

  // 2. Go to Step 1 (Your Shop) and add a new product
  await page
    .getByRole('navigation', { name: /four-step campaign workflow/i })
    .getByRole('link', { name: /your shop/i })
    .click();
  await page.getByLabel(/product or service name/i).fill('Pistachio Rose Tart');
  await page.getByLabel(/selling price/i).fill('240');
  await page.getByLabel(/unit cost/i).fill('90');
  await page.getByRole('button', { name: /add product/i }).click();
  await page.getByText('Pistachio Rose Tart').first().waitFor();

  // 3. Go to Step 2 (Buyers & Offers), generate ideas, and test Profit Check
  await page
    .getByRole('navigation', { name: /four-step campaign workflow/i })
    .getByRole('link', { name: /buyers & offers/i })
    .click();
  await page.getByLabel(/pick product for ideas/i).selectOption({ label: 'Pistachio Rose Tart (₹240)' });
  await page.getByRole('button', { name: /generate ideas/i }).click();
  await page.getByText(/AI: Built-in Fallback|AI: Live Gemini/).first().waitFor();

  // Test unsafe offer in Profit Check
  await page.getByLabel(/product to promote/i).selectOption({ index: 3 }); // Berry Cheesecake Slice
  await page.getByRole('button', { name: /flat off/i }).click();
  await page.getByLabel(/flat discount/i).fill('90');
  await page.getByText(/loss-making — do not launch as-is/i).waitFor();

  // Apply safer alternative then move to Create Campaign
  await page.getByRole('button', { name: /try this/i }).first().click();
  await page.getByRole('button', { name: /use this offer in create campaign/i }).click();

  // 4. Step 3 (Create Campaign): generate content, verify QR img, download PNG poster, save campaign
  await page.getByLabel(/coupon code/i).fill('ROSE25');
  await page.getByRole('button', { name: /generate copy/i }).click();
  await page.getByText(/Generated (fresh )?copy/i).waitFor({ timeout: 35000 });

  // Verify QR code image rendered
  const qrImg = page.getByAltText(/QR code for ROSE25/i);
  await qrImg.waitFor();
  const qrSrc = await qrImg.getAttribute('src');
  if (!qrSrc?.startsWith('data:image/png;base64,')) {
    throw new Error('QR code PNG data URL was not rendered');
  }

  // Trigger real PNG poster download
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: /download poster/i }).click(),
  ]);
  console.log('POSTER_DOWNLOADED:', download.suggestedFilename());

  // Save campaign
  await page.getByRole('button', { name: /save campaign/i }).click();
  await page.getByRole('heading', { name: /campaign & coupon analytics/i }).waitFor();

  // 5. Step 4 (Sales & Improve): record coupon sale, verify analytics update, run optimizer, create v2
  const beforeCountText = await page.locator('text=ROSE25').first().innerText();
  if (!beforeCountText.includes('ROSE25')) {
    throw new Error('Saved ROSE25 campaign did not appear in breakdown');
  }

  await page.getByLabel(/campaign \/ coupon code/i).selectOption({ index: 0 });
  await page.getByLabel(/bill \/ order total/i).fill('300');
  await page.getByRole('button', { name: /^WhatsApp$/i }).click();
  await page.getByRole('button', { name: /save coupon sale/i }).click();
  await page.getByRole('status').waitFor();

  await page.getByRole('button', { name: /refresh insights/i }).click();
  await page.getByRole('button', { name: /create v2/i }).click();
  await page.getByText(/Created .* while preserving v1 history/i).waitFor();

  // 6. Reload page and verify Demo session persistence!
  await page.reload({ waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: /campaign & coupon analytics/i }).waitFor();
  await page.locator('table').last().getByText('ROSE25V2').waitFor();
  console.log('E2E_FULL_WORKFLOW_AND_RELOAD_PERSISTENCE: PASS');
} finally {
  await browser.close();
}
