import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Routes, Route, useSearchParams } from 'react-router-dom';
import { Toaster as Sonner } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { AppProvider, useApp } from '@/contexts/AppContext';
import { Layout } from '@/components/layout/Layout';
import { AddTransactionModal } from '@/components/transactions/AddTransactionModal';

const Dashboard = lazy(() => import('@/pages/Dashboard'));
const Transactions = lazy(() => import('@/pages/Transactions'));
const Budgets = lazy(() => import('@/pages/Budgets'));
const Analytics = lazy(() => import('@/pages/Analytics'));
const LoanCalculator = lazy(() => import('@/pages/LoanCalculator'));
const Settings = lazy(() => import('@/pages/Settings'));
const NotFound = lazy(() => import('@/pages/NotFound'));

function ShortcutHandler() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { setShowAddModal, setEditingTransaction, setPrefillTransaction } = useApp();

  useEffect(() => {
    if (searchParams.get('action') === 'add') {
      setEditingTransaction(null);
      setPrefillTransaction(null);
      setShowAddModal(true);
      searchParams.delete('action');
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams, setSearchParams, setShowAddModal, setEditingTransaction, setPrefillTransaction]);

  return null;
}

function PageFallback() {
  return (
    <div className="space-y-4 animate-pulse">
      <div className="h-8 w-40 bg-muted rounded-xl" />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-24 bg-muted rounded-2xl" />
        ))}
      </div>
      <div className="h-64 bg-muted rounded-2xl" />
    </div>
  );
}

const App = () => (
  <TooltipProvider>
    <Sonner position="top-center" richColors />
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <AppProvider>
        <ShortcutHandler />
        <Layout>
          <Suspense fallback={<PageFallback />}>
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/transactions" element={<Transactions />} />
              <Route path="/budgets" element={<Budgets />} />
              <Route path="/analytics" element={<Analytics />} />
              <Route path="/loan-calculator" element={<LoanCalculator />} />
              <Route path="/settings" element={<Settings />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </Layout>
        <AddTransactionModal />
      </AppProvider>
    </BrowserRouter>
  </TooltipProvider>
);

export default App;
