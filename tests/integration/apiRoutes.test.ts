import { beforeEach, describe, expect, it } from 'vitest';
import analyticsHandler from '../../api/analytics';
import campaignsHandler from '../../api/campaigns';
import contentHandler from '../../api/content';
import evaluateOfferHandler from '../../api/evaluate-offer';
import healthHandler from '../../api/health';
import optimizeHandler from '../../api/optimize';
import productsHandler from '../../api/products';
import redemptionsHandler from '../../api/redemptions';
import shopHandler from '../../api/shop';
import suggestionsHandler from '../../api/suggestions';
import workspaceHandler from '../../api/workspace';
import { clearAiCacheForTest } from '../../server/geminiService';
import type { ApiHandler, ApiRequest, ApiResponse } from '../../server/http';
import { resetRateLimitsForTest } from '../../server/rateLimit';
import { resetDemoSessionsForTest } from '../../server/repository';

async function invoke(
  handler: ApiHandler,
  opts: {
    method?: string;
    headers?: Record<string, string>;
    query?: Record<string, string>;
    body?: unknown;
  } = {},
) {
  const headers: Record<string, string> = {};
  let body: unknown;
  const req: ApiRequest = {
    method: opts.method ?? 'GET',
    headers: opts.headers ?? {},
    query: opts.query ?? {},
    body: opts.body,
  };
  const res: ApiResponse = {
    statusCode: 200,
    setHeader(name: string, value: string) {
      headers[name.toLowerCase()] = value;
    },
    status(code: number) {
      res.statusCode = code;
      return res;
    },
    json(payload: unknown) {
      body = payload;
    },
    end() {},
  };

  await handler(req, res);
  return { status: res.statusCode, headers, body: body as Record<string, unknown> };
}

function demoHeaders(sessionId = 'sess-alpha') {
  return {
    'x-marketmate-mode': 'demo',
    'x-demo-session-id': sessionId,
  };
}

beforeEach(() => {
  resetRateLimitsForTest();
  resetDemoSessionsForTest();
  clearAiCacheForTest();
});

