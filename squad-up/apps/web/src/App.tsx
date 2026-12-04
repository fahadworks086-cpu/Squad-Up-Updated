import React from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import DashboardLayout from './components/layout/DashboardLayout';
import { ToastContainer } from './components/ui/Toast';
import LoginPage from './pages/auth/LoginPage';
import SignupPage from './pages/auth/SignupPage';
import DashboardPage from './pages/dashboard/DashboardPage';
import HomePage from './pages/home/HomePage';
import CommunitiesPage from './pages/communities/CommunitiesPage';
import TournamentsPage from './pages/tournaments/TournamentsPage';
import TournamentRegistrationPage from './pages/tournaments/TournamentRegistrationPage';
import TeamsPage from './pages/teams/TeamsPage';
import PlayersPage from './pages/players/PlayersPage';
import FixturesPage from './pages/fixtures/FixturesPage';
import VenuesPage from './pages/venues/VenuesPage';
import MatchCenterPage from './pages/matches/MatchCenterPage';
import RefereesPage from './pages/referees/RefereesPage';
import PaymentsPage from './pages/payments/PaymentsPage';
import AnalyticsPage from './pages/analytics/AnalyticsPage';
import ProfilePage from './pages/profile/ProfilePage';
import QuickMatchPage from './pages/quick-match/QuickMatchPage';
import InboxPage from './pages/chat/InboxPage';
import { useAuthStore } from './stores/authStore';
import { GlobalErrorBoundary } from './components/GlobalErrorBoundary';
import SplashScreen from './components/common/SplashScreen';
import SwipeBackIndicator from './components/common/SwipeBackIndicator';

function ProtectedRoute({ children, allowedRoles }: { children: React.ReactNode, allowedRoles?: string[] }) {
  const { isAuthenticated, isInitialized, user } = useAuthStore();
  const location = useLocation();

  // Wait until the stored token has been checked. Without this, a page refresh
  // looks "logged out" for a moment and redirects to the login page.
  if (!isInitialized) {
    return null;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (allowedRoles && user && !allowedRoles.includes(user.role)) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
}

export default function App() {
  const { isInitialized, checkAuth } = useAuthStore();
  const [splashFinished, setSplashFinished] = React.useState(false);

  React.useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  const showSplash = !splashFinished || !isInitialized;

  return (
    <>
      {showSplash && (
        <SplashScreen onFinish={() => setSplashFinished(true)} />
      )}
      <div className={showSplash ? 'hidden' : 'block'}>
        <GlobalErrorBoundary>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
        <Route path="/tournaments/:id/register" element={<ProtectedRoute><TournamentRegistrationPage /></ProtectedRoute>} />
        
        <Route path="/" element={<ProtectedRoute><DashboardLayout /></ProtectedRoute>}>
          <Route index element={<HomePage />} />
          <Route path="dashboard" element={<ProtectedRoute allowedRoles={['SUPER_ADMIN', 'ADMIN', 'CAPTAIN']}><DashboardPage /></ProtectedRoute>} />
          <Route path="clubs" element={<CommunitiesPage />} />
          <Route path="communities" element={<Navigate to="/clubs" replace />} />
          <Route path="tournaments" element={<TournamentsPage />} />
          <Route path="teams" element={<TeamsPage />} />
          <Route path="players" element={<PlayersPage />} />
          <Route path="fixtures" element={<FixturesPage />} />
          <Route path="quick-match" element={<QuickMatchPage />} />
          <Route path="inbox" element={<InboxPage />} />
          <Route path="chat" element={<Navigate to="/inbox" replace />} />
          <Route path="venues" element={<ProtectedRoute allowedRoles={['SUPER_ADMIN', 'ADMIN']}><VenuesPage /></ProtectedRoute>} />
          <Route path="referees" element={<RefereesPage />} />
          <Route path="payments" element={<ProtectedRoute><PaymentsPage /></ProtectedRoute>} />
          <Route path="analytics" element={<ProtectedRoute allowedRoles={['SUPER_ADMIN', 'ADMIN']}><AnalyticsPage /></ProtectedRoute>} />
          <Route path="settings" element={<ProfilePage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="matches/:id" element={<MatchCenterPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
        <SwipeBackIndicator />
        <ToastContainer />
      </GlobalErrorBoundary>
    </div>
    </>
  );
}
