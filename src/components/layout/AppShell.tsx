import { useEffect, useRef, useState, type ReactNode } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  BarChart3,
  BookOpen,
  LayoutDashboard,
  Megaphone,
  Menu,
  RotateCcw,
  Sparkles,
  Store,
  Users,
  X,
} from 'lucide-react';
import { useWorkspace } from '@/context/workspaceStore';
import { BrandMark } from '../BrandMark';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';

interface NavItem {
  to: string;
  label: string;
  step?: string;
  icon: typeof LayoutDashboard;
}

const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Overview', icon: LayoutDashboard },
  { to: '/shop', label: 'Your Shop', step: 'Step 1', icon: Store },
  { to: '/buyers-offers', label: 'Buyers & Offers', step: 'Step 2', icon: Users },
  { to: '/campaigns', label: 'Create Campaign', step: 'Step 3', icon: Megaphone },
  { to: '/sales-improve', label: 'Sales & Improve', step: 'Step 4', icon: BarChart3 },
  { to: '/about', label: 'About MarketMate', icon: BookOpen },
];

const ROUTE_TITLES: Record<string, string> = {
  '/': 'Overview',
  '/shop': 'Step 1 — Your Shop & Products',
  '/buyers-offers': 'Step 2 — Find Buyers & Safe Offers',
  '/campaigns': 'Step 3 — Create & Share Campaign',
  '/sales-improve': 'Step 4 — Sales Ledger & Improve',
  '/about': 'About MarketMate AI',
};

