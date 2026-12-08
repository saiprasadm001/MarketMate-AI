export function buildCouponQrUrl(
  shopName: string,
  couponCode: string,
  customUrl?: string,
): {
  url: string;
  description: string;
} {
  const trimmed = customUrl?.trim();
  if (trimmed) {
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return {
          url: parsed.toString(),
          description: `QR opens ${parsed.toString()}`,
        };
      }
    } catch {
      // Invalid or unsafe URL falls back to WhatsApp handoff
    }
  }
  const msg = `Hi ${shopName}, I would like to claim coupon ${couponCode}!`;
  const url = `https://wa.me/?text=${encodeURIComponent(msg)}`;
  return {
    url,
    description: `QR opens a pre-filled WhatsApp message mentioning code ${couponCode}`,
  };
}
