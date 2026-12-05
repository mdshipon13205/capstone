import { useState } from 'react';
import { AuthResponse, clearAuthToken } from './lib/api';
import { BankAccount, UserRole } from './shared/bankingRules';
import { AuthView } from './components/AuthView';
import { DashboardShell } from './components/DashboardShell';
import { LandingPage } from './components/LandingPage';

type AppScreen = 'landing' | 'auth' | 'dashboard';

export default function App() {
  const [screen, setScreen] = useState<AppScreen>('landing');
  const [authRole, setAuthRole] = useState<UserRole>('Customer');
  const [authMode, setAuthMode] = useState<'login' | 'register' | 'forgot'>(
    'login'
  );
  const [sessionUser, setSessionUser] = useState<BankAccount | null>(null);
  const [lowBalanceOnLogin, setLowBalanceOnLogin] = useState(false);

  function handleSelectPortal(
    role: UserRole,
    mode: 'login' | 'register' | 'forgot' = 'login'
  ) {
    setAuthRole(role);
    setAuthMode(mode);
    setScreen('auth');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleAuthenticated(auth: AuthResponse) {
    setSessionUser(auth.user);
    setLowBalanceOnLogin(auth.lowBalanceAlert);
    setScreen('dashboard');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleLoggedOut() {
    clearAuthToken();
    setSessionUser(null);
    setLowBalanceOnLogin(false);
    setScreen('landing');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  if (screen === 'auth') {
    return (
      <AuthView
        key={`${authRole}-${authMode}`}
        initialRole={authRole}
        initialMode={authMode}
        onBackToHome={() => setScreen('landing')}
        onAuthenticated={handleAuthenticated}
      />
    );
  }

  if (screen === 'dashboard' && sessionUser) {
    return (
      <DashboardShell
        initialUser={sessionUser}
        initialLowBalanceAlert={lowBalanceOnLogin}
        onLoggedOut={handleLoggedOut}
      />
    );
  }

  return <LandingPage onSelectPortal={handleSelectPortal} />;
}
