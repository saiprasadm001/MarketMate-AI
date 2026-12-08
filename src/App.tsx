import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/layout/AppShell';
import { OnboardingView } from './components/workflow/OnboardingView';
import { WorkspaceProvider } from './context/WorkspaceContext';
import { useWorkspace } from './context/workspaceStore';

const OverviewPage = lazy(() =>
  import('./pages/OverviewPage').then((m) => ({ default: m.OverviewPage })),
);
const ShopPage = lazy(() =>
  import('./pages/ShopPage').then((m) => ({ default: m.ShopPage })),
);
const BuyersOffersPage = lazy(() =>
  import('./pages/BuyersOffersPage').then((m) => ({ default: m.BuyersOffersPage })),
);
const CampaignsPage = lazy(() =>
  import('./pages/CampaignsPage').then((m) => ({ default: m.CampaignsPage })),
);
const SalesImprovePage = lazy(() =>
  import('./pages/SalesImprovePage').then((m) => ({ default: m.SalesImprovePage })),
);
const AboutPage = lazy(() =>
  import('./pages/AboutPage').then((m) => ({ default: m.AboutPage })),
);

function RouteFallback() {
  return (
    <div className="rounded-2xl border border-[#E9E5ED] bg-white p-6" role="status" aria-live="polite">
      <p className="text-lg font-bold text-[#020202]">Loading page...</p>
    </div>
  );
}

function AppRoutes() {
  const { mode, loading, profile } = useWorkspace();

  if (mode === 'unselected') {
    return <OnboardingView />;
  }

  if (loading && !profile) {
    return (
      <div className="min-h-screen bg-[#F7F5F9] flex items-center justify-center p-6">
        <p className="text-xl font-bold text-[#020202]" role="status" aria-live="polite">
          Loading your workspace...
        </p>
      </div>
    );
  }

  return (
    <AppShell>
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          <Route path="/" element={profile ? <OverviewPage /> : <Navigate to="/shop" replace />} />
          <Route path="/shop" element={<ShopPage />} />
          <Route path="/buyers-offers" element={<BuyersOffersPage />} />
          <Route path="/campaigns" element={<CampaignsPage />} />
          <Route path="/sales-improve" element={<SalesImprovePage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </AppShell>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <WorkspaceProvider>
        <AppRoutes />
      </WorkspaceProvider>
    </BrowserRouter>
  );
}

export default App;
