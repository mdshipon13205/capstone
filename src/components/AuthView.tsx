import { FormEvent, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import { AuthResponse, bankingApi, setAuthToken } from '../lib/api';
import {
  Gender,
  UserRole,
  getRoleDisplayName,
  isValidDOB,
  isValidEmail,
  isValidName,
  isValidPhone,
  isValidUsername,
  validatePasswordStrength,
} from '../shared/bankingRules';

interface AuthViewProps {
  initialRole: UserRole;
  initialMode: 'login' | 'register' | 'forgot';
  onBackToHome: () => void;
  onAuthenticated: (auth: AuthResponse) => void;
}

const ROLE_OPTIONS: Array<{ role: UserRole; label: string; demoEmail: string }> = [
  { role: 'Admin', label: 'Admin / Manager', demoEmail: 'admin@bank.com' },
  { role: 'Cashier', label: 'Cashier / Teller', demoEmail: 'cashier@bank.com' },
  { role: 'AccountOfficer', label: 'Account Auditor', demoEmail: 'officer@bank.com' },
  { role: 'Customer', label: 'Customer', demoEmail: 'rahim@gmail.com' },
];

export function AuthView({
  initialRole,
  initialMode,
  onBackToHome,
  onAuthenticated,
}: AuthViewProps) {
  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>(initialMode);
  const [selectedRole, setSelectedRole] = useState<UserRole>(initialRole);

  // Login state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPass, setShowLoginPass] = useState(false);

  // Register state (Customer only)
  const [regName, setRegName] = useState('');
  const [regDob, setRegDob] = useState('');
  const [regGender, setRegGender] = useState<Gender>('Male');
  const [regPhone, setRegPhone] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regAddress, setRegAddress] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regDeposit, setRegDeposit] = useState('1000');
  const [showRegPass, setShowRegPass] = useState(false);

  // Forgot/Reset Password state
  const [forgotStep, setForgotStep] = useState<'verify' | 'reset' | 'done'>('verify');
  const [forgotAccNum, setForgotAccNum] = useState('');
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotDob, setForgotDob] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [verifiedHolder, setVerifiedHolder] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showNewPass, setShowNewPass] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const passwordChecks = validatePasswordStrength(
    mode === 'register' ? regPassword : newPassword
  );

  async function handleLoginSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (!isValidEmail(loginEmail.trim())) {
      setError(
        'Please enter a valid email address (e.g., user@gmail.com or 253-35-156@diu.edu.bd).'
      );
      return;
    }
    if (!loginPassword) {
      setError('Please enter your password.');
      return;
    }

    setLoading(true);
    try {
      const res = await bankingApi.login({
        email: loginEmail.trim(),
        password: loginPassword,
        expectedRole: selectedRole,
      });
      setAuthToken(res.token);
      onAuthenticated(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed.');
    } finally {
      setLoading(false);
    }
  }

  async function handleRegisterSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (!isValidName(regName)) {
      setError('Full name must contain letters and spaces only.');
      return;
    }
    if (!isValidDOB(regDob.trim())) {
      setError('Date of Birth must be a valid calendar date in DD/MM/YYYY format.');
      return;
    }
    if (!isValidPhone(regPhone.trim())) {
      setError('Phone number must be exactly 11 digits (0-9).');
      return;
    }
    if (!isValidEmail(regEmail.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!regAddress.trim()) {
      setError('Full address cannot be empty.');
      return;
    }
    if (!isValidUsername(regUsername.trim())) {
      setError('Username must be at least 4 characters with no spaces or commas.');
      return;
    }
    const passValidation = validatePasswordStrength(regPassword);
    if (!passValidation.valid) {
      setError(passValidation.errors.join(' '));
      return;
    }
    const initialDeposit = Number(regDeposit);
    if (!Number.isFinite(initialDeposit) || initialDeposit < 0) {
      setError('Initial deposit must be a valid non-negative amount.');
      return;
    }

    setLoading(true);
    try {
      const res = await bankingApi.registerCustomer({
        name: regName.trim(),
        dateOfBirth: regDob.trim(),
        gender: regGender,
        phone: regPhone.trim(),
        email: regEmail.trim(),
        address: regAddress.trim(),
        username: regUsername.trim(),
        password: regPassword,
        initialDeposit,
      });
      setAuthToken(res.token);
      onAuthenticated(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyIdentity(e: FormEvent) {
    e.preventDefault();
    setError(null);

    const accNum = Number(forgotAccNum);
    if (!Number.isInteger(accNum) || accNum <= 0) {
      setError('Please enter a valid numeric Account Number.');
      return;
    }
    if (!isValidEmail(forgotEmail.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!isValidDOB(forgotDob.trim())) {
      setError('Date of Birth must be in DD/MM/YYYY format.');
      return;
    }

    setLoading(true);
    try {
      const res = await bankingApi.verifyForgotIdentity({
        accountNumber: accNum,
        email: forgotEmail.trim(),
        dateOfBirth: forgotDob.trim(),
      });
      setResetToken(res.resetToken);
      setVerifiedHolder(`${res.accountName} (#${res.accountNumber})`);
      setForgotStep('reset');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Identity verification failed.'
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleCompletePasswordReset(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const check = validatePasswordStrength(newPassword);
    if (!check.valid) {
      setError(check.errors.join(' '));
      return;
    }

    setLoading(true);
    try {
      const res = await bankingApi.resetForgottenPassword({
        resetToken,
        newPassword,
      });
      setForgotStep('done');
      setNotice(res.message);
      setNewPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Password reset failed.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <button
            type="button"
            onClick={onBackToHome}
            className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 transition-colors hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Meridian Bank
          </button>
          <span className="font-display text-base font-bold text-slate-900">
            Meridian Bank
          </span>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl grid-cols-1 gap-8 px-6 py-10 lg:grid-cols-12">
        {/* Left Context Column */}
        <div className="space-y-6 lg:col-span-5">
          <div className="rounded-2xl bg-slate-900 p-7 text-white">
            <div className="flex items-center gap-2 text-xs font-medium text-blue-300">
              <ShieldCheck className="h-4 w-4" />
              <span>Encrypted Banking Gateway</span>
            </div>
            <h1 className="mt-3 font-display text-2xl font-bold tracking-tight">
              {mode === 'login'
                ? getRoleDisplayName(selectedRole)
                : mode === 'register'
                  ? 'Customer Account Registration'
                  : 'Account Identity & Password Recovery'}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">
              {mode === 'login'
                ? 'Sign in with your registered email and password. Sessions verify role permissions on every request.'
                : mode === 'register'
                  ? 'Open a personal customer account with validated identity details and an immediate opening ledger deposit.'
                  : 'Verify your Account Number, registered Email Address, and Date of Birth to reset your password securely.'}
            </p>

            <div className="mt-6 border-t border-slate-800 pt-5">
              <p className="text-xs font-semibold text-slate-300">
                Migrated Account Directory (Emails)
              </p>
              <div className="mt-3 space-y-2 text-xs">
                {ROLE_OPTIONS.map((item) => (
                  <div
                    key={item.role}
                    className="flex items-center justify-between rounded-lg bg-slate-800/70 px-3 py-2"
                  >
                    <span className="text-slate-300">{item.label}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedRole(item.role);
                        setMode('login');
                        setLoginEmail(item.demoEmail);
                        setError(null);
                      }}
                      className="font-mono text-blue-300 hover:text-blue-200 hover:underline"
                    >
                      {item.demoEmail}
                    </button>
                  </div>
                ))}
                <div className="flex items-center justify-between rounded-lg bg-slate-800/70 px-3 py-2">
                  <span className="text-slate-300">Low-Balance Customer</span>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedRole('Customer');
                      setMode('login');
                      setLoginEmail('karim@gmail.com');
                      setError(null);
                    }}
                    className="font-mono text-blue-300 hover:text-blue-200 hover:underline"
                  >
                    karim@gmail.com
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Interactive Auth Card */}
        <div className="lg:col-span-7">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
            {/* Mode Switcher */}
            <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-5">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                }}
                className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                  mode === 'login'
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setSelectedRole('Customer');
                  setError(null);
                  setNotice(null);
                }}
                className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                  mode === 'register'
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                Register Customer
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('forgot');
                  setForgotStep('verify');
                  setError(null);
                  setNotice(null);
                }}
                className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                  mode === 'forgot'
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                Reset Password
              </button>
            </div>

            {error && (
              <div
                role="alert"
                className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
              >
                {error}
              </div>
            )}

            {notice && (
              <div
                role="status"
                className="mt-5 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{notice}</span>
              </div>
            )}

            {mode === 'login' && (
              <form onSubmit={handleLoginSubmit} className="mt-6 space-y-5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Portal Role
                  </label>
                  <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {ROLE_OPTIONS.map((opt) => (
                      <button
                        key={opt.role}
                        type="button"
                        onClick={() => {
                          setSelectedRole(opt.role);
                          setError(null);
                        }}
                        className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                          selectedRole === opt.role
                            ? 'border-blue-700 bg-blue-50 text-blue-800'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="login-email"
                    className="block text-sm font-medium text-slate-700"
                  >
                    Email Address
                  </label>
                  <input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    required
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="name@bank.com"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-700 focus:ring-2 focus:ring-blue-700/20 focus:outline-none"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="login-password"
                      className="block text-sm font-medium text-slate-700"
                    >
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setMode('forgot');
                        setForgotStep('verify');
                        setError(null);
                      }}
                      className="text-xs font-medium text-blue-700 hover:underline"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative mt-1.5">
                    <input
                      id="login-password"
                      type={showLoginPass ? 'text' : 'password'}
                      autoComplete="current-password"
                      required
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full rounded-lg border border-slate-300 py-2.5 pr-11 pl-3.5 text-sm text-slate-900 focus:border-blue-700 focus:ring-2 focus:ring-blue-700/20 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPass((v) => !v)}
                      aria-label={
                        showLoginPass ? 'Hide password' : 'Show password'
                      }
                      className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-500 hover:text-slate-800"
                    >
                      {showLoginPass ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-60"
                >
                  {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                  Sign In as {ROLE_OPTIONS.find((r) => r.role === selectedRole)?.label}
                </button>
              </form>
            )}

            {mode === 'register' && (
              <form onSubmit={handleRegisterSubmit} className="mt-6 space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="reg-name"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Full Name (Letters only)
                    </label>
                    <input
                      id="reg-name"
                      type="text"
                      required
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      placeholder="Tariqul Islam"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-700 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="reg-dob"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Date of Birth (DD/MM/YYYY)
                    </label>
                    <input
                      id="reg-dob"
                      type="text"
                      required
                      value={regDob}
                      onChange={(e) => setRegDob(e.target.value)}
                      placeholder="15/08/2001"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-blue-700 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="reg-gender"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Gender
                    </label>
                    <select
                      id="reg-gender"
                      value={regGender}
                      onChange={(e) => setRegGender(e.target.value as Gender)}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-700 focus:outline-none"
                    >
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="reg-phone"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      11-Digit Phone Number
                    </label>
                    <input
                      id="reg-phone"
                      type="tel"
                      required
                      value={regPhone}
                      onChange={(e) => setRegPhone(e.target.value)}
                      placeholder="01711000099"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-blue-700 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="reg-email"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Email Address
                    </label>
                    <input
                      id="reg-email"
                      type="email"
                      required
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      placeholder="user@gmail.com"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-700 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="reg-username"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Username (min 4 chars)
                    </label>
                    <input
                      id="reg-username"
                      type="text"
                      required
                      value={regUsername}
                      onChange={(e) => setRegUsername(e.target.value)}
                      placeholder="tariqul01"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-700 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="reg-address"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Full Address
                  </label>
                  <input
                    id="reg-address"
                    type="text"
                    required
                    value={regAddress}
                    onChange={(e) => setRegAddress(e.target.value)}
                    placeholder="Banani; Dhaka"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-700 focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="reg-password"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Password (Upper, Lower, Symbol)
                    </label>
                    <div className="relative mt-1">
                      <input
                        id="reg-password"
                        type={showRegPass ? 'text' : 'password'}
                        required
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        placeholder="Create strong password"
                        className="w-full rounded-lg border border-slate-300 py-2 pr-10 pl-3 text-sm focus:border-blue-700 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowRegPass((v) => !v)}
                        aria-label={
                          showRegPass ? 'Hide password' : 'Show password'
                        }
                        className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-500"
                      >
                        {showRegPass ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label
                      htmlFor="reg-deposit"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Initial Deposit ($)
                    </label>
                    <input
                      id="reg-deposit"
                      type="number"
                      min="0"
                      step="0.01"
                      required
                      value={regDeposit}
                      onChange={(e) => setRegDeposit(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm tabular-nums focus:border-blue-700 focus:outline-none"
                    />
                  </div>
                </div>

                {regPassword && !passwordChecks.valid && (
                  <p className="text-xs text-amber-700">
                    {passwordChecks.errors.join(' ')}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-60"
                >
                  {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                  Create Customer Account
                </button>
              </form>
            )}

            {mode === 'forgot' && (
              <div className="mt-6">
                {forgotStep === 'verify' && (
                  <form onSubmit={handleVerifyIdentity} className="space-y-4">
                    <p className="text-sm text-slate-600">
                      Step 1 of 2: Verify your Account Number, Email Address,
                      and Date of Birth.
                    </p>
                    <div>
                      <label
                        htmlFor="forgot-acc"
                        className="block text-xs font-semibold text-slate-700"
                      >
                        Account Number
                      </label>
                      <input
                        id="forgot-acc"
                        type="number"
                        required
                        value={forgotAccNum}
                        onChange={(e) => setForgotAccNum(e.target.value)}
                        placeholder="1004"
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 font-mono text-sm focus:border-blue-700 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="forgot-email"
                        className="block text-xs font-semibold text-slate-700"
                      >
                        Registered Email Address
                      </label>
                      <input
                        id="forgot-email"
                        type="email"
                        required
                        value={forgotEmail}
                        onChange={(e) => setForgotEmail(e.target.value)}
                        placeholder="rahim@gmail.com"
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-700 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="forgot-dob"
                        className="block text-xs font-semibold text-slate-700"
                      >
                        Date of Birth (DD/MM/YYYY)
                      </label>
                      <input
                        id="forgot-dob"
                        type="text"
                        required
                        value={forgotDob}
                        onChange={(e) => setForgotDob(e.target.value)}
                        placeholder="12/03/2000"
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 font-mono text-sm focus:border-blue-700 focus:outline-none"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={loading}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:opacity-60"
                    >
                      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                      Verify Identity
                    </button>
                  </form>
                )}

                {forgotStep === 'reset' && (
                  <form
                    onSubmit={handleCompletePasswordReset}
                    className="space-y-4"
                  >
                    <div className="flex items-center gap-2 rounded-lg bg-blue-50 px-3.5 py-2.5 text-xs font-medium text-blue-900">
                      <KeyRound className="h-4 w-4 shrink-0" />
                      <span>Verified holder: {verifiedHolder}</span>
                    </div>
                    <div>
                      <label
                        htmlFor="reset-new-pass"
                        className="block text-xs font-semibold text-slate-700"
                      >
                        New Password (Capital, Small, Symbol required)
                      </label>
                      <div className="relative mt-1">
                        <input
                          id="reset-new-pass"
                          type={showNewPass ? 'text' : 'password'}
                          required
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          placeholder="Enter new strong password"
                          className="w-full rounded-lg border border-slate-300 py-2.5 pr-10 pl-3.5 text-sm focus:border-blue-700 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setShowNewPass((v) => !v)}
                          aria-label={
                            showNewPass ? 'Hide password' : 'Show password'
                          }
                          className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-500"
                        >
                          {showNewPass ? (
                            <EyeOff className="h-4 w-4" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </div>
                    {newPassword && !passwordChecks.valid && (
                      <p className="text-xs text-amber-700">
                        {passwordChecks.errors.join(' ')}
                      </p>
                    )}
                    <button
                      type="submit"
                      disabled={loading}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-60"
                    >
                      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                      Save New Password
                    </button>
                  </form>
                )}

                {forgotStep === 'done' && (
                  <div className="space-y-4 py-2">
                    <p className="text-sm text-slate-700">
                      Your password has been hashed and updated securely.
                    </p>
                    <button
                      type="button"
                      onClick={() => setMode('login')}
                      className="rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
                    >
                      Return to Sign In
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
