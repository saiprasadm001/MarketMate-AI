import { describe, expect, it, vi } from 'vitest';

// In-memory Firestore double to test FirestoreRepository tenant isolation
function createFakeFirestore() {
  const store = new Map<string, Record<string, unknown>>();

  const makeDocRef = (path: string) => ({
    async get() {
      const data = store.get(path);
      return {
        exists: Boolean(data),
        data: () => (data ? structuredClone(data) : undefined),
      };
    },
    async set(data: Record<string, unknown>, opts?: { merge?: boolean }) {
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
          return { docs };
        },
      };
    },
  });

  return {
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
});
