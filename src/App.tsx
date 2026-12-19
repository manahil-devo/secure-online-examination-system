import { useEffect, useState } from 'react';
import { apiRequest, clearSessionCredentials } from './lib/api';
import type { PublicOverview, User } from './types';
import { LandingPage } from './components/LandingPage';
import { AuthView, type AuthMode } from './components/AuthView';
import { StudentPortal } from './components/StudentPortal';
import { AdminPortal } from './components/AdminPortal';

type Screen = 'home' | 'auth' | 'portal';

export default function App() {
  const [screen, setScreen] = useState<Screen>('home');
  const [authMode, setAuthMode] = useState<AuthMode>('student-login');
  const [user, setUser] = useState<User | null>(null);
  const [overview, setOverview] = useState<PublicOverview | null>(null);

  async function fetchOverview() {
    try {
      const data = await apiRequest<PublicOverview>('/api/public/overview');
      setOverview(data);
    } catch {
      // Keep UI functional even if overview momentarily retries
    }
  }

  useEffect(() => {
    void fetchOverview();
  }, []);

  async function handleLogout() {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch {
      // Ignore if session already expired
    }
    clearSessionCredentials();
    setUser(null);
    setScreen('home');
    void fetchOverview();
  }

  function openAuth(mode: AuthMode) {
    setAuthMode(mode);
    setScreen('auth');
  }

  if (screen === 'portal' && user) {
    if (user.role === 'admin') {
      return <AdminPortal user={user} onLogout={() => void handleLogout()} />;
    }
    return <StudentPortal user={user} onLogout={() => void handleLogout()} />;
  }

  if (screen === 'auth') {
    return (
      <AuthView
        mode={authMode}
        adminSetupRequired={Boolean(overview?.adminSetupRequired)}
        onModeChange={setAuthMode}
        onBackHome={() => {
          setScreen('home');
          void fetchOverview();
        }}
        onAuthSuccess={(authenticatedUser, adminSetupCompleted) => {
          setUser(authenticatedUser);
          if (adminSetupCompleted && overview) {
            setOverview({ ...overview, adminSetupRequired: false });
          }
          setScreen('portal');
        }}
      />
    );
  }

  return <LandingPage overview={overview} onNavigateAuth={openAuth} />;
}
