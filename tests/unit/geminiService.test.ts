import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createDemoWorkspaceSeed } from '../../shared/data/demoSeed';

const generateContentMock = vi.fn();

vi.mock('@google/genai', () => ({
  Type: {
    OBJECT: 'OBJECT',
    ARRAY: 'ARRAY',
    STRING: 'STRING',
    NUMBER: 'NUMBER',
    BOOLEAN: 'BOOLEAN',
  },
  GoogleGenAI: class MockGoogleGenAI {
    models = {
      generateContent: generateContentMock,
    };
  },
}));

describe('server/geminiService', () => {
  const seed = createDemoWorkspaceSeed();
  const profile = seed.profile;
  const product = seed.products[0]; // Cardamom Pistachio Croissant: price 185, cost 62
  const campaign = seed.campaigns[0];
  const redemptions = seed.redemptions;

  beforeEach(async () => {
    vi.clearAllMocks();
    process.env.GEMINI_API_KEY = 'test-gemini-key';
    process.env.GEMINI_MODEL = 'gemini-3.5-flash-lite';
    const { clearAiCacheForTest } = await import('../../server/geminiService');
    clearAiCacheForTest();
  });

  afterEach(async () => {
    vi.useRealTimers();
    delete process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_MODEL;
    const { clearAiCacheForTest } = await import('../../server/geminiService');
    clearAiCacheForTest();
  });

  it('parses valid live suggestions and auto-replaces loss-making AI offers with safer alternatives', async () => {
    generateContentMock.mockResolvedValueOnce({
      text: JSON.stringify({
        segments: [
          {
            name: 'Weekday Tea Crowd',
            fitReason: 'Visits nearby bakery for mid-afternoon snacks.',
            motivation: 'Quick fresh pastry pairing with tea.',
            preferredChannel: 'WhatsApp',
            messageAngle: 'Fresh warm bake ready at 3 PM.',
          },
          {
            name: 'Weekend Walk-Ins',
            fitReason: 'Browses high street on Saturday mornings.',
            motivation: 'Treating family or friends.',
            preferredChannel: 'Storefront',
            messageAngle: 'Handcrafted pistachio pastries.',
          },
        ],
        campaigns: [
          {
            title: 'Excessive Flat Discount',
            objective: 'Bring afternoon footfall',
            targetSegmentName: 'Weekday Tea Crowd',
            whySegmentCares: 'Big instant savings',
            channel: 'WhatsApp',
            timingNote: '3 PM - 5 PM',
            offerType: 'flat',
            flatAmountOff: 160, // 185 - 160 = 25 collected < 62 cost => Loss-making!
            minBasketValue: 185,
            isNonDiscount: false,
            callToAction: 'Show code at counter',
            whyThisIdea: 'Drives fast walk-ins',
          },
          {
            title: 'Quality Craft Spotlight',
            objective: 'Promote full-price quality',
            targetSegmentName: 'Weekend Walk-Ins',
            whySegmentCares: 'Fresh cardamom aroma',
            channel: 'Instagram',
            timingNote: 'Morning peak',
            offerType: 'percentage',
            percentageOff: 0,
            minBasketValue: 0,
            isNonDiscount: true,
            callToAction: 'Visit this weekend',
            whyThisIdea: 'Zero margin dilution',
          },
        ],
      }),
    });

    const { generateSuggestionsWithAI } = await import('../../server/geminiService');
    const res = await generateSuggestionsWithAI('tenant-a', profile, product, redemptions);

    expect(res.aiSource).toBe('live');
    expect(res.segments).toHaveLength(2);
    expect(res.suggestions).toHaveLength(2);
    // Unsafe 160-flat AI proposal must never stay Loss-making; profitEngine replaces it
    expect(res.suggestions[0].evaluation.safetyStatus).not.toBe('Loss-making');
    expect(res.suggestions[0].evaluation.estimatedContribution).toBeGreaterThan(0);
  });

  it('repairs missing coupon codes across generated promotional copy', async () => {
    generateContentMock.mockResolvedValueOnce({
      text: JSON.stringify({
        whatsapp: 'Fresh warm croissants today at Saffron Crumb Bakehouse!',
        instagram: 'Artisan cardamom pastries in Indiranagar. #LocalBakery',
        storefront: 'Fresh bake special on the counter today.',
        posterHeadline: 'WARM PASTRIES',
        posterSubline: '10% off afternoon basket',
        lastDayReminder: 'Offer closes tonight at 8 PM!',
      }),
    });

    const { generateContentWithAI } = await import('../../server/geminiService');
    const res = await generateContentWithAI('tenant-a', profile, product, {
      campaignName: 'Afternoon Lift',
      goal: 'Boost weekday 3 PM visits',
      targetSegmentName: 'Weekday Tea Crowd',
      channel: 'WhatsApp',
      couponCode: 'SAFE10',
      offer: { type: 'percentage', percentageOff: 10, minBasketValue: 200 },
      validityDays: 7,
      refineAction: 'generate',
      platformOnly: 'all',
    });

    expect(res.aiSource).toBe('live');
    expect(res.content.whatsapp).toContain('SAFE10');
    expect(res.content.instagram).toContain('SAFE10');
    expect(res.content.storefront).toContain('SAFE10');
    expect(res.content.posterSubline).toContain('SAFE10');
    expect(res.content.lastDayReminder).toContain('SAFE10');
  });

  it('falls back cleanly on malformed JSON without caching the transient fallback', async () => {
    generateContentMock.mockResolvedValueOnce({ text: '{not-valid-json' });

    const { generateSuggestionsWithAI } = await import('../../server/geminiService');
    const first = await generateSuggestionsWithAI('tenant-malformed', profile, product, redemptions);
    expect(first.aiSource).toBe('fallback');
    expect(first.suggestions).toHaveLength(3);

    // Subsequent call must still try live Gemini instead of serving a cached fallback
    generateContentMock.mockResolvedValueOnce({
      text: JSON.stringify({
        segments: [
          {
            name: 'Recovered Audience',
            fitReason: 'Lives nearby in Indiranagar.',
            motivation: 'Loves fresh baked snacks.',
            preferredChannel: 'WhatsApp',
            messageAngle: 'Fresh out of the oven.',
          },
          {
            name: 'Morning Walkers',
            fitReason: 'Passes shop daily.',
            motivation: 'Grabbing quick breakfast.',
            preferredChannel: 'Storefront',
            messageAngle: 'Warm pastry with coffee.',
          },
        ],
        campaigns: [
          {
            title: 'Recovered Offer',
            objective: 'Bring repeat afternoon orders',
            targetSegmentName: 'Recovered Audience',
            whySegmentCares: 'Good value',
            channel: 'WhatsApp',
            timingNote: 'Weekdays 3 PM',
            offerType: 'percentage',
            percentageOff: 10,
            minBasketValue: 200,
            isNonDiscount: false,
            callToAction: 'Show code at counter',
            whyThisIdea: 'Protects margin',
          },
          {
            title: 'Craft Highlight',
            objective: 'Full-price showcase',
            targetSegmentName: 'Morning Walkers',
            whySegmentCares: 'Fresh daily batch',
            channel: 'Storefront',
            timingNote: 'Mornings',
            offerType: 'flat',
            flatAmountOff: 0,
            minBasketValue: 0,
            isNonDiscount: true,
            callToAction: 'Ask at billing',
            whyThisIdea: 'Zero discount cost',
          },
        ],
      }),
    });

    const second = await generateSuggestionsWithAI('tenant-malformed', profile, product, redemptions);
    expect(second.aiSource).toBe('live');
    expect(second.segments[0].name).toBe('Recovered Audience');
  });

  it('retries once onto gemini-3.5-flash when primary model returns 503 overload', async () => {
    const err503 = Object.assign(new Error('{"error":{"code":503,"status":"UNAVAILABLE"}}'), {
      status: 503,
    });
    generateContentMock.mockRejectedValueOnce(err503).mockResolvedValueOnce({
      text: JSON.stringify({
        evidenceSummary: 'Based on 4 recorded redemptions with positive contribution.',
        limitationsNote: 'Small sample size cannot prove causation yet.',
        whatWorked: ['Afternoon WhatsApp pickups converted steadily.'],
        whatIsWeakOrRisky: ['Small sample (4 redemptions).'],
        recommendedChanges: ['Lift minimum basket slightly for v2.'],
        proposedV2Title: 'Retried Live V2',
        proposedV2Channel: 'WhatsApp',
        proposedV2PercentageOff: 10,
        proposedV2MinBasket: 250,
      }),
    });

    const { generateOptimizationWithAI } = await import('../../server/geminiService');
    const res = await generateOptimizationWithAI('tenant-503', profile, campaign, redemptions, product);

    expect(res.aiSource).toBe('live');
    expect(res.proposedV2Title).toBe('Retried Live V2');
    expect(generateContentMock).toHaveBeenCalledTimes(2);
    expect(generateContentMock.mock.calls[0][0].model).toBe('gemini-3.5-flash-lite');
    expect(generateContentMock.mock.calls[1][0].model).toBe('gemini-3.5-flash');
  });

  it('aborts upstream request and falls back cleanly on timeout', async () => {
    vi.useFakeTimers();
    let aborted = false;
    generateContentMock.mockImplementationOnce(
      ({ config }: { config?: { abortSignal?: AbortSignal } }) =>
        new Promise((_resolve, reject) => {
          config?.abortSignal?.addEventListener('abort', () => {
            aborted = true;
            reject(new Error('Aborted'));
          });
        }),
    );

    const { generateContentWithAI } = await import('../../server/geminiService');
    const pending = generateContentWithAI('tenant-timeout', profile, product, {
      campaignName: 'Timeout Check',
      goal: 'Verify timeout abort',
      targetSegmentName: 'Local Walk-Ins',
      channel: 'Storefront',
      couponCode: 'TIME10',
      offer: { type: 'percentage', percentageOff: 10, minBasketValue: 185 },
      validityDays: 7,
      refineAction: 'generate',
      platformOnly: 'all',
    });

    await vi.advanceTimersByTimeAsync(16_100);
    const res = await pending;

    expect(aborted).toBe(true);
    expect(res.aiSource).toBe('fallback');
    expect(res.content.whatsapp).toContain('TIME10');
  });

  it('isolates cached AI responses strictly per tenant scopeId', async () => {
    generateContentMock.mockResolvedValue({
      text: JSON.stringify({
        whatsapp: 'Use code SCOPE10 today!',
        instagram: 'Use code SCOPE10 on Instagram!',
        storefront: 'Counter offer SCOPE10',
        posterHeadline: '10% OFF',
        posterSubline: 'Use SCOPE10',
        lastDayReminder: 'Last day for SCOPE10',
      }),
    });

    const { generateContentWithAI } = await import('../../server/geminiService');
    const input = {
      campaignName: 'Cache Isolation',
      goal: 'Check tenant cache keys',
      targetSegmentName: 'Nearby Regulars',
      channel: 'WhatsApp' as const,
      couponCode: 'SCOPE10',
      offer: { type: 'percentage' as const, percentageOff: 10, minBasketValue: 185 },
      validityDays: 7,
      refineAction: 'generate' as const,
      platformOnly: 'all' as const,
    };

    const resA = await generateContentWithAI('tenant-alice', profile, product, input);
    const resA2 = await generateContentWithAI('tenant-alice', profile, product, input);
    const resB = await generateContentWithAI('tenant-bob', profile, product, input);

    expect(resA.aiSource).toBe('live');
    expect(resA2.aiSource).toBe('live');
    expect(resB.aiSource).toBe('live');
    // Alice hit cache on second call, Bob executed a separate request under its own tenant key
    expect(generateContentMock).toHaveBeenCalledTimes(2);
  });
});
