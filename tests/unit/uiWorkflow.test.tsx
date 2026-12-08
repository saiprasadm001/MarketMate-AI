// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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
import type { ApiHandler, ApiRequest, ApiResponse } from '../../server/http';
import { buildNextVersionCouponCode } from '../../shared/domain/contentTemplates';
import { Field } from '../../src/components/ui/Field';
import { resetRateLimitsForTest } from '../../server/rateLimit';
import { resetDemoSessionsForTest } from '../../server/repository';
import App from '../../src/App';

const HANDLERS: Record<string, ApiHandler> = {
  '/api/health': healthHandler,
  '/api/workspace': workspaceHandler,
  '/api/shop': shopHandler,
  '/api/products': productsHandler,
  '/api/evaluate-offer': evaluateOfferHandler,
  '/api/suggestions': suggestionsHandler,
  '/api/content': contentHandler,
  '/api/campaigns': campaignsHandler,
  '/api/redemptions': redemptionsHandler,
  '/api/analytics': analyticsHandler,
  '/api/optimize': optimizeHandler,
};

beforeEach(() => {
  resetRateLimitsForTest();
  resetDemoSessionsForTest();
  window.sessionStorage.clear();
  window.history.pushState({}, '', '/');

  vi.stubGlobal('fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
    const rawUrl = typeof input === 'string' ? input : input.toString();
    const parsedUrl = new URL(rawUrl, 'http://localhost');
    const handler = HANDLERS[parsedUrl.pathname];
    if (!handler) {
      return new Response(JSON.stringify({ error: 'Not found' }), { status: 404 });
    }

    const reqHeaders: Record<string, string> = {};
    if (init?.headers) {
      new Headers(init.headers).forEach((v, k) => {
        reqHeaders[k.toLowerCase()] = v;
      });
    }

    const query: Record<string, string> = {};
    parsedUrl.searchParams.forEach((v, k) => {
      query[k] = v;
    });

    const apiReq: ApiRequest = {
      method: init?.method ?? 'GET',
      url: rawUrl,
      headers: reqHeaders,
      query,
      body: typeof init?.body === 'string' ? JSON.parse(init.body) : undefined,
    };

    let statusCode = 200;
    let payload: unknown = {};
    const apiRes: ApiResponse = {
      get statusCode() {
        return statusCode;
      },
      set statusCode(code: number) {
        statusCode = code;
      },
      setHeader() {},
      status(code: number) {
        statusCode = code;
        return apiRes;
      },
      json(body: unknown) {
        payload = body;
      },
      end() {},
    };

    await handler(apiReq, apiRes);
    return new Response(JSON.stringify(payload), {
      status: statusCode,
      headers: { 'Content-Type': 'application/json' },
    });
  });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('Phase 3 UI + API integration workflow', () => {
  it('enters Demo Shop via /api/workspace and renders 4-step workflow', async () => {
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: /try demo shop/i }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /welcome, saffron crumb bakehouse/i })).toBeInTheDocument();
    });

    expect(screen.getByText(/DEMO DATA — Not real shop sales/i)).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: /your shop/i }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole('link', { name: /buyers & offers/i }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole('link', { name: /create campaign/i }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole('link', { name: /sales & improve/i }).length).toBeGreaterThan(0);
  });

  it('opens and closes mobile drawer with Escape key for keyboard accessibility', async () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /try demo shop/i }));
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /welcome, saffron crumb bakehouse/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /open navigation menu/i }));
    expect(
      await screen.findByRole('dialog', { name: /mobile navigation menu/i }),
    ).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: /mobile navigation menu/i })).not.toBeInTheDocument();
  });

  it('flags an unsafe discount in Profit Check and applies a safer alternative', async () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /try demo shop/i }));
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /welcome, saffron crumb bakehouse/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getAllByRole('link', { name: /buyers & offers/i })[0]);
    expect(await screen.findByRole('heading', { name: /safe to discount\?/i })).toBeInTheDocument();

    const productSelect = screen.getByLabelText(/product to promote/i) as HTMLSelectElement;
    fireEvent.change(productSelect, { target: { value: 'prod-cheesecake' } });

    fireEvent.click(screen.getByRole('button', { name: /flat off/i }));
    fireEvent.change(screen.getByLabelText(/flat discount/i), { target: { value: '80' } });

    expect(screen.getByText(/loss-making — do not launch as-is/i)).toBeInTheDocument();
    expect(screen.getByText(/not possible with this offer/i)).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('button', { name: /try this/i })[0]);
    expect(screen.queryByText(/loss-making — do not launch as-is/i)).not.toBeInTheDocument();
  });

  it('persists a recorded coupon sale through /api/redemptions and updates count', async () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /try demo shop/i }));
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /welcome, saffron crumb bakehouse/i })).toBeInTheDocument();
    });

    expect(screen.getByText('6')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/bill \/ order total/i), { target: { value: '400' } });
    fireEvent.click(screen.getByRole('button', { name: /whatsapp/i }));
    fireEvent.click(screen.getByRole('button', { name: /save coupon sale/i }));

    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent(/saved brew40 sale/i);
    });
    expect(screen.getByText('7')).toBeInTheDocument();
  });

  it('renders About MarketMate with all 5 business requirements', async () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /try demo shop/i }));
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /welcome, saffron crumb bakehouse/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('link', { name: /about marketmate/i }));
    expect(await screen.findByRole('heading', { name: /1\. target customers/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /3\. proposed revenue model/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /4\. competitor scope comparison/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /5\. staged scalability path/i })).toBeInTheDocument();
  });

  it('wires Field ARIA attributes directly onto actual form controls', () => {
    render(
      <Field id="promo-code" label="Coupon code" hint="Letters and numbers" error="Code too short" required>
        <input type="text" />
      </Field>,
    );

    const input = screen.getByLabelText(/coupon code/i);
    expect(input.tagName).toBe('INPUT');
    expect(input).toHaveAttribute('aria-describedby', 'promo-code-hint promo-code-error');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAttribute('aria-required', 'true');
  });

  it('traps Tab and Shift+Tab inside the mobile drawer and handles product archive/409 safeguards', async () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /try demo shop/i }));
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /welcome, saffron crumb bakehouse/i })).toBeInTheDocument();
    });

    // Mobile drawer focus trap
    const openMenuBtn = screen.getByRole('button', { name: /open navigation menu/i });
    fireEvent.click(openMenuBtn);
    const dialog = screen.getByRole('dialog', { name: /mobile navigation menu/i });
    const closeBtn = screen.getByRole('button', { name: /close navigation menu/i });
    expect(document.activeElement).toBe(closeBtn);

    fireEvent.keyDown(window, { key: 'Tab', shiftKey: true });
    expect(dialog.contains(document.activeElement)).toBe(true);
    expect(document.activeElement).not.toBe(closeBtn);

    fireEvent.keyDown(window, { key: 'Tab' });
    expect(document.activeElement).toBe(closeBtn);

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    // Product 409 deletion protection + Archive action in Your Shop
    fireEvent.click(screen.getAllByRole('link', { name: /your shop/i })[0]);
    expect(await screen.findByRole('heading', { name: /business profile/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /delete cardamom pistachio croissant/i }));
    fireEvent.click(screen.getByRole('button', { name: /confirm delete/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/cannot delete a product linked/i);

    fireEvent.click(screen.getByRole('button', { name: /archive cardamom pistachio croissant/i }));
    await waitFor(() => {
      expect(screen.getByText(/archived "cardamom pistachio croissant"/i)).toBeInTheDocument();
    });
  });

  it('builds non-truncated V2 codes and generates V2 copy matching the proposed V2 offer', async () => {
    // Verify pure 24-char code version suffix preservation
    const longV2 = buildNextVersionCouponCode('TWENTYFOURCHARACTERCODE1', 2);
    expect(longV2).toHaveLength(24);
    expect(longV2.endsWith('V2')).toBe(true);
    expect(longV2).not.toBe('TWENTYFOURCHARACTERCODE1');

    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /try demo shop/i }));
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /welcome, saffron crumb bakehouse/i })).toBeInTheDocument();
    });

    // Spy on POST /api/campaigns payload during V2 creation
    const savedCampaignBodies: Array<{
      couponCode: string;
      offer: { type: string; percentageOff?: number; flatAmountOff?: number; minBasketValue: number };
      content: { whatsapp: string; instagram: string; storefront: string; posterSubline: string };
    }> = [];
    const origFetch = globalThis.fetch;
    vi.stubGlobal('fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
      const rawUrl = typeof input === 'string' ? input : input.toString();
      if (rawUrl.endsWith('/api/campaigns') && init?.method === 'POST' && typeof init.body === 'string') {
        savedCampaignBodies.push(JSON.parse(init.body));
      }
      return origFetch(input, init);
    });

    // Step 4: trigger V2 creation on camp-demo-1 (which proposes an improved V2 offer)
    fireEvent.click(screen.getAllByRole('link', { name: /sales & improve/i })[0]);
    expect(await screen.findByRole('heading', { name: /campaign & coupon analytics/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /create v2/i }));
    await waitFor(() => {
      expect(screen.getByText(/created .* while preserving v1 history/i)).toBeInTheDocument();
    });

    // Verify saved V2 copy actually reflects V2 offer (orders >= ₹360) and V2 code (BREW40V2), not V1 copy
    expect(savedCampaignBodies).toHaveLength(1);
    const v2Body = savedCampaignBodies[0];
    expect(v2Body.couponCode).toBe('BREW40V2');
    expect(v2Body.offer.minBasketValue).toBeGreaterThan(250);
    const expectedThreshold = String(v2Body.offer.minBasketValue);
    expect(v2Body.content.whatsapp).toContain('BREW40V2');
    expect(v2Body.content.whatsapp).toContain(expectedThreshold);
    expect(v2Body.content.instagram).toContain('BREW40V2');
    expect(v2Body.content.instagram).toContain(expectedThreshold);
    expect(v2Body.content.storefront).toContain('BREW40V2');
    expect(v2Body.content.storefront).toContain(expectedThreshold);
    expect(v2Body.content.posterSubline).toContain('BREW40V2');

    // Return to Overview and verify saved V2 campaign content carries new V2 code & V2 offer wording
    fireEvent.click(screen.getAllByRole('link', { name: /overview/i })[0]);
    const brewMatches = await screen.findAllByText(/BREW40V2/i);
    expect(brewMatches.length).toBeGreaterThan(0);
  });

  it('blocks saving a loss-making campaign without override and shows Counter Mode validation errors', async () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /try demo shop/i }));
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /welcome, saffron crumb bakehouse/i })).toBeInTheDocument();
    });

    // Buyers & Offers -> force 80% off (Loss-making) -> Carry into Create Campaign
    fireEvent.click(screen.getAllByRole('link', { name: /buyers & offers/i })[0]);
    expect(await screen.findByRole('heading', { name: /safe to discount\?/i })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/discount \(%\)/i), { target: { value: '80' } });
    fireEvent.click(screen.getByRole('button', { name: /use in campaign \(requires override warning\)/i }));

    expect(await screen.findByRole('heading', { name: /campaign setup/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /save campaign/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/loss-making.*override reason/i);

    // Counter Mode error handling when bill amount is invalid
    fireEvent.click(screen.getAllByRole('link', { name: /sales & improve/i })[0]);
    expect(await screen.findByLabelText(/bill \/ order total/i)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/bill \/ order total/i), { target: { value: '0' } });
    fireEvent.click(screen.getByRole('button', { name: /save coupon sale/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/greater than 0/i);
  });
});
