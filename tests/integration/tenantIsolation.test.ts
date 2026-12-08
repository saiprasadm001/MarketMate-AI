import { describe, expect, it, vi } from 'vitest';

function assertNoUndefinedValues(value: unknown, path = 'root'): void {
  if (value === undefined) {
    throw new Error(`Firestore invalid undefined value at ${path}`);
  }
  if (Array.isArray(value)) {
    value.forEach((item, i) => assertNoUndefinedValues(item, `${path}[${i}]`));
    return;
  }
  if (value !== null && typeof value === 'object') {
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      assertNoUndefinedValues(v, `${path}.${k}`);
    }
  }
}

// In-memory Firestore double to test FirestoreRepository tenant isolation,
// undefined-field rejection, and targeted document read counts.
function createFakeFirestore() {
  const store = new Map<string, Record<string, unknown>>();
  let readCount = 0;

  const makeDocRef = (path: string) => ({
    async get() {
      readCount += 1;
      const data = store.get(path);
      return {
        exists: Boolean(data),
        data: () => (data ? structuredClone(data) : undefined),
      };
    },
    async set(data: Record<string, unknown>, opts?: { merge?: boolean }) {
      assertNoUndefinedValues(data, path);
      const prev = opts?.merge ? store.get(path) ?? {} : {};
      store.set(path, structuredClone({ ...prev, ...data }));
    },
    async delete() {
      store.delete(path);
    },
    collection(sub: string) {
      return makeCollectionRef(`${path}/${sub}`);
    },
  });

  const makeCollectionRef = (prefix: string) => ({
    doc(id: string) {
      return makeDocRef(`${prefix}/${id}`);
    },
    where(field: string, _op: string, value: unknown) {
      return {
        async get() {
          const docs = [...store.entries()]
            .filter(([key, doc]) => {
              if (!key.startsWith(`${prefix}/`)) return false;
              const rest = key.slice(prefix.length + 1);
              return !rest.includes('/') && doc[field] === value;
            })
            .map(([, doc]) => ({
              data: () => structuredClone(doc),
            }));
          readCount += Math.max(1, docs.length);
          return { docs };
        },
      };
    },
  });

  return {
    resetReads() {
      readCount = 0;
    },
    getReadCount() {
      return readCount;
    },
    collection(name: string) {
      return makeCollectionRef(name);
    },
  };
}

const fakeDb = createFakeFirestore();

vi.mock('../../server/auth', async (importOriginal) => {
  const original = await importOriginal<typeof import('../../server/auth')>();
  return {
    ...original,
    getServerFirestore: () => fakeDb,
  };
});

