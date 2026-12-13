import React, { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom';
import { apiFetch, getStoredToken, setStoredToken } from './lib/api';
import { LandingPage } from './pages/LandingPage';
import { PublicProfilePage } from './pages/PublicProfilePage';
import { DashboardPage } from './pages/DashboardPage';
import type { AuthUser } from './types';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
  }, [pathname]);
  return null;
}

function RefRedirect() {
  const { code } = useParams();
  return <Navigate to={`/?ref=${encodeURIComponent(code || '')}`} replace />;
}

export function App() {
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);

  useEffect(() => {
    const token = getStoredToken();
    if (!token) return;
    apiFetch<{ user: AuthUser }>('/api/auth/me')
      .then((res) => setCurrentUser(res.user))
      .catch(() => {
        setStoredToken(null);
        setCurrentUser(null);
      });
  }, []);

  const routerBase = (import.meta.env.BASE_URL || '/').replace(/\/+$/, '') || '/';

  return (
    <BrowserRouter basename={routerBase}>
      <ScrollToTop />
      <Routes>
        <Route
          path="/"
          element={<LandingPage currentUser={currentUser} onAuthenticated={setCurrentUser} />}
        />
        <Route path="/ref/:code" element={<RefRedirect />} />
        <Route path="/u/:slug" element={<PublicProfilePage currentUser={currentUser} />} />
        <Route
          path="/dashboard"
          element={<DashboardPage currentUser={currentUser} onUserChange={setCurrentUser} />}
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
