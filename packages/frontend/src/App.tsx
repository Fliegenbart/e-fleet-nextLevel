import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useAuthStore } from '@/store/auth';

// Pages
import LoginPage from '@/pages/LoginPage';
import DashboardPage from '@/pages/dashboard/DashboardPage';
import OnboardingStatusPage from '@/pages/dashboard/OnboardingStatusPage';
import ReimbursementPage from '@/pages/dashboard/ReimbursementPage';
import THGQuotePage from '@/pages/dashboard/THGQuotePage';
import SmartChargingPage from '@/pages/dashboard/SmartChargingPage';
import GamificationPage from '@/pages/dashboard/GamificationPage';
import PoolVehiclesPage from '@/pages/dashboard/PoolVehiclesPage';
import OnboardingWizard from '@/pages/onboarding/OnboardingWizard';

// Layout
import DashboardLayout from '@/components/DashboardLayout';

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public Routes */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/start/:token" element={<OnboardingWizard />} />

        {/* Protected Routes */}
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <DashboardLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<DashboardPage />} />
          <Route path="onboarding" element={<OnboardingStatusPage />} />
          <Route path="reimbursement" element={<ReimbursementPage />} />
          <Route path="thg" element={<THGQuotePage />} />
          <Route path="smart-charging" element={<SmartChargingPage />} />
          <Route path="gamification" element={<GamificationPage />} />
          <Route path="pool-vehicles" element={<PoolVehiclesPage />} />
        </Route>

        {/* Redirect root to dashboard */}
        <Route path="/" element={<Navigate to="/dashboard" replace />} />

        {/* 404 */}
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