export function AppShell({ children }: { children: ReactNode }) {
  const {
    mode,
    profile,
    authEmail,
    capabilities,
    error,
    clearError,
    resetDemo,
    signOutOrSwitchMode,
  } = useWorkspace();
  const location = useLocation();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [routeAnnouncement, setRouteAnnouncement] = useState('');
  const menuBtnRef = useRef<HTMLButtonElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLDivElement>(null);
  const hasMountedRouteRef = useRef(false);

  const pageTitle = ROUTE_TITLES[location.pathname] ?? 'MarketMate AI';

  useEffect(() => {
    document.title = `${pageTitle} — MarketMate AI`;
    if (hasMountedRouteRef.current) {
      setRouteAnnouncement(`Navigated to ${pageTitle}`);
    } else {
      hasMountedRouteRef.current = true;
    }
    setDrawerOpen(false);
  }, [location.pathname, pageTitle]);

  useEffect(() => {
    if (!drawerOpen) return;
    const prevBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const getFocusable = (): HTMLElement[] => {
      if (!drawerRef.current) return [];
      const selector =
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
      return Array.from(drawerRef.current.querySelectorAll<HTMLElement>(selector)).filter(
        (el) => !el.hasAttribute('hidden') && el.getAttribute('aria-hidden') !== 'true',
      );
    };

    if (closeBtnRef.current) {
      closeBtnRef.current.focus();
    } else {
      const focusables = getFocusable();
      if (focusables[0]) {
        focusables[0].focus();
      } else {
        drawerRef.current?.focus();
      }
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setDrawerOpen(false);
        menuBtnRef.current?.focus();
        return;
      }

      if (e.key === 'Tab') {
        const focusables = getFocusable();
        if (focusables.length === 0) {
          e.preventDefault();
          drawerRef.current?.focus();
          return;
        }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement as HTMLElement | null;
        if (e.shiftKey) {
          if (!active || active === first || !drawerRef.current?.contains(active)) {
            e.preventDefault();
            last.focus();
          }
        } else if (!active || active === last || !drawerRef.current?.contains(active)) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevBodyOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [drawerOpen]);

  const navContent = (
    <div className="flex h-full flex-col justify-between p-4 sm:p-5">
      <div>
        <div className="flex items-center gap-3 px-2 py-2">
          <BrandMark size={36} />
          <div className="min-w-0">
            <p className="text-[21px] font-extrabold leading-none text-[#020202]">MarketMate AI</p>
            <p className="mt-1 text-[14px] font-bold text-[#5C5763]">Profit-Aware Studio</p>
          </div>
        </div>

        <nav aria-label="Main navigation" className="mt-6 space-y-2">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `flex min-h-[46px] items-center justify-between gap-2 rounded-xl px-3.5 py-2 text-[16px] font-bold transition-colors ${
                    isActive
                      ? 'bg-[#C268ED] text-[#020202]'
                      : 'text-[#020202] hover:bg-[#F7F5F9]'
                  }`
                }
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.step && (
                  <span className="shrink-0 whitespace-nowrap rounded-full bg-white/85 px-2.5 py-0.5 text-[14px] font-bold text-[#020202]">
                    {item.step}
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>
      </div>

      <div className="mt-6 space-y-3 border-t border-[#E9E5ED] pt-4">
        <div className="rounded-xl bg-[#F7F5F9] p-3.5 border border-[#E9E5ED] space-y-2">
          <p className="text-[14px] font-bold uppercase tracking-wide text-[#5C5763]">
            Active Workspace
          </p>
          <p className="truncate text-[17px] font-bold text-[#020202]">
            {profile?.name ?? authEmail ?? 'New Shop Setup'}
          </p>
          <div className="flex flex-wrap items-center gap-1.5">
            {mode === 'demo' ? (
              <Badge tone="orange">DEMO DATA</Badge>
            ) : (
              <Badge tone="purple">MY SHOP</Badge>
            )}
            <Badge tone="neutral">
              {capabilities.geminiConfigured ? 'AI: Live Gemini' : 'AI: Fallback Mode'}
            </Badge>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          {mode === 'demo' && (
            <Button variant="secondary" fullWidth onClick={() => void resetDemo()}>
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>Reset Demo Data</span>
            </Button>
          )}
          <Button variant="ghost" fullWidth onClick={() => void signOutOrSwitchMode()}>
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            <span>{mode === 'authenticated' ? 'Sign Out' : 'Switch Shop / Mode'}</span>
          </Button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F7F5F9] text-[#020202] flex">
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {routeAnnouncement}
      </div>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-xl focus:bg-[#020202] focus:px-4 focus:py-2 focus:text-white focus:font-bold"
      >
        Skip to main content
      </a>

      {/* Desktop left sidebar */}
      <aside
        aria-label="Sidebar navigation"
        className="hidden lg:block w-72 shrink-0 border-r border-[#E9E5ED] bg-white"
      >
        <div className="sticky top-0 h-screen overflow-y-auto">{navContent}</div>
      </aside>

      {/* Mobile slide-over drawer */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-40 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation menu"
        >
          <div
            className="fixed inset-0 bg-[#020202]/40"
            onClick={() => {
              setDrawerOpen(false);
              menuBtnRef.current?.focus();
            }}
          />
          <div
            ref={drawerRef}
            tabIndex={-1}
            className="relative z-10 w-76 max-w-[85vw] bg-white h-full overflow-y-auto shadow-xl focus:outline-none"
          >
            <div className="flex justify-end p-2">
              <button
                ref={closeBtnRef}
                type="button"
                aria-label="Close navigation menu"
                onClick={() => {
                  setDrawerOpen(false);
                  menuBtnRef.current?.focus();
                }}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#020202] hover:bg-[#F7F5F9] cursor-pointer"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            {navContent}
          </div>
        </div>
      )}

      {/* Main content area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 border-b border-[#E9E5ED] bg-white/95 backdrop-blur px-5 py-4 sm:px-8">
          <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                ref={menuBtnRef}
                type="button"
                aria-label="Open navigation menu"
                aria-expanded={drawerOpen}
                onClick={() => setDrawerOpen(true)}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[#D6CFE0] bg-white text-[#020202] lg:hidden cursor-pointer"
              >
                <Menu className="h-5 w-5" aria-hidden="true" />
              </button>
              <div className="min-w-0">
                <h1 className="truncate text-[26px] sm:text-[30px] font-bold leading-tight text-[#020202]">
                  {pageTitle}
                </h1>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {mode === 'demo' ? (
                <Badge tone="orange">DEMO DATA — Not real shop sales</Badge>
              ) : (
                <Badge tone="purple">MY SHOP — {authEmail ?? 'Signed In'}</Badge>
              )}
              <NavLink
                to="/sales-improve"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#020202] px-4 py-2 text-[15px] font-bold text-white hover:bg-[#1E1C22]"
              >
                Record a Sale
              </NavLink>
            </div>
          </div>

          <nav
            aria-label="Four-step campaign workflow"
            className="mx-auto mt-3.5 grid max-w-[1200px] grid-cols-2 gap-2 sm:grid-cols-4"
          >
            {[
              { to: '/shop', num: '1', label: 'Your Shop' },
              { to: '/buyers-offers', num: '2', label: 'Buyers & Offers' },
              { to: '/campaigns', num: '3', label: 'Create Campaign' },
              { to: '/sales-improve', num: '4', label: 'Sales & Improve' },
            ].map((step) => (
              <NavLink
                key={step.to}
                to={step.to}
                className={({ isActive }) =>
                  `flex min-h-[44px] items-center gap-2.5 rounded-xl border px-3.5 py-2 text-[15px] font-bold transition-colors ${
                    isActive
                      ? 'border-[#020202] bg-[#F3E2FC] text-[#020202]'
                      : 'border-[#E9E5ED] bg-[#F7F5F9] text-[#5C5763] hover:text-[#020202]'
                  }`
                }
              >
                <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white text-[14px] font-extrabold text-[#020202] border border-[#D6CFE0]">
                  {step.num}
                </span>
                <span className="truncate">{step.label}</span>
              </NavLink>
            ))}
          </nav>
        </header>

        <main id="main-content" className="mx-auto w-full max-w-[1200px] flex-1 p-5 sm:p-8">
          {error && (
            <div
              role="alert"
              className="mb-6 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#F49738] bg-[#FDEBD7] px-4 py-3 text-[16px] font-bold leading-[1.5] text-[#020202]"
            >
              <span>{error}</span>
              <button
                type="button"
                className="underline text-[15px] cursor-pointer"
                onClick={clearError}
              >
                Dismiss
              </button>
            </div>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}