describe('API Security, Isolation, and Rate Limits', () => {
  it('blocks unauthenticated requests without Demo header on protected endpoints', async () => {
    const endpoints: Array<[ApiHandler, string]> = [
      [workspaceHandler, 'GET'],
      [shopHandler, 'PUT'],
      [productsHandler, 'POST'],
      [campaignsHandler, 'POST'],
      [redemptionsHandler, 'POST'],
      [analyticsHandler, 'GET'],
      [suggestionsHandler, 'POST'],
      [contentHandler, 'POST'],
      [optimizeHandler, 'POST'],
    ];

    for (const [handler, method] of endpoints) {
      const res = await invoke(handler, { method });
      expect(res.status).toBe(401);
      expect(JSON.stringify(res.body)).not.toContain('FIREBASE');
      expect(JSON.stringify(res.body)).not.toContain('GEMINI');
    }
  });

  it('rejects Bearer token with 503 when Firebase Admin is unconfigured (never leaks demo data)', async () => {
    const res = await invoke(workspaceHandler, {
      method: 'GET',
      headers: { authorization: 'Bearer test-id-token' },
    });
    expect(res.status).toBe(503);
    expect(String(res.body.error)).toContain('Cloud account persistence is not configured');
    expect(res.body.profile).toBeUndefined();
  });

  it('blocks disallowed cross-origin writes with 403', async () => {
    const res = await invoke(shopHandler, {
      method: 'PUT',
      headers: { ...demoHeaders(), origin: 'https://untrusted-site.example' },
      body: {},
    });
    expect(res.status).toBe(403);
  });

  it('enforces 64KB payload size limit (413), blocks path-traversal IDs (400), and sets strict API CSP headers', async () => {
    const oversized = await invoke(shopHandler, {
      method: 'PUT',
      headers: demoHeaders(),
      body: { name: 'Shop', description: 'x'.repeat(70_000) },
    });
    expect(oversized.status).toBe(413);
    expect(oversized.headers['content-security-policy']).toContain("default-src 'none'");
    expect(oversized.headers['x-permitted-cross-domain-policies']).toBe('none');

    const traversal = await invoke(productsHandler, {
      method: 'DELETE',
      headers: demoHeaders(),
      query: { id: '../otherUser' },
    });
    expect(traversal.status).toBe(400);
  });

  it('isolates Demo Session A edits from Demo Session B', async () => {
    const createRes = await invoke(productsHandler, {
      method: 'POST',
      headers: demoHeaders('session-a'),
      body: {
        name: 'Session A Special Muffin',
        category: 'Bakery',
        sellingPrice: 140,
        unitCost: 50,
        active: true,
      },
    });
    expect(createRes.status).toBe(201);

    const wsA = await invoke(workspaceHandler, {
      method: 'GET',
      headers: demoHeaders('session-a'),
    });
    const wsB = await invoke(workspaceHandler, {
      method: 'GET',
      headers: demoHeaders('session-b'),
    });

    const prodsA = wsA.body.products as Array<{ name: string }>;
    const prodsB = wsB.body.products as Array<{ name: string }>;
    expect(prodsA.some((p) => p.name === 'Session A Special Muffin')).toBe(true);
    expect(prodsB.some((p) => p.name === 'Session A Special Muffin')).toBe(false);
  });

  it('enforces AI route rate limit (429 with Retry-After)', async () => {
    for (let i = 0; i < 20; i += 1) {
      const ok = await invoke(suggestionsHandler, {
        method: 'POST',
        headers: demoHeaders('rate-test'),
        body: { productId: 'prod-croissant' },
      });
      expect(ok.status).toBe(200);
    }

    const blocked = await invoke(suggestionsHandler, {
      method: 'POST',
      headers: demoHeaders('rate-test'),
      body: { productId: 'prod-croissant' },
    });
    expect(blocked.status).toBe(429);
    expect(blocked.headers['retry-after']).toBeDefined();
  });

  it('prevents Demo Mode rate-limit bypass via rotating X-Demo-Session-Id or spoofed x-forwarded-for', async () => {
    for (let i = 0; i < 20; i += 1) {
      const ok = await invoke(suggestionsHandler, {
        method: 'POST',
        headers: {
          'x-marketmate-mode': 'demo',
          'x-demo-session-id': `rotated-sess-${i}`,
          'x-vercel-forwarded-for': '203.0.113.9',
          // Spoofing x-forwarded-for per request must NOT evade x-vercel-forwarded-for
          'x-forwarded-for': `198.51.100.${i}`,
        },
        body: { productId: 'prod-croissant' },
      });
      expect(ok.status).toBe(200);
    }

    const blocked = await invoke(suggestionsHandler, {
      method: 'POST',
      headers: {
        'x-marketmate-mode': 'demo',
        'x-demo-session-id': 'rotated-sess-20',
        'x-vercel-forwarded-for': '203.0.113.9',
        'x-forwarded-for': '198.51.100.200',
      },
      body: { productId: 'prod-croissant' },
    });
    expect(blocked.status).toBe(429);
    expect(blocked.headers['x-ratelimit-remaining']).toBe('0');
  });

  it('protects product and active coupon integrity with 409 conflicts and safe archiving', async () => {
    // Seed croissant is linked to camp-demo-1; deleting it must return 409
    const delLinked = await invoke(productsHandler, {
      method: 'DELETE',
      headers: demoHeaders('integrity-1'),
      query: { id: 'prod-croissant' },
    });
    expect(delLinked.status).toBe(409);

    // Archiving a linked product succeeds (200) and preserves history
    const archiveRes = await invoke(productsHandler, {
      method: 'PATCH',
      headers: demoHeaders('integrity-1'),
      query: { id: 'prod-croissant' },
      body: { active: false },
    });
    expect(archiveRes.status).toBe(200);
    expect((archiveRes.body.product as { active: boolean }).active).toBe(false);

    // Duplicate active coupon code in the same shop returns 409
    const dupRes = await invoke(campaignsHandler, {
      method: 'POST',
      headers: demoHeaders('integrity-1'),
      body: {
        name: 'Duplicate Code Attempt',
        goal: 'Test duplicate active code block',
        productId: 'prod-croissant',
        targetSegmentName: 'Walk-ins',
        channel: 'WhatsApp',
        offer: { type: 'percentage', percentageOff: 10, minBasketValue: 185 },
        couponCode: 'BREW40', // already active in demo seed
        promoSpend: 0,
        validityDays: 7,
        content: {
          whatsapp: 'Use BREW40 today',
          instagram: 'Use BREW40 on IG',
          storefront: 'Counter code BREW40',
          posterHeadline: 'BREW40',
          posterSubline: 'Use BREW40',
          lastDayReminder: 'Last day BREW40',
        },
      },
    });
    expect(dupRes.status).toBe(409);
  });
});