describe('FirestoreRepository — strict tenant isolation', () => {
  it('prevents User B from reading, updating, or deleting User A resources', async () => {
    const { getRepository } = await import('../../server/repository');

    const repoA = getRepository({ ok: true, mode: 'authenticated', uid: 'user-alice' });
    const repoB = getRepository({ ok: true, mode: 'authenticated', uid: 'user-bob' });

    await repoA.saveProfile({
      name: 'Alice Tea House',
      category: 'Café',
      description: 'Loose leaf teas and scones',
      area: 'Jayanagar',
      currency: 'INR',
      preferredLanguage: 'English',
      tone: 'friendly',
      slowHoursNote: '',
      marginFloorPct: 25,
    });
    const aliceProd = await repoA.createProduct({
      name: 'Masala Chai Pot',
      category: 'Tea',
      sellingPrice: 140,
      unitCost: 40,
      description: 'Fresh pot',
      active: true,
    });

    // User B gets an empty workspace (cannot see Alice's profile or product)
    const bobWs = await repoB.getWorkspace();
    expect(bobWs.profile).toBeNull();
    expect(bobWs.products).toHaveLength(0);

    // User B cannot update or delete Alice's product even by guessing ID
    await expect(repoB.updateProduct(aliceProd.id, { sellingPrice: 1 })).rejects.toThrow(/not found/i);
    await expect(repoB.deleteProduct(aliceProd.id)).rejects.toThrow(/not found/i);

    // Verify Alice's product remains untouched
    const aliceWs = await repoA.getWorkspace();
    expect(aliceWs.products).toHaveLength(1);
    expect(aliceWs.products[0].sellingPrice).toBe(140);
  });

  it('enforces campaign, campaign status, redemption, and segment isolation with targeted Firestore reads', async () => {
    const { getRepository } = await import('../../server/repository');

    const repoA = getRepository({ ok: true, mode: 'authenticated', uid: 'user-alice-2' });
    const repoB = getRepository({ ok: true, mode: 'authenticated', uid: 'user-bob-2' });

    await repoA.saveProfile({
      name: 'Alice Roastery',
      category: 'Café',
      description: 'Fresh filter coffee & snacks',
      area: 'Jayanagar',
      currency: 'INR',
      preferredLanguage: 'English',
      tone: 'friendly',
      slowHoursNote: '3 PM - 5 PM',
      marginFloorPct: 20,
    });
    const prodA = await repoA.createProduct({
      name: 'Filter Coffee',
      category: 'Drinks',
      sellingPrice: 120,
      unitCost: 35,
      description: 'Hot brass davara filter coffee',
      active: true,
    });

    // saveSegments includes optional observedRedemptionsCount: undefined -> stripped safely
    await expect(
      repoA.saveSegments([
        {
          id: 'seg-1',
          name: 'Local Regulars',
          fitReason: 'Lives within walking distance.',
          motivation: 'Quick afternoon coffee.',
          suggestedProductId: prodA.id,
          suggestedProductName: prodA.name,
          preferredChannel: 'WhatsApp',
          messageAngle: 'Fresh brew at 3 PM',
          evidenceLabel: 'Suggested audience',
          observedRedemptionsCount: undefined,
        },
      ]),
    ).resolves.toBeUndefined();

    fakeDb.resetReads();
    const campA = await repoA.createCampaign({
      name: 'Afternoon Filter Coffee',
      goal: 'Lift 3 PM orders',
      productId: prodA.id,
      targetSegmentName: 'Local Regulars',
      channel: 'WhatsApp',
      timingNote: 'Weekdays 3 PM',
      offer: { type: 'percentage', percentageOff: 10, minBasketValue: 120 },
      couponCode: 'ALICE10',
      promoSpend: 100,
      validityDays: 14,
      content: {
        whatsapp: 'Use ALICE10 for 10% off!',
        instagram: 'ALICE10 10% off Filter Coffee',
        storefront: 'Show ALICE10',
        posterHeadline: '10% OFF COFFEE',
        posterSubline: 'Code ALICE10',
        lastDayReminder: 'Last day ALICE10',
      },
    });
    const campaignCreateReads = fakeDb.getReadCount();
    // profile (1) + product (1) + coupon uniqueness query (1) = 3 targeted reads (skips redemptions & other products)
    expect(campaignCreateReads).toBeLessThanOrEqual(4);

    // Duplicate active coupon in Alice's shop fails with 409
    await expect(
      repoA.createCampaign({
        name: 'Dup ALICE10',
        goal: 'Should fail',
        productId: prodA.id,
        targetSegmentName: 'Local Regulars',
        channel: 'WhatsApp',
        timingNote: 'Weekdays',
        offer: { type: 'percentage', percentageOff: 10, minBasketValue: 120 },
        couponCode: 'ALICE10',
        promoSpend: 0,
        validityDays: 7,
        content: campA.content,
      }),
    ).rejects.toThrow(/already active/i);

    // Linked product deletion is blocked (409)
    await expect(repoA.deleteProduct(prodA.id)).rejects.toThrow(/cannot delete a product linked/i);

    // User B cannot read, pause, or record redemptions on Alice's campaign
    expect(await repoB.getCampaign(campA.id)).toBeNull();
    expect(await repoB.getRedemptionsByCampaign(campA.id)).toHaveLength(0);
    await expect(repoB.updateCampaignStatus(campA.id, 'completed')).rejects.toThrow(/not found/i);
    await expect(
      repoB.recordRedemption({
        campaignId: campA.id,
        orderAmount: 240,
        channel: 'WhatsApp',
      }),
    ).rejects.toThrow(/business profile|not found/i);

    // Give User B a profile and still verify cross-tenant campaign access is denied
    await repoB.saveProfile({
      name: 'Bob Bakery',
      category: 'Bakery',
      description: 'Across town bakery',
      area: 'BTM',
      currency: 'INR',
      preferredLanguage: 'English',
      tone: 'friendly',
      slowHoursNote: '',
      marginFloorPct: 20,
    });
    await expect(
      repoB.recordRedemption({
        campaignId: campA.id,
        orderAmount: 240,
        channel: 'WhatsApp',
      }),
    ).rejects.toThrow(/not found/i);

    // Alice records a redemption using strictly targeted reads (profile + campaign + product = 3 reads)
    fakeDb.resetReads();
    const redA = await repoA.recordRedemption({
      campaignId: campA.id,
      orderAmount: 240,
      channel: 'WhatsApp',
      note: 'Two coffees',
    });
    expect(redA.couponCode).toBe('ALICE10');
    expect(fakeDb.getReadCount()).toBe(3);

    // Alice can pause her own campaign while Bob cannot
    const completed = await repoA.updateCampaignStatus(campA.id, 'completed');
    expect(completed.status).toBe('completed');
  });

  it('persists DemoRepository state across separate serverless handler instances without leaking across sessions or tenants', async () => {
    const { getRepository } = await import('../../server/repository');

    // Simulate /api/products instance creating a product in Demo Session A
    const demoProductsInstance = getRepository({
      ok: true,
      mode: 'demo',
      uid: 'demo-merchant',
      demoSessionId: 'demo-session-alpha',
    });
    const createdProduct = await demoProductsInstance.createProduct({
      name: 'Cross-Lambda Croissant',
      category: 'Pastry',
      sellingPrice: 180,
      unitCost: 65,
      description: 'Fresh test item',
      active: true,
    });

    // Simulate a separate /api/suggestions or /api/workspace serverless instance
    const demoSuggestionsInstance = getRepository({
      ok: true,
      mode: 'demo',
      uid: 'demo-merchant',
      demoSessionId: 'demo-session-alpha',
    });
    const fetchedProduct = await demoSuggestionsInstance.getProduct(createdProduct.id);
    expect(fetchedProduct?.name).toBe('Cross-Lambda Croissant');

    // Different Demo session ID stays completely isolated
    const demoSessionB = getRepository({
      ok: true,
      mode: 'demo',
      uid: 'demo-merchant',
      demoSessionId: 'demo-session-beta',
    });
    expect(await demoSessionB.getProduct(createdProduct.id)).toBeNull();
  });
});
