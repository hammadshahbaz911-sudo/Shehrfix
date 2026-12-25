import { lazy, Suspense } from 'react';
import { BrowserRouter, Route, Routes, Navigate } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Layout } from './components/Layout';

const CityMapPage = lazy(() =>
  import('./pages/CityMapPage').then((m) => ({ default: m.CityMapPage })),
);
const ReportIssuePage = lazy(() =>
  import('./pages/ReportIssuePage').then((m) => ({ default: m.ReportIssuePage })),
);
const MyReportsPage = lazy(() =>
  import('./pages/MyReportsPage').then((m) => ({ default: m.MyReportsPage })),
);
const CommandCenterPage = lazy(() =>
  import('./pages/CommandCenterPage').then((m) => ({ default: m.CommandCenterPage })),
);
const ImpactPlannerPage = lazy(() =>
  import('./pages/ImpactPlannerPage').then((m) => ({ default: m.ImpactPlannerPage })),
);

function PageLoader() {
  return (
    <div className="flex h-full min-h-[320px] items-center justify-center bg-[#f4f6f9]">
      <div className="text-center">
        <div className="mx-auto h-7 w-7 animate-spin rounded-full border-2 border-slate-300 border-t-teal-600" />
        <p className="mt-2.5 text-xs font-medium text-slate-500">Loading view…</p>
      </div>
    </div>
  );
}

export function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <BrowserRouter>
          <Layout>
            <Suspense fallback={<PageLoader />}>
              <Routes>
                <Route path="/" element={<CityMapPage />} />
                <Route path="/report" element={<ReportIssuePage />} />
                <Route path="/my-reports" element={<MyReportsPage />} />
                <Route path="/admin" element={<CommandCenterPage />} />
                <Route path="/planner" element={<ImpactPlannerPage />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          </Layout>
        </BrowserRouter>
      </AppProvider>
    </ErrorBoundary>
  );
}

export default App;
