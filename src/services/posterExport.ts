import QRCode from 'qrcode';
export { buildCouponQrUrl } from './qrUrl';

export interface PosterExportInput {
  shopName: string;
  area: string;
  headline: string;
  subline: string;
  couponCode: string;
  validityDays: number;
  qrTargetUrl: string;
  qrCaption: string;
}

export async function generateQrDataUrl(targetUrl: string): Promise<string> {
  return QRCode.toDataURL(targetUrl, {
    width: 240,
    margin: 2,
    errorCorrectionLevel: 'M',
    color: {
      dark: '#020202',
      light: '#FFFFFF',
    },
  });
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (ctx.measureText(next).width <= maxWidth) {
      current = next;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

export async function renderPosterPngDataUrl(input: PosterExportInput): Promise<string> {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D rendering is unavailable in this browser.');
  }

  // Background
  ctx.fillStyle = '#F7F5F9';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Outer poster frame
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#020202';
  ctx.lineWidth = 8;
  ctx.fillRect(56, 56, 968, 1238);
  ctx.strokeRect(56, 56, 968, 1238);

  // Top purple brand header band (#C268ED with #020202 high-contrast text)
  ctx.fillStyle = '#C268ED';
  ctx.fillRect(60, 60, 960, 210);

  ctx.fillStyle = '#020202';
  ctx.font = 'bold 46px "Darker Grotesque", sans-serif';
  ctx.fillText(input.shopName.slice(0, 40), 108, 145);

  ctx.font = '600 32px "Darker Grotesque", sans-serif';
  ctx.fillText(input.area.slice(0, 50), 108, 200);

  // Main Headline
  ctx.fillStyle = '#020202';
  ctx.font = '800 76px "Darker Grotesque", sans-serif';
  const headlineLines = wrapLines(ctx, input.headline, 860, 3);
  let y = 380;
  for (const line of headlineLines) {
    ctx.fillText(line, 108, y);
    y += 88;
  }

  // Subline
  ctx.fillStyle = '#5C5763';
  ctx.font = '600 40px "Darker Grotesque", sans-serif';
  const subLines = wrapLines(ctx, input.subline, 860, 3);
  y += 24;
  for (const line of subLines) {
    ctx.fillText(line, 108, y);
    y += 52;
  }

  // Coupon Code Pill (#88D95D fresh green with #020202 text)
  const pillY = Math.max(y + 40, 740);
  ctx.fillStyle = '#88D95D';
  ctx.strokeStyle = '#020202';
  ctx.lineWidth = 5;
  ctx.fillRect(108, pillY, 540, 120);
  ctx.strokeRect(108, pillY, 540, 120);

  ctx.fillStyle = '#020202';
  ctx.font = '700 26px "Darker Grotesque", sans-serif';
  ctx.fillText('MENTION COUPON CODE AT BILLING', 136, pillY + 42);
  ctx.font = '800 54px "Darker Grotesque", sans-serif';
  ctx.fillText(input.couponCode, 136, pillY + 98);

  // Validity note
  ctx.fillStyle = '#5C5763';
  ctx.font = '600 30px "Darker Grotesque", sans-serif';
  ctx.fillText(`Valid for ${input.validityDays} days • Subject to offer terms`, 108, pillY + 180);

  // QR Code on bottom-right
  const qrDataUrl = await generateQrDataUrl(input.qrTargetUrl);
  const qrImg = await new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to render QR code image'));
    img.src = qrDataUrl;
  });

  const qrBoxX = 688;
  const qrBoxY = pillY - 10;
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#020202';
  ctx.lineWidth = 4;
  ctx.fillRect(qrBoxX, qrBoxY, 276, 276);
  ctx.strokeRect(qrBoxX, qrBoxY, 276, 276);
  ctx.drawImage(qrImg, qrBoxX + 18, qrBoxY + 18, 240, 240);

  ctx.fillStyle = '#5C5763';
  ctx.font = '600 24px "Darker Grotesque", sans-serif';
  const captionLines = wrapLines(ctx, input.qrCaption, 860, 2);
  let capY = 1215;
  for (const line of captionLines) {
    ctx.fillText(line, 108, capY);
    capY += 32;
  }

  return canvas.toDataURL('image/png');
}

export function triggerPngDownload(dataUrl: string, filename: string): void {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
