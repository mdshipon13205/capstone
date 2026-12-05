import { FormEvent, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Eye,
  EyeOff,
  Loader2,
  X,
} from 'lucide-react';
import { bankingApi } from '../lib/api';
import {
  BankAccount,
  BankTransaction,
  Gender,
  LOW_BALANCE_LIMIT,
  UserRole,
  formatCurrency,
  formatDateTime,
  getRoleDisplayName,
  isLowBalance,
  isValidDOB,
  isValidEmail,
  isValidName,
  isValidPhone,
  isValidUsername,
  validatePasswordStrength,
} from '../shared/bankingRules';

/* ==================== CREATE ACCOUNT MODAL (ADMIN ONLY) ==================== */

interface CreateAccountModalProps {
  open: boolean;
  defaultRole?: UserRole;
  onClose: () => void;
  onCreated: (account: BankAccount) => void;
}

export function CreateAccountModal({
  open,
  defaultRole = 'Customer',
  onClose,
  onCreated,
}: CreateAccountModalProps) {
  const [role, setRole] = useState<UserRole>(defaultRole);
  const [name, setName] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [gender, setGender] = useState<Gender>('Male');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [initialDeposit, setInitialDeposit] = useState('1000');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setRole(defaultRole);
      setError(null);
    }
  }, [open, defaultRole]);

  if (!open) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (!isValidName(name)) {
      setError('Full name must contain alphabets and spaces only.');
      return;
    }
    if (!isValidDOB(dateOfBirth.trim())) {
      setError('Date of Birth must be a valid date in DD/MM/YYYY format.');
      return;
    }
    if (!isValidPhone(phone.trim())) {
      setError('Phone number must be exactly 11 digits (0-9).');
      return;
    }
    if (!isValidEmail(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!address.trim()) {
      setError('Full address cannot be empty.');
      return;
    }
    if (!isValidUsername(username.trim())) {
      setError('Username must be at least 4 characters with no spaces or commas.');
      return;
    }
    const passCheck = validatePasswordStrength(password);
    if (!passCheck.valid) {
      setError(passCheck.errors.join(' '));
      return;
    }
    const dep = Number(initialDeposit);
    if (!Number.isFinite(dep) || dep < 0) {
      setError('Initial deposit must be a valid non-negative number.');
      return;
    }

    setLoading(true);
    try {
      const res = await bankingApi.createAccount({
        role,
        name: name.trim(),
        dateOfBirth: dateOfBirth.trim(),
        gender,
        phone: phone.trim(),
        email: email.trim(),
        address: address.trim(),
        username: username.trim(),
        password,
        initialDeposit: dep,
      });
      setName('');
      setDateOfBirth('');
      setPhone('');
      setEmail('');
      setAddress('');
      setUsername('');
      setPassword('');
      setInitialDeposit('1000');
      onCreated(res.account);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create account.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-acc-title"
    >
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2
            id="create-acc-title"
            className="font-display text-lg font-semibold text-slate-900"
          >
            Create New Bank Account
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close create account dialog"
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          {error && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
            >
              {error}
            </div>
          )}

          <div>
            <label
              htmlFor="create-role"
              className="block text-xs font-semibold text-slate-700"
            >
              Assigned Account Role
            </label>
            <select
              id="create-role"
              value={role}
              onChange={(e) => setRole(e.target.value as UserRole)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-700 focus:outline-none"
            >
              <option value="Customer">Customer</option>
              <option value="Cashier">Cashier / Bank Teller (Staff)</option>
              <option value="AccountOfficer">
                Account Officer / Auditor (Staff)
              </option>
              <option value="Admin">Admin / Bank Manager</option>
            </select>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="create-name"
                className="block text-xs font-semibold text-slate-700"
              >
                Full Name
              </label>
              <input
                id="create-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Nusrat Jahan"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-700 focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="create-dob"
                className="block text-xs font-semibold text-slate-700"
              >
                Date of Birth (DD/MM/YYYY)
              </label>
              <input
                id="create-dob"
                type="text"
                required
                value={dateOfBirth}
                onChange={(e) => setDateOfBirth(e.target.value)}
                placeholder="14/02/1999"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-blue-700 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="create-gender"
                className="block text-xs font-semibold text-slate-700"
              >
                Gender
              </label>
              <select
                id="create-gender"
                value={gender}
                onChange={(e) => setGender(e.target.value as Gender)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-700 focus:outline-none"
              >
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div>
              <label
                htmlFor="create-phone"
                className="block text-xs font-semibold text-slate-700"
              >
                11-Digit Phone Number
              </label>
              <input
                id="create-phone"
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="01711000011"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-blue-700 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="create-email"
                className="block text-xs font-semibold text-slate-700"
              >
                Email Address (Login ID)
              </label>
              <input
                id="create-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nusrat@bank.com"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-700 focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="create-username"
                className="block text-xs font-semibold text-slate-700"
              >
                Username
              </label>
              <input
                id="create-username"
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="nusrat99"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-700 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="create-address"
              className="block text-xs font-semibold text-slate-700"
            >
              Full Address
            </label>
            <input
              id="create-address"
              type="text"
              required
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Gulshan; Dhaka"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-700 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="create-password"
                className="block text-xs font-semibold text-slate-700"
              >
                Password (Upper, Lower, Symbol)
              </label>
              <div className="relative mt-1">
                <input
                  id="create-password"
                  type={showPass ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Secure@123"
                  className="w-full rounded-lg border border-slate-300 py-2 pr-10 pl-3 text-sm focus:border-blue-700 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  aria-label={showPass ? 'Hide password' : 'Show password'}
                  className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-500"
                >
                  {showPass ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>
            <div>
              <label
                htmlFor="create-deposit"
                className="block text-xs font-semibold text-slate-700"
              >
                Initial Deposit ($)
              </label>
              <input
                id="create-deposit"
                type="number"
                min="0"
                step="0.01"
                required
                value={initialDeposit}
                onChange={(e) => setInitialDeposit(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm tabular-nums focus:border-blue-700 focus:outline-none"
              />
            </div>
          </div>

          {Number(initialDeposit) < LOW_BALANCE_LIMIT && initialDeposit !== '' && (
            <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>
                Initial deposit is below $500.00. This account will be flagged
                under Low Balance Monitoring.
              </span>
            </div>
          )}

          <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              Create Account
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ==================== UPDATE ACCOUNT MODAL ==================== */

interface UpdateAccountModalProps {
  account: BankAccount | null;
  canEditIdentity?: boolean;
  onClose: () => void;
  onUpdated: (account: BankAccount) => void;
}

export function UpdateAccountModal({
  account,
  canEditIdentity = false,
  onClose,
  onUpdated,
}: UpdateAccountModalProps) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [gender, setGender] = useState<Gender>('Male');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (account) {
      setName(account.name);
      setPhone(account.phone);
      setEmail(account.email);
      setAddress(account.address);
      setDateOfBirth(account.dateOfBirth);
      setGender(account.gender);
      setError(null);
    }
  }, [account]);

  if (!account) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!account) return;
    setError(null);

    if (!isValidName(name)) {
      setError('Full name must contain letters and spaces only.');
      return;
    }
    if (!isValidPhone(phone.trim())) {
      setError('Phone number must be exactly 11 digits.');
      return;
    }
    if (!isValidEmail(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!address.trim()) {
      setError('Full address cannot be empty.');
      return;
    }
    if (canEditIdentity && !isValidDOB(dateOfBirth.trim())) {
      setError('Date of Birth must be in DD/MM/YYYY format.');
      return;
    }

    setLoading(true);
    try {
      const res = await bankingApi.updateAccount(account.accountNumber, {
        name: name.trim(),
        phone: phone.trim(),
        email: email.trim(),
        address: address.trim(),
        ...(canEditIdentity
          ? { dateOfBirth: dateOfBirth.trim(), gender }
          : {}),
      });
      onUpdated(res.account);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Update failed.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="update-acc-title"
    >
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2
              id="update-acc-title"
              className="font-display text-lg font-semibold text-slate-900"
            >
              Update Account Information
            </h2>
            <p className="font-mono text-xs text-slate-500">
              Account #{account.accountNumber} · {getRoleDisplayName(account.role)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close update dialog"
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          {error && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
            >
              {error}
            </div>
          )}

          <div>
            <label
              htmlFor="upd-name"
              className="block text-xs font-semibold text-slate-700"
            >
              Full Name
            </label>
            <input
              id="upd-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-700 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="upd-phone"
                className="block text-xs font-semibold text-slate-700"
              >
                11-Digit Phone
              </label>
              <input
                id="upd-phone"
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-blue-700 focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="upd-email"
                className="block text-xs font-semibold text-slate-700"
              >
                Email Address
              </label>
              <input
                id="upd-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-700 focus:outline-none"
              />
            </div>
          </div>

          {canEditIdentity && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="upd-dob"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Date of Birth
                </label>
                <input
                  id="upd-dob"
                  type="text"
                  required
                  value={dateOfBirth}
                  onChange={(e) => setDateOfBirth(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-blue-700 focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="upd-gender"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Gender
                </label>
                <select
                  id="upd-gender"
                  value={gender}
                  onChange={(e) => setGender(e.target.value as Gender)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-700 focus:outline-none"
                >
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </div>
            </div>
          )}

          <div>
            <label
              htmlFor="upd-address"
              className="block text-xs font-semibold text-slate-700"
            >
              Full Address
            </label>
            <input
              id="upd-address"
              type="text"
              required
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-700 focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              Save Changes
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ==================== CLOSE ACCOUNT MODAL (ADMIN ONLY) ==================== */

interface CloseAccountModalProps {
  account: BankAccount | null;
  onClose: () => void;
  onClosed: (account: BankAccount) => void;
}

export function CloseAccountModal({
  account,
  onClose,
  onClosed,
}: CloseAccountModalProps) {
  const [confirmInput, setConfirmInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setConfirmInput('');
    setError(null);
  }, [account]);

  if (!account) return null;

  async function handleConfirmClose() {
    if (!account) return;
    if (confirmInput.trim().toUpperCase() !== 'CLOSE') {
      setError('Type CLOSE to confirm account closure.');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const res = await bankingApi.closeAccount(account.accountNumber);
      onClosed(res.account);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to close account.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="close-acc-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2
            id="close-acc-title"
            className="font-display text-lg font-semibold text-red-700"
          >
            Close Bank Account
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cancel account closure"
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-6">
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
            <p className="font-semibold">
              Closing Account #{account.accountNumber} ({account.name})
            </p>
            <p className="mt-1 text-xs text-red-800">
              Role: {getRoleDisplayName(account.role)} · Current Balance:{' '}
              <span className="font-mono font-semibold tabular-nums">
                {formatCurrency(account.balance)}
              </span>
            </p>
            <p className="mt-2 text-xs text-red-800">
              Closed accounts cannot sign in or execute deposits/withdrawals.
              Permanent transaction history and audit records are preserved.
            </p>
          </div>

          {error && (
            <p className="text-sm font-medium text-red-700">{error}</p>
          )}

          <div>
            <label
              htmlFor="confirm-close-word"
              className="block text-xs font-semibold text-slate-700"
            >
              Type <span className="font-mono">CLOSE</span> to confirm
            </label>
            <input
              id="confirm-close-word"
              type="text"
              value={confirmInput}
              onChange={(e) => setConfirmInput(e.target.value)}
              placeholder="CLOSE"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-red-600 focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirmClose}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-5 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              Confirm Closure
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ==================== ACCOUNT DETAILS MODAL ==================== */

interface AccountDetailModalProps {
  accountNumber: number | null;
  onClose: () => void;
}

export function AccountDetailModal({
  accountNumber,
  onClose,
}: AccountDetailModalProps) {
  const [loading, setLoading] = useState(false);
  const [account, setAccount] = useState<BankAccount | null>(null);
  const [transactions, setTransactions] = useState<BankTransaction[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!accountNumber) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    bankingApi
      .getAccountDetails(accountNumber)
      .then((res) => {
        if (!cancelled) {
          setAccount(res.account);
          setTransactions(res.transactions);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load account.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [accountNumber]);

  if (!accountNumber) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="detail-acc-title"
    >
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2
            id="detail-acc-title"
            className="font-display text-lg font-semibold text-slate-900"
          >
            Account Profile #{accountNumber}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close account details"
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-6">
          {loading && (
            <div className="flex items-center justify-center py-12 text-slate-500">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
              {error}
            </div>
          )}

          {!loading && account && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div>
                  <p className="text-xs text-slate-500">
                    {getRoleDisplayName(account.role)} · Status: {account.status}
                  </p>
                  <p className="mt-1 font-display text-xl font-bold text-slate-900">
                    {account.name}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-slate-500">Available Balance</p>
                  <p className="font-mono text-2xl font-bold text-blue-800 tabular-nums">
                    {formatCurrency(account.balance)}
                  </p>
                  {isLowBalance(account.balance) && (
                    <p className="mt-1 text-xs font-semibold text-amber-700">
                      Low Balance Warning (&lt; $500.00)
                    </p>
                  )}
                </div>
              </div>

              <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
                <div className="rounded-lg border border-slate-200 p-3">
                  <dt className="text-xs text-slate-500">Email Address</dt>
                  <dd className="mt-0.5 font-medium text-slate-900">
                    {account.email}
                  </dd>
                </div>
                <div className="rounded-lg border border-slate-200 p-3">
                  <dt className="text-xs text-slate-500">Phone Number</dt>
                  <dd className="mt-0.5 font-mono text-slate-900">
                    {account.phone}
                  </dd>
                </div>
                <div className="rounded-lg border border-slate-200 p-3">
                  <dt className="text-xs text-slate-500">Date of Birth / Gender</dt>
                  <dd className="mt-0.5 font-mono text-slate-900">
                    {account.dateOfBirth} · {account.gender}
                  </dd>
                </div>
                <div className="rounded-lg border border-slate-200 p-3">
                  <dt className="text-xs text-slate-500">Username</dt>
                  <dd className="mt-0.5 font-mono text-slate-900">
                    {account.username}
                  </dd>
                </div>
                <div className="rounded-lg border border-slate-200 p-3 sm:col-span-2">
                  <dt className="text-xs text-slate-500">Registered Address</dt>
                  <dd className="mt-0.5 text-slate-900">{account.address}</dd>
                </div>
              </dl>

              <div>
                <h3 className="font-display text-sm font-semibold text-slate-900">
                  Recent Account Ledger ({transactions.length})
                </h3>
                {transactions.length === 0 ? (
                  <p className="mt-2 text-xs text-slate-500">
                    No transactions recorded for this account.
                  </p>
                ) : (
                  <div className="mt-2 overflow-x-auto rounded-xl border border-slate-200">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                        <tr>
                          <th className="px-3 py-2 font-semibold">TXN ID</th>
                          <th className="px-3 py-2 font-semibold">Type</th>
                          <th className="px-3 py-2 font-semibold text-right">
                            Amount
                          </th>
                          <th className="px-3 py-2 font-semibold text-right">
                            New Balance
                          </th>
                          <th className="px-3 py-2 font-semibold">Status</th>
                          <th className="px-3 py-2 font-semibold">Timestamp</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {transactions.slice(0, 8).map((t) => (
                          <tr key={t.id}>
                            <td className="px-3 py-2 font-mono text-slate-700">
                              {t.id}
                            </td>
                            <td className="px-3 py-2 text-slate-800">
                              {t.type.replace('_', ' ')}
                            </td>
                            <td className="px-3 py-2 text-right font-mono tabular-nums">
                              {formatCurrency(t.amount)}
                            </td>
                            <td className="px-3 py-2 text-right font-mono tabular-nums">
                              {formatCurrency(t.newBalance)}
                            </td>
                            <td className="px-3 py-2">
                              <span
                                className={
                                  t.status === 'Completed'
                                    ? 'font-medium text-emerald-700'
                                    : 'font-medium text-red-700'
                                }
                              >
                                {t.status}
                              </span>
                            </td>
                            <td className="px-3 py-2 font-mono text-slate-500 tabular-nums">
                              {formatDateTime(t.createdAt)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