describe('API End-to-End Closed-Loop Workflow (Demo Mode + Fallback AI)', () => {
  it('runs shop -> product -> suggestions -> evaluate -> content -> campaign -> redemption -> analytics -> v2 optimize', async () => {
    const health = await invoke(healthHandler, { method: 'GET' });
    expect(health.status).toBe(200);

    // 1. Update shop profile
    const shopRes = await invoke(shopHandler, {
      method: 'PUT',
      headers: demoHeaders('loop-1'),
      body: {
        name: 'Saffron Crumb Test',
        category: 'Bakery',
        description: 'Fresh neighborhood sourdough and cardamom pastries.',
        area: 'Indiranagar',
        currency: 'INR',
        preferredLanguage: 'English',
        tone: 'friendly',
        slowHoursNote: 'Weekdays 3 PM - 5 PM',
        marginFloorPct: 25,
      },
    });
    expect(shopRes.status).toBe(200);

    // 2. Create product
    const prodRes = await invoke(productsHandler, {
      method: 'POST',
      headers: demoHeaders('loop-1'),
      body: {
        name: 'Cinnamon Roll',
        category: 'Pastries',
        sellingPrice: 160,
        unitCost: 60,
        description: 'Warm cinnamon roll',
        active: true,
      },
    });
    expect(prodRes.status).toBe(201);
    const product = prodRes.body.product as { id: string };

    // 3. Suggestions + Segments (fallback path when GEMINI_API_KEY not set)
    const sugRes = await invoke(suggestionsHandler, {
      method: 'POST',
      headers: demoHeaders('loop-1'),
      body: { productId: product.id },
    });
    expect(sugRes.status).toBe(200);
    expect(sugRes.body.aiSource).toBe('fallback');
    expect((sugRes.body.suggestions as unknown[]).length).toBe(3);

    // 4. Server-side Profit Check rejects loss-making quietly; flags it explicitly
    const unsafeEval = await invoke(evaluateOfferHandler, {
      method: 'POST',
      headers: demoHeaders('loop-1'),
      body: {
        sellingPrice: 160,
        unitCost: 60,
        offer: { type: 'flat', flatAmountOff: 120, minBasketValue: 0 },
        promoSpend: 300,
        marginFloorPct: 25,
      },
    });
    expect(unsafeEval.status).toBe(200);
    const unsafeEvaluation = unsafeEval.body.evaluation as {
      safetyStatus: string;
      breakEvenPossible: boolean;
    };
    expect(unsafeEvaluation.safetyStatus).toBe('Loss-making');
    expect(unsafeEvaluation.breakEvenPossible).toBe(false);

    // 5. Generate content and confirm validated coupon code appears in copy
    const contentRes = await invoke(contentHandler, {
      method: 'POST',
      headers: demoHeaders('loop-1'),
      body: {
        productId: product.id,
        campaignName: 'Afternoon Cinnamon Treat',
        goal: 'Lift 3 PM walk-ins',
        targetSegmentName: 'Nearby Regulars',
        channel: 'WhatsApp',
        couponCode: 'CINN20',
        offer: { type: 'flat', flatAmountOff: 20, minBasketValue: 160 },
        validityDays: 14,
        refineAction: 'generate',
        platformOnly: 'all',
      },
    });
    expect(contentRes.status).toBe(200);
    expect(contentRes.body.aiSource).toBe('fallback');
    const content = contentRes.body.content as {
      whatsapp: string;
      instagram: string;
      storefront: string;
      posterHeadline: string;
      posterSubline: string;
      lastDayReminder: string;
    };
    expect(content.whatsapp).toContain('CINN20');
    expect(content.instagram).toContain('CINN20');
    expect(content.storefront).toContain('CINN20');

    // 6. Attempt loss-making campaign without override -> rejected 400
    const badCamp = await invoke(campaignsHandler, {
      method: 'POST',
      headers: demoHeaders('loop-1'),
      body: {
        name: 'Bad Discount',
        goal: 'Test loss guard',
        productId: product.id,
        targetSegmentName: 'Walk-ins',
        channel: 'WhatsApp',
        offer: { type: 'flat', flatAmountOff: 120, minBasketValue: 0 },
        couponCode: 'BAD120',
        promoSpend: 0,
        validityDays: 7,
        content,
      },
    });
    expect(badCamp.status).toBe(400);

    // 7. Create healthy campaign
    const campRes = await invoke(campaignsHandler, {
      method: 'POST',
      headers: demoHeaders('loop-1'),
      body: {
        name: 'Afternoon Cinnamon Treat',
        goal: 'Lift 3 PM walk-ins',
        productId: product.id,
        targetSegmentName: 'Nearby Regulars',
        channel: 'WhatsApp',
        offer: { type: 'flat', flatAmountOff: 20, minBasketValue: 160 },
        couponCode: 'CINN20',
        promoSpend: 100,
        validityDays: 14,
        content,
      },
    });
    expect(campRes.status).toBe(201);
    const createdCamp = campRes.body.campaign as {
      id: string;
      version: number;
      evaluation: { safetyStatus: string };
    };
    expect(createdCamp.version).toBe(1);
    expect(createdCamp.evaluation.safetyStatus).toBe('Healthy');

    // 8. Record coupon redemption and verify analytics update
    const beforeAnalytics = await invoke(analyticsHandler, {
      method: 'GET',
      headers: demoHeaders('loop-1'),
    });
    const beforeCount = (beforeAnalytics.body.analytics as { redemptionsCount: number })
      .redemptionsCount;

    const redRes = await invoke(redemptionsHandler, {
      method: 'POST',
      headers: demoHeaders('loop-1'),
      body: {
        campaignId: createdCamp.id,
        orderAmount: 320,
        channel: 'WhatsApp',
        note: 'Two cinnamon rolls',
      },
    });
    expect(redRes.status).toBe(201);
    const updatedAnalytics = redRes.body.analytics as { redemptionsCount: number };
    expect(updatedAnalytics.redemptionsCount).toBe(beforeCount + 1);

    // 9. Run optimizer and create v2 without losing v1
    const optRes = await invoke(optimizeHandler, {
      method: 'POST',
      headers: demoHeaders('loop-1'),
      body: { campaignId: createdCamp.id },
    });
    expect(optRes.status).toBe(200);
    const optimization = optRes.body.optimization as {
      basedOnRedemptions: number;
      proposedV2Title: string;
      proposedV2Offer: { type: 'percentage' | 'flat' | 'bundle' };
    };
    expect(optimization.basedOnRedemptions).toBe(1);

    const v2Res = await invoke(campaignsHandler, {
      method: 'POST',
      headers: demoHeaders('loop-1'),
      body: {
        name: optimization.proposedV2Title,
        goal: 'Improved v2 based on early redemption',
        productId: product.id,
        targetSegmentName: 'Nearby Regulars',
        channel: 'WhatsApp',
        offer: optimization.proposedV2Offer,
        couponCode: 'CINN20V2',
        promoSpend: 100,
        validityDays: 14,
        parentCampaignId: createdCamp.id,
        content,
      },
    });
    expect(v2Res.status).toBe(201);
    expect((v2Res.body.campaign as { version: number }).version).toBe(2);

    // Verify v1 still exists in workspace
    const finalWs = await invoke(workspaceHandler, {
      method: 'GET',
      headers: demoHeaders('loop-1'),
    });
    const camps = finalWs.body.campaigns as Array<{ id: string; version: number }>;
    expect(camps.some((c) => c.id === createdCamp.id && c.version === 1)).toBe(true);
  });
});
