// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { buildCouponQrUrl, generateQrDataUrl } from '../../src/services/posterExport';

describe('posterExport — QR payload and generation', () => {
  it('builds a pre-filled WhatsApp QR URL containing the coupon code by default', () => {
    const res = buildCouponQrUrl('Saffron Crumb', 'BREW40');
    expect(res.url).toContain('https://wa.me/?text=');
    expect(decodeURIComponent(res.url)).toContain('BREW40');
    expect(decodeURIComponent(res.url)).toContain('Saffron Crumb');
    expect(res.description).toContain('BREW40');
  });

  it('uses custom valid HTTPS URL when provided and rejects javascript: URLs', () => {
    const res = buildCouponQrUrl('Saffron Crumb', 'BREW40', 'https://example.com/offer');
    expect(res.url).toBe('https://example.com/offer');
    expect(res.description).toContain('https://example.com/offer');

    const unsafe = buildCouponQrUrl('Saffron Crumb', 'BREW40', 'javascript:alert(1)');
    expect(unsafe.url).toContain('https://wa.me/?text=');
  });

  it('generates a PNG data URL client-side for the QR code', async () => {
    const dataUrl = await generateQrDataUrl('https://wa.me/?text=BREW40');
    expect(dataUrl.startsWith('data:image/png;base64,')).toBe(true);
  });
});
