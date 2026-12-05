import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  BarChart3,
  Bell,
  Briefcase,
  CheckCircle2,
  CreditCard,
  Download,
  Eye,
  EyeOff,
  FileText,
  Landmark,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  Pencil,
  Plus,
  Search,
  Settings,
  ShieldAlert,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import {
  DashboardSummary,
  TransactionReceipt,
  bankingApi,
} from '../lib/api';
import {
  BankAccount,
  BankTransaction,
  LOW_BALANCE_LIMIT,
  formatCurrency,
  formatDateTime,
  getRoleDisplayName,
  getRoleShortLabel,
  isLowBalance,
  validatePasswordStrength,
} from '../shared/bankingRules';
import {
  AccountDetailModal,
  CloseAccountModal,
  CreateAccountModal,
  UpdateAccountModal,
} from './AccountModals';
import { CashflowChart, RoleBalanceDistribution } from './AnalyticsCharts';
import { ReceiptModal } from './ReceiptModal';
import { TransactionWorkspace } from './TransactionWorkspace';

type NavSection =
  | 'dashboard'
  | 'accounts'
  | 'transactions'
  | 'deposits'
  | 'withdrawals'
  | 'customers'
  | 'staff'
  | 'reports'
  | 'settings';

interface DashboardShellProps {
  initialUser: BankAccount;
  initialLowBalanceAlert: boolean;
  onLoggedOut: () => void;
}

export function DashboardShell({
  initialUser,
  initialLowBalanceAlert,
  onLoggedOut,
}: DashboardShellProps) {
  const [currentUser, setCurrentUser] = useState<BankAccount>(initialUser);
  const [activeNav, setActiveNav] = useState<NavSection>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);

  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [accounts, setAccounts] = useState<BankAccount[]>([]);
  const [transactions, setTransactions] = useState<BankTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  // Filters & Search
  const [globalSearch, setGlobalSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [lowBalanceFilter, setLowBalanceFilter] = useState(false);
  const [txnTypeFilter, setTxnTypeFilter] = useState('ALL');

  // Modals
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [createDefaultRole, setCreateDefaultRole] = useState<
    'Admin' | 'Cashier' | 'AccountOfficer' | 'Customer'
  >('Customer');
  const [editingAccount, setEditingAccount] = useState<BankAccount | null>(null);
  const [closingAccount, setClosingAccount] = useState<BankAccount | null>(null);
  const [detailAccountNum, setDetailAccountNum] = useState<number | null>(null);
  const [activeReceipt, setActiveReceipt] = useState<TransactionReceipt | null>(
    null
  );

  // Settings: Change password form
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showCurrentPass, setShowCurrentPass] = useState(false);
  const [showNewPass, setShowNewPass] = useState(false);
  const [adminResetTarget, setAdminResetTarget] = useState<number>(
    initialUser.accountNumber
  );
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);

  const isAdmin = currentUser.role === 'Admin';
  const isCashier = currentUser.role === 'Cashier';
  const isOfficer = currentUser.role === 'AccountOfficer';
  const isCustomer = currentUser.role === 'Customer';

  const loadWorkspaceData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [meRes, sumRes, txnRes] = await Promise.all([
        bankingApi.getMe(),
        bankingApi.getDashboardSummary(),
        bankingApi.getTransactions(),
      ]);
      setCurrentUser(meRes.user);
      setSummary(sumRes);
      setTransactions(txnRes.transactions);

      if (meRes.user.role !== 'Customer') {
        const accRes = await bankingApi.getAccounts();
        setAccounts(accRes.accounts);
      } else {
        setAccounts([meRes.user]);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to load banking workspace.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadWorkspaceData();
  }, [loadWorkspaceData]);

  useEffect(() => {
    if (initialLowBalanceAlert) {
      setActionNotice(
        `Low Balance Alert: Your account balance is below $${LOW_BALANCE_LIMIT.toFixed(2)}.`
      );
    }
  }, [initialLowBalanceAlert]);

  const navItems = useMemo(() => {
    const items: Array<{
      id: NavSection;
      label: string;
      icon: typeof LayoutDashboard;
      visible: boolean;
    }> = [
      {
        id: 'dashboard',
        label: 'Dashboard',
        icon: LayoutDashboard,
        visible: true,
      },
      {
        id: 'accounts',
        label: isCustomer ? 'My Account' : 'Accounts',
        icon: Landmark,
        visible: true,
      },
      {
        id: 'transactions',
        label: 'Transactions',
        icon: FileText,
        visible: true,
      },
      {
        id: 'deposits',
        label: 'Deposits',
        icon: ArrowDownLeft,
        visible: !isOfficer,
      },
      {
        id: 'withdrawals',
        label: 'Withdrawals',
        icon: ArrowUpRight,
        visible: !isOfficer,
      },
      {
        id: 'customers',
        label: 'Customers',
        icon: Users,
        visible: !isCustomer,
      },
      {
        id: 'staff',
        label: 'Staff',
        icon: Briefcase,
        visible: isAdmin,
      },
      {
        id: 'reports',
        label: 'Reports',
        icon: BarChart3,
        visible: !isCustomer,
      },
      {
        id: 'settings',
        label: 'Settings',
        icon: Settings,
        visible: true,
      },
    ];
    return items.filter((i) => i.visible);
  }, [isAdmin, isCustomer, isOfficer]);

  const filteredAccounts = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return accounts.filter((acc) => {
      if (activeNav === 'customers' && acc.role !== 'Customer') return false;
      if (
        activeNav === 'staff' &&
        acc.role !== 'Cashier' &&
        acc.role !== 'AccountOfficer'
      ) {
        return false;
      }
      if (roleFilter !== 'ALL' && acc.role !== roleFilter) return false;
      if (statusFilter !== 'ALL' && acc.status !== statusFilter) return false;
      if (
        lowBalanceFilter &&
        (!isLowBalance(acc.balance) || acc.status !== 'Active')
      ) {
        return false;
      }
      if (!q) return true;
      return (
        String(acc.accountNumber).includes(q) ||
        acc.name.toLowerCase().includes(q) ||
        acc.email.toLowerCase().includes(q) ||
        acc.phone.includes(q) ||
        acc.username.toLowerCase().includes(q)
      );
    });
  }, [
    accounts,
    activeNav,
    globalSearch,
    roleFilter,
    statusFilter,
    lowBalanceFilter,
  ]);

  const filteredTransactions = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return transactions.filter((txn) => {
      if (txnTypeFilter !== 'ALL' && txn.type !== txnTypeFilter) return false;
      if (!q) return true;
      return (
        txn.id.toLowerCase().includes(q) ||
        String(txn.accountNumber).includes(q) ||
        (txn.accountHolder || '').toLowerCase().includes(q) ||
        txn.note.toLowerCase().includes(q)
      );
    });
  }, [transactions, txnTypeFilter, globalSearch]);

  const lowBalanceAccounts = summary?.lowBalanceAccounts ?? [];

  const formattedToday = useMemo(() => {
    return new Intl.DateTimeFormat('en-US', {
      weekday: 'short',
      month: 'short',
      day: '2-digit',
      year: 'numeric',
    }).format(new Date());
  }, []);

  async function handleLogout() {
    try {
      await bankingApi.logout();
    } catch {
      // proceed with client sign out
    }
    onLoggedOut();
  }

  async function handleExportCsv() {
    try {
      const csv = await bankingApi.exportAccountsCsv();
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'meridian_bank_accounts.csv';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setActionNotice(
        'Account records exported and synchronized to CSV successfully.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to export CSV.');
    }
  }

  async function handleTransactionCompleted(receipt: TransactionReceipt) {
    setActiveReceipt(receipt);
    await loadWorkspaceData();
  }

  async function handlePasswordUpdateSubmit(e: FormEvent) {
    e.preventDefault();
    setPasswordError(null);
    setPasswordSuccess(null);

    const check = validatePasswordStrength(newPassword);
    if (!check.valid) {
      setPasswordError(check.errors.join(' '));
      return;
    }

    const isSelfReset = adminResetTarget === currentUser.accountNumber;
    if (isSelfReset && !currentPassword) {
      setPasswordError('Please enter your current password.');
      return;
    }

    setPasswordLoading(true);
    try {
      const res = await bankingApi.changePassword({
        accountNumber: isAdmin ? adminResetTarget : currentUser.accountNumber,
        currentPassword: isSelfReset ? currentPassword : undefined,
        newPassword,
      });
      setPasswordSuccess(res.message);
      setCurrentPassword('');
      setNewPassword('');
    } catch (err) {
      setPasswordError(
        err instanceof Error ? err.message : 'Password update failed.'
      );
    } finally {
      setPasswordLoading(false);
    }
  }

  function openReceiptForTransaction(txn: BankTransaction) {
    if (txn.status === 'Rejected') return;
    setActiveReceipt({
      transactionId: txn.id,
      accountNumber: txn.accountNumber,
      accountHolder: txn.accountHolder || `Account #${txn.accountNumber}`,
      type: txn.type,
      amount: txn.amount,
      previousBalance: txn.previousBalance,
      newBalance: txn.newBalance,
      status: 'Completed',
      performedByName: txn.performedByName,
      lowBalanceWarning: isLowBalance(txn.newBalance),
      note: txn.note,
      createdAt: txn.createdAt,
    });
  }

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-slate-950 text-slate-200">
      <div>
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-700 text-white">
              <Landmark className="h-4 w-4" />
            </div>
            <span className="font-display text-base font-bold tracking-tight text-white">
              Meridian Bank
            </span>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close sidebar"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav aria-label="Dashboard sidebar" className="space-y-1 p-3">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeNav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveNav(item.id);
                  setRoleFilter('ALL');
                  setLowBalanceFilter(false);
                  setMobileMenuOpen(false);
                }}
                className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? 'bg-blue-700 text-white'
                    : 'text-slate-300 hover:bg-slate-900 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-slate-800 p-3">
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-slate-300 transition-colors hover:bg-slate-900 hover:text-white"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-slate-800 lg:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 h-full w-64">{sidebarContent}</div>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 border-b border-slate-200 bg-white">
          <div className="flex items-center justify-between gap-4 px-4 py-3 sm:px-6">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open navigation menu"
                className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 lg:hidden"
              >
                <Menu className="h-4 w-4" />
              </button>

              <div className="relative w-full max-w-sm">
                <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
                <input
                  type="search"
                  aria-label="Search accounts or transactions"
                  value={globalSearch}
                  onChange={(e) => setGlobalSearch(e.target.value)}
                  placeholder="Search account #, name, TXN ID..."
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm text-slate-900 focus:border-blue-700 focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div className="flex items-center gap-3 sm:gap-5 shrink-0">
              <span className="hidden font-mono text-xs text-slate-500 md:inline">
                {formattedToday}
              </span>

              {/* Low Balance Notification Bell */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setNotificationsOpen((v) => !v)}
                  aria-label={`Notifications (${lowBalanceAccounts.length} low balance alerts)`}
                  className="relative rounded-lg border border-slate-200 p-2 text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
                >
                  <Bell className="h-4 w-4" />
                  {lowBalanceAccounts.length > 0 && (
                    <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-amber-600 px-1 font-mono text-[10px] font-bold text-white">
                      {lowBalanceAccounts.length}
                    </span>
                  )}
                </button>

                {notificationsOpen && (
                  <div className="absolute right-0 z-30 mt-2 w-80 rounded-xl border border-slate-200 bg-white p-4 shadow-xl">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                      <p className="text-xs font-semibold text-slate-900">
                        Low Balance Monitoring (&lt; $500)
                      </p>
                      <button
                        type="button"
                        onClick={() => setNotificationsOpen(false)}
                        className="text-xs text-slate-500 hover:text-slate-800"
                      >
                        Close
                      </button>
                    </div>
                    {lowBalanceAccounts.length === 0 ? (
                      <p className="py-4 text-center text-xs text-slate-500">
                        All active accounts exceed $500.00.
                      </p>
                    ) : (
                      <div className="mt-2 max-h-60 divide-y divide-slate-100 overflow-y-auto">
                        {lowBalanceAccounts.map((acc) => (
                          <button
                            key={acc.accountNumber}
                            type="button"
                            onClick={() => {
                              setNotificationsOpen(false);
                              setDetailAccountNum(acc.accountNumber);
                            }}
                            className="flex w-full items-center justify-between py-2.5 text-left hover:bg-slate-50"
                          >
                            <div>
                              <p className="text-xs font-semibold text-slate-900">
                                #{acc.accountNumber} · {acc.name}
                              </p>
                              <p className="text-[11px] text-slate-500">
                                {getRoleShortLabel(acc.role)}
                              </p>
                            </div>
                            <span className="font-mono text-xs font-bold text-amber-700 tabular-nums">
                              {formatCurrency(acc.balance)}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* User Profile & Role */}
              <div className="flex items-center gap-2.5 border-l border-slate-200 pl-3 sm:pl-4">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 font-display text-xs font-bold text-white">
                  {currentUser.name
                    .split(' ')
                    .map((n) => n[0])
                    .slice(0, 2)
                    .join('')
                    .toUpperCase()}
                </div>
                <div className="hidden text-left sm:block">
                  <p className="text-xs font-semibold text-slate-900 whitespace-nowrap">
                    {currentUser.name}
                  </p>
                  <p className="text-[11px] text-slate-500 whitespace-nowrap">
                    {getRoleShortLabel(currentUser.role)} · #
                    {currentUser.accountNumber}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 p-4 sm:p-6 lg:p-8">
          {/* Page Header */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
                {activeNav === 'dashboard' &&
                  `${getRoleShortLabel(currentUser.role)} Dashboard`}
                {activeNav === 'accounts' &&
                  (isCustomer ? 'My Bank Account' : 'Account Directory')}
                {activeNav === 'transactions' && 'Transaction Ledger'}
                {activeNav === 'deposits' && 'Deposit Operations'}
                {activeNav === 'withdrawals' && 'Withdrawal Operations'}
                {activeNav === 'customers' && 'Customer Management'}
                {activeNav === 'staff' && 'Staff Management'}
                {activeNav === 'reports' && 'Reports & Low Balance Monitor'}
                {activeNav === 'settings' && 'Account & Security Settings'}
              </h1>
              <p className="mt-0.5 text-sm text-slate-500">
                {getRoleDisplayName(currentUser.role)} · Account #
                {currentUser.accountNumber}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {!isCustomer && (
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5" />
                  Save / Export CSV
                </button>
              )}
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    setCreateDefaultRole(
                      activeNav === 'staff' ? 'Cashier' : 'Customer'
                    );
                    setCreateModalOpen(true);
                  }}
                  className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Create Account
                </button>
              )}
            </div>
          </div>

          {actionNotice && (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-blue-700" />
                <span>{actionNotice}</span>
              </div>
              <button
                type="button"
                onClick={() => setActionNotice(null)}
                aria-label="Dismiss notice"
                className="text-xs font-medium text-blue-700 hover:underline"
              >
                Dismiss
              </button>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
            >
              {error}
            </div>
          )}

          {loading && !summary ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-white p-5"
                />
              ))}
            </div>
          ) : (
            <>
              {/* ==================== DASHBOARD OVERVIEW ==================== */}
              {activeNav === 'dashboard' && summary && (
                <div className="space-y-6">
                  {/* Role-Scoped KPI Cards */}
                  {isCustomer ? (
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                      <div className="rounded-2xl border border-slate-200 bg-slate-900 p-5 text-white">
                        <p className="text-xs font-medium text-slate-300">
                          Available Balance
                        </p>
                        <p className="mt-2 font-mono text-2xl font-bold tabular-nums">
                          {formatCurrency(
                            summary.metrics.availableBalance ?? currentUser.balance
                          )}
                        </p>
                        <p className="mt-2 text-xs text-blue-300">
                          Status:{' '}
                          {isLowBalance(currentUser.balance)
                            ? 'Low Balance Alert (< $500)'
                            : 'Active / Healthy'}
                        </p>
                      </div>
                      <div className="rounded-2xl border border-slate-200 bg-white p-5">
                        <p className="text-xs font-medium text-slate-500">
                          Total Deposited
                        </p>
                        <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                          {formatCurrency(summary.metrics.totalDeposited ?? 0)}
                        </p>
                        <p className="mt-2 text-xs text-slate-500">
                          Cumulative credits
                        </p>
                      </div>
                      <div className="rounded-2xl border border-slate-200 bg-white p-5">
                        <p className="text-xs font-medium text-slate-500">
                          Total Withdrawn
                        </p>
                        <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                          {formatCurrency(summary.metrics.totalWithdrawn ?? 0)}
                        </p>
                        <p className="mt-2 text-xs text-slate-500">
                          Verified disbursements
                        </p>
                      </div>
                      <div className="rounded-2xl border border-slate-200 bg-white p-5">
                        <p className="text-xs font-medium text-slate-500">
                          Account Number
                        </p>
                        <p className="mt-2 font-mono text-2xl font-bold text-blue-800 tabular-nums">
                          #{currentUser.accountNumber}
                        </p>
                        <p className="mt-2 text-xs text-slate-500">
                          {summary.metrics.transactionCount ?? 0} ledger entries
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
                      <div className="rounded-2xl border border-slate-200 bg-slate-900 p-5 text-white">
                        <p className="text-xs font-medium text-slate-300">
                          Total Bank Balance
                        </p>
                        <p className="mt-2 font-mono text-2xl font-bold tabular-nums">
                          {formatCurrency(summary.metrics.totalBalance ?? 0)}
                        </p>
                        <p className="mt-2 text-xs text-blue-300">
                          Active ledger reserves
                        </p>
                      </div>
                      <div className="rounded-2xl border border-slate-200 bg-white p-5">
                        <p className="text-xs font-medium text-slate-500">
                          Total Accounts
                        </p>
                        <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                          {summary.metrics.totalAccounts ?? 0}
                        </p>
                        <p className="mt-2 text-xs text-slate-500">
                          {summary.metrics.activeAccounts ?? 0} Active ·{' '}
                          {summary.metrics.closedAccounts ?? 0} Closed
                        </p>
                      </div>
                      <div className="rounded-2xl border border-slate-200 bg-white p-5">
                        <p className="text-xs font-medium text-slate-500">
                          Total Customers
                        </p>
                        <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                          {summary.metrics.totalCustomers ?? 0}
                        </p>
                        <p className="mt-2 text-xs text-slate-500">
                          Retail banking holders
                        </p>
                      </div>
                      <div className="rounded-2xl border border-slate-200 bg-white p-5">
                        <p className="text-xs font-medium text-slate-500">
                          Total Staff
                        </p>
                        <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                          {summary.metrics.totalStaff ?? 0}
                        </p>
                        <p className="mt-2 text-xs text-slate-500">
                          Cashiers & Auditors
                        </p>
                      </div>
                      <div className="rounded-2xl border border-slate-200 bg-white p-5">
                        <p className="text-xs font-medium text-slate-500">
                          Total Transactions
                        </p>
                        <p className="mt-2 font-mono text-2xl font-bold text-blue-800 tabular-nums">
                          {summary.metrics.totalTransactions ?? 0}
                        </p>
                        <p className="mt-2 text-xs text-amber-700 font-medium">
                          {summary.metrics.lowBalanceCount ?? 0} low-balance alerts
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Quick Actions Strip */}
                  <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4">
                    <span className="text-xs font-semibold text-slate-500">
                      Quick Operations:
                    </span>
                    {!isOfficer && (
                      <>
                        <button
                          type="button"
                          onClick={() => setActiveNav('deposits')}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800"
                        >
                          <ArrowDownLeft className="h-3.5 w-3.5" />
                          Deposit Money
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveNav('withdrawals')}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                        >
                          <ArrowUpRight className="h-3.5 w-3.5" />
                          Withdraw Money
                        </button>
                      </>
                    )}
                    {isCustomer && (
                      <button
                        type="button"
                        onClick={() => setEditingAccount(currentUser)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Update Profile
                      </button>
                    )}
                    {!isCustomer && (
                      <button
                        type="button"
                        onClick={() => setActiveNav('reports')}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <ShieldAlert className="h-3.5 w-3.5 text-amber-600" />
                        Monitor Low Balances (&lt; $500)
                      </button>
                    )}
                  </div>

                  {/* Charts & Low Balance Monitoring Row */}
                  <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                    <div className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-7">
                      <h2 className="font-display text-base font-semibold text-slate-900">
                        Transaction Cashflow Activity
                      </h2>
                      <p className="mt-0.5 text-xs text-slate-500">
                        Hover over bars to inspect account numbers and ledger
                        amounts
                      </p>
                      <div className="mt-4">
                        <CashflowChart
                          transactions={summary.recentTransactions}
                        />
                      </div>
                    </div>

                    <div className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-5">
                      {!isCustomer && summary.roleBreakdown ? (
                        <>
                          <h2 className="font-display text-base font-semibold text-slate-900">
                            Reserves by Role
                          </h2>
                          <p className="mt-0.5 text-xs text-slate-500">
                            Active balance allocation across banking tiers
                          </p>
                          <div className="mt-5">
                            <RoleBalanceDistribution
                              breakdown={summary.roleBreakdown}
                            />
                          </div>
                        </>
                      ) : (
                        <>
                          <h2 className="font-display text-base font-semibold text-slate-900">
                            Account Standing & Limits
                          </h2>
                          <div className="mt-4 space-y-3 text-sm">
                            <div className="flex justify-between rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                              <span className="text-slate-600">
                                Minimum Threshold
                              </span>
                              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                                $500.00
                              </span>
                            </div>
                            <div className="flex justify-between rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                              <span className="text-slate-600">
                                Account Status
                              </span>
                              <span
                                className={
                                  isLowBalance(currentUser.balance)
                                    ? 'font-semibold text-amber-700'
                                    : 'font-semibold text-emerald-700'
                                }
                              >
                                {isLowBalance(currentUser.balance)
                                  ? 'Low Balance Alert'
                                  : 'Active / Healthy'}
                              </span>
                            </div>
                            <div className="flex justify-between rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                              <span className="text-slate-600">
                                Registered Email
                              </span>
                              <span className="font-medium text-slate-900">
                                {currentUser.email}
                              </span>
                            </div>
                          </div>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Low Balance Warning Panel (if any flagged) */}
                  {lowBalanceAccounts.length > 0 && (
                    <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-6">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 text-amber-950">
                          <AlertTriangle className="h-5 w-5 text-amber-600" />
                          <div>
                            <h2 className="font-display text-base font-semibold">
                              Low Balance Warnings (&lt; $500.00)
                            </h2>
                            <p className="text-xs text-amber-800">
                              {lowBalanceAccounts.length} active account(s)
                              require funding attention.
                            </p>
                          </div>
                        </div>
                        {!isCustomer && (
                          <button
                            type="button"
                            onClick={() => {
                              setActiveNav('accounts');
                              setLowBalanceFilter(true);
                            }}
                            className="rounded-lg border border-amber-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                          >
                            Inspect All Flagged
                          </button>
                        )}
                      </div>

                      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {lowBalanceAccounts.map((acc) => (
                          <div
                            key={acc.accountNumber}
                            className="flex items-center justify-between rounded-xl border border-amber-200 bg-white p-4"
                          >
                            <div>
                              <p className="text-sm font-semibold text-slate-900">
                                #{acc.accountNumber} · {acc.name}
                              </p>
                              <p className="text-xs text-slate-500">
                                {acc.phone} · {getRoleShortLabel(acc.role)}
                              </p>
                            </div>
                            <span className="font-mono text-sm font-bold text-amber-700 tabular-nums">
                              {formatCurrency(acc.balance)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Recent Transactions Table */}
                  <div className="rounded-2xl border border-slate-200 bg-white p-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <h2 className="font-display text-base font-semibold text-slate-900">
                          Recent Transactions
                        </h2>
                        <p className="text-xs text-slate-500">
                          Click any completed row to view its official digital
                          receipt
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveNav('transactions')}
                        className="text-xs font-semibold text-blue-700 hover:underline"
                      >
                        View Full Ledger
                      </button>
                    </div>

                    <div className="mt-4 overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead className="border-b border-slate-200 text-xs text-slate-500">
                          <tr>
                            <th className="py-2.5 pr-4 font-semibold">
                              Transaction ID
                            </th>
                            <th className="py-2.5 pr-4 font-semibold">
                              Account
                            </th>
                            <th className="py-2.5 pr-4 font-semibold">Type</th>
                            <th className="py-2.5 pr-4 font-semibold text-right">
                              Amount
                            </th>
                            <th className="py-2.5 pr-4 font-semibold text-right">
                              New Balance
                            </th>
                            <th className="py-2.5 pr-4 font-semibold">Status</th>
                            <th className="py-2.5 font-semibold">Date</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                          {filteredTransactions.slice(0, 8).map((t) => (
                            <tr
                              key={t.id}
                              onClick={() => openReceiptForTransaction(t)}
                              className={
                                t.status === 'Completed'
                                  ? 'cursor-pointer transition-colors hover:bg-slate-50'
                                  : 'bg-red-50/30'
                              }
                            >
                              <td className="py-3 pr-4 font-mono text-xs font-medium text-slate-700">
                                {t.id}
                              </td>
                              <td className="py-3 pr-4">
                                <span className="font-mono text-slate-600">
                                  #{t.accountNumber}
                                </span>{' '}
                                <span className="font-medium text-slate-900">
                                  {t.accountHolder}
                                </span>
                              </td>
                              <td className="py-3 pr-4 text-slate-700">
                                {t.type.replace('_', ' ')}
                              </td>
                              <td className="py-3 pr-4 text-right font-mono font-semibold tabular-nums">
                                <span
                                  className={
                                    t.type === 'WITHDRAWAL'
                                      ? 'text-slate-900'
                                      : 'text-blue-800'
                                  }
                                >
                                  {t.type === 'WITHDRAWAL' ? '-' : '+'}
                                  {formatCurrency(t.amount)}
                                </span>
                              </td>
                              <td className="py-3 pr-4 text-right font-mono text-slate-700 tabular-nums">
                                {formatCurrency(t.newBalance)}
                              </td>
                              <td className="py-3 pr-4">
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
                              <td className="py-3 font-mono text-xs text-slate-500 tabular-nums">
                                {formatDateTime(t.createdAt)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* ==================== ACCOUNTS / CUSTOMERS / STAFF ==================== */}
              {(activeNav === 'accounts' ||
                activeNav === 'customers' ||
                activeNav === 'staff') && (
                <div className="space-y-5">
                  {isCustomer ? (
                    <div className="rounded-2xl border border-slate-200 bg-white p-6">
                      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5">
                        <div>
                          <p className="font-mono text-xs text-slate-500">
                            Account #{currentUser.accountNumber} · Username:{' '}
                            {currentUser.username}
                          </p>
                          <h2 className="mt-1 font-display text-2xl font-bold text-slate-900">
                            {currentUser.name}
                          </h2>
                          <p className="mt-1 text-sm text-slate-600">
                            Status:{' '}
                            <span
                              className={
                                isLowBalance(currentUser.balance)
                                  ? 'font-semibold text-amber-700'
                                  : 'font-semibold text-emerald-700'
                              }
                            >
                              {isLowBalance(currentUser.balance)
                                ? 'Active — Low Balance Alert (< $500)'
                                : 'Active / Healthy'}
                            </span>
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-xs text-slate-500">
                            Available Balance
                          </p>
                          <p className="font-mono text-3xl font-bold text-blue-800 tabular-nums">
                            {formatCurrency(currentUser.balance)}
                          </p>
                          <button
                            type="button"
                            onClick={() => setEditingAccount(currentUser)}
                            className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            Update My Profile
                          </button>
                        </div>
                      </div>

                      <dl className="mt-5 grid grid-cols-1 gap-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
                        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                          <dt className="text-xs text-slate-500">
                            Email Address
                          </dt>
                          <dd className="mt-1 font-medium text-slate-900">
                            {currentUser.email}
                          </dd>
                        </div>
                        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                          <dt className="text-xs text-slate-500">
                            Phone Number
                          </dt>
                          <dd className="mt-1 font-mono text-slate-900">
                            {currentUser.phone}
                          </dd>
                        </div>
                        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                          <dt className="text-xs text-slate-500">
                            Date of Birth / Gender
                          </dt>
                          <dd className="mt-1 font-mono text-slate-900">
                            {currentUser.dateOfBirth} · {currentUser.gender}
                          </dd>
                        </div>
                        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 sm:col-span-2 lg:col-span-3">
                          <dt className="text-xs text-slate-500">
                            Registered Address
                          </dt>
                          <dd className="mt-1 text-slate-900">
                            {currentUser.address}
                          </dd>
                        </div>
                      </dl>
                    </div>
                  ) : (
                    <div className="rounded-2xl border border-slate-200 bg-white p-6">
                      {/* Filters Bar */}
                      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
                        <div className="flex flex-wrap items-center gap-2">
                          {activeNav === 'accounts' && (
                            <select
                              aria-label="Filter by role"
                              value={roleFilter}
                              onChange={(e) => setRoleFilter(e.target.value)}
                              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
                            >
                              <option value="ALL">All Roles</option>
                              <option value="Admin">Admin</option>
                              <option value="Cashier">Cashier</option>
                              <option value="AccountOfficer">
                                Account Officer
                              </option>
                              <option value="Customer">Customer</option>
                            </select>
                          )}
                          <select
                            aria-label="Filter by status"
                            value={statusFilter}
                            onChange={(e) => setStatusFilter(e.target.value)}
                            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
                          >
                            <option value="ALL">All Statuses</option>
                            <option value="Active">Active</option>
                            <option value="Closed">Closed</option>
                          </select>
                          <button
                            type="button"
                            onClick={() => setLowBalanceFilter((v) => !v)}
                            className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                              lowBalanceFilter
                                ? 'border-amber-600 bg-amber-50 text-amber-900'
                                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            Low Balance Only (&lt; $500)
                          </button>
                        </div>

                        <p className="font-mono text-xs text-slate-600 tabular-nums">
                          {filteredAccounts.length} account(s) · Combined
                          Active:{' '}
                          <span className="font-semibold text-slate-900">
                            {formatCurrency(
                              filteredAccounts
                                .filter((a) => a.status === 'Active')
                                .reduce((s, a) => s + a.balance, 0)
                            )}
                          </span>
                        </p>
                      </div>

                      {/* Accounts Table (Desktop/Tablet) & Stacked Cards (Mobile) */}
                      {filteredAccounts.length === 0 ? (
                        <div className="py-12 text-center text-sm text-slate-500">
                          No accounts match the active search or filters.
                        </div>
                      ) : (
                        <>
                          <div className="mt-4 divide-y divide-slate-200 md:hidden">
                            {filteredAccounts.map((acc) => {
                              const low =
                                acc.status === 'Active' &&
                                isLowBalance(acc.balance);
                              return (
                                <div
                                  key={acc.accountNumber}
                                  className="space-y-3 py-4"
                                >
                                  <div className="flex items-start justify-between gap-3">
                                    <div>
                                      <p className="text-sm font-semibold text-slate-900">
                                        <span className="font-mono text-slate-500">
                                          #{acc.accountNumber}
                                        </span>{' '}
                                        {acc.name}
                                      </p>
                                      <p className="text-xs text-slate-500">
                                        {getRoleShortLabel(acc.role)} · {acc.email}
                                      </p>
                                    </div>
                                    <div className="text-right shrink-0">
                                      <p
                                        className={`font-mono text-sm font-bold tabular-nums ${
                                          low ? 'text-amber-700' : 'text-slate-900'
                                        }`}
                                      >
                                        {formatCurrency(acc.balance)}
                                      </p>
                                      <p
                                        className={`text-[11px] font-medium ${
                                          acc.status === 'Closed'
                                            ? 'text-slate-400'
                                            : low
                                              ? 'text-amber-700'
                                              : 'text-emerald-700'
                                        }`}
                                      >
                                        {acc.status === 'Closed'
                                          ? 'Closed'
                                          : low
                                            ? 'Low Balance'
                                            : 'Active'}
                                      </p>
                                    </div>
                                  </div>
                                  <div className="flex flex-wrap items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setDetailAccountNum(acc.accountNumber)
                                      }
                                      className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                                    >
                                      View
                                    </button>
                                    {(isAdmin || isCashier) &&
                                      acc.status === 'Active' && (
                                        <button
                                          type="button"
                                          onClick={() => setEditingAccount(acc)}
                                          className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                                        >
                                          Edit
                                        </button>
                                      )}
                                    {isAdmin &&
                                      acc.status === 'Active' &&
                                      acc.accountNumber !==
                                        currentUser.accountNumber && (
                                        <button
                                          type="button"
                                          onClick={() => setClosingAccount(acc)}
                                          className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50"
                                        >
                                          Close
                                        </button>
                                      )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>

                          <div className="mt-4 hidden overflow-x-auto md:block">
                            <table className="w-full text-left text-sm">
                              <thead className="border-b border-slate-200 text-xs text-slate-500">
                                <tr>
                                  <th className="py-2.5 pr-3 font-semibold">
                                    Acc #
                                  </th>
                                  <th className="py-2.5 pr-3 font-semibold">
                                    Holder
                                  </th>
                                  <th className="py-2.5 pr-3 font-semibold">
                                    Role
                                  </th>
                                  <th className="py-2.5 pr-3 font-semibold">
                                    Contact
                                  </th>
                                  <th className="py-2.5 pr-3 font-semibold text-right">
                                    Balance
                                  </th>
                                  <th className="py-2.5 pr-3 font-semibold">
                                    Status
                                  </th>
                                  <th className="py-2.5 text-right font-semibold">
                                    Actions
                                  </th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                                {filteredAccounts.map((acc) => {
                                  const low =
                                    acc.status === 'Active' &&
                                    isLowBalance(acc.balance);
                                  return (
                                    <tr
                                      key={acc.accountNumber}
                                      className="hover:bg-slate-50"
                                    >
                                      <td className="py-3 pr-3 font-mono font-semibold text-slate-800">
                                        #{acc.accountNumber}
                                      </td>
                                      <td className="py-3 pr-3">
                                        <p className="font-medium text-slate-900">
                                          {acc.name}
                                        </p>
                                        <p className="font-mono text-xs text-slate-500">
                                          @{acc.username}
                                        </p>
                                      </td>
                                      <td className="py-3 pr-3 text-slate-700">
                                        {getRoleShortLabel(acc.role)}
                                      </td>
                                      <td className="py-3 pr-3">
                                        <p className="text-slate-800">
                                          {acc.email}
                                        </p>
                                        <p className="font-mono text-xs text-slate-500">
                                          {acc.phone}
                                        </p>
                                      </td>
                                      <td className="py-3 pr-3 text-right font-mono font-semibold tabular-nums">
                                        <span
                                          className={
                                            low
                                              ? 'text-amber-700'
                                              : 'text-slate-900'
                                          }
                                        >
                                          {formatCurrency(acc.balance)}
                                        </span>
                                      </td>
                                      <td className="py-3 pr-3">
                                        <span
                                          className={
                                            acc.status === 'Closed'
                                              ? 'font-medium text-slate-400'
                                              : low
                                                ? 'font-semibold text-amber-700'
                                                : 'font-medium text-emerald-700'
                                          }
                                        >
                                          {acc.status === 'Closed'
                                            ? 'Closed'
                                            : low
                                              ? 'Low Balance'
                                              : 'Active'}
                                        </span>
                                      </td>
                                      <td className="py-3 text-right">
                                        <div className="inline-flex items-center justify-end gap-1.5">
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setDetailAccountNum(
                                                acc.accountNumber
                                              )
                                            }
                                            aria-label={`View account #${acc.accountNumber}`}
                                            className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                                          >
                                            View
                                          </button>
                                          {(isAdmin || isCashier) &&
                                            acc.status === 'Active' && (
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  setEditingAccount(acc)
                                                }
                                                aria-label={`Edit account #${acc.accountNumber}`}
                                                className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                                              >
                                                Edit
                                              </button>
                                            )}
                                          {isAdmin &&
                                            acc.status === 'Active' &&
                                            acc.accountNumber !==
                                              currentUser.accountNumber && (
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  setClosingAccount(acc)
                                                }
                                                aria-label={`Close account #${acc.accountNumber}`}
                                                className="rounded-lg border border-red-200 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50"
                                              >
                                                <Trash2 className="inline h-3 w-3 mr-1" />
                                                Close
                                              </button>
                                            )}
                                        </div>
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* ==================== TRANSACTIONS LEDGER ==================== */}
              {activeNav === 'transactions' && (
                <div className="rounded-2xl border border-slate-200 bg-white p-6">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
                    <div className="flex flex-wrap items-center gap-2">
                      {(['ALL', 'DEPOSIT', 'WITHDRAWAL', 'OPENING_DEPOSIT'] as const).map(
                        (tType) => (
                          <button
                            key={tType}
                            type="button"
                            onClick={() => setTxnTypeFilter(tType)}
                            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                              txnTypeFilter === tType
                                ? 'bg-slate-900 text-white'
                                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                            }`}
                          >
                            {tType === 'ALL'
                              ? 'All Types'
                              : tType.replace('_', ' ')}
                          </button>
                        )
                      )}
                    </div>
                    <span className="font-mono text-xs text-slate-500">
                      {filteredTransactions.length} permanent record(s)
                    </span>
                  </div>

                  {filteredTransactions.length === 0 ? (
                    <div className="py-12 text-center text-sm text-slate-500">
                      No transactions match your current filter.
                    </div>
                  ) : (
                    <div className="mt-4 overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead className="border-b border-slate-200 text-xs text-slate-500">
                          <tr>
                            <th className="py-2.5 pr-3 font-semibold">TXN ID</th>
                            <th className="py-2.5 pr-3 font-semibold">
                              Account
                            </th>
                            <th className="py-2.5 pr-3 font-semibold">Type</th>
                            <th className="py-2.5 pr-3 font-semibold text-right">
                              Amount
                            </th>
                            <th className="py-2.5 pr-3 font-semibold text-right">
                              Prev Bal
                            </th>
                            <th className="py-2.5 pr-3 font-semibold text-right">
                              New Bal
                            </th>
                            <th className="py-2.5 pr-3 font-semibold">Status</th>
                            <th className="py-2.5 pr-3 font-semibold">
                              Timestamp
                            </th>
                            <th className="py-2.5 text-right font-semibold">
                              Receipt
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                          {filteredTransactions.map((t) => (
                            <tr key={t.id} className="hover:bg-slate-50">
                              <td className="py-3 pr-3 font-mono text-xs font-medium text-slate-700">
                                {t.id}
                              </td>
                              <td className="py-3 pr-3">
                                <span className="font-mono text-slate-600">
                                  #{t.accountNumber}
                                </span>{' '}
                                <span className="text-slate-900">
                                  {t.accountHolder}
                                </span>
                              </td>
                              <td className="py-3 pr-3 text-slate-700">
                                {t.type.replace('_', ' ')}
                              </td>
                              <td className="py-3 pr-3 text-right font-mono font-semibold tabular-nums">
                                {formatCurrency(t.amount)}
                              </td>
                              <td className="py-3 pr-3 text-right font-mono text-slate-500 tabular-nums">
                                {formatCurrency(t.previousBalance)}
                              </td>
                              <td className="py-3 pr-3 text-right font-mono font-medium text-slate-900 tabular-nums">
                                {formatCurrency(t.newBalance)}
                              </td>
                              <td className="py-3 pr-3">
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
                              <td className="py-3 pr-3 font-mono text-xs text-slate-500 tabular-nums">
                                {formatDateTime(t.createdAt)}
                              </td>
                              <td className="py-3 text-right">
                                {t.status === 'Completed' ? (
                                  <button
                                    type="button"
                                    onClick={() => openReceiptForTransaction(t)}
                                    className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-blue-700 hover:bg-blue-50"
                                  >
                                    Receipt
                                  </button>
                                ) : (
                                  <span className="text-xs text-slate-400">
                                    Blocked
                                  </span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {/* ==================== DEPOSIT & WITHDRAWAL WORKSPACES ==================== */}
              {activeNav === 'deposits' && !isOfficer && (
                <TransactionWorkspace
                  mode="DEPOSIT"
                  currentUser={currentUser}
                  accounts={accounts}
                  onCompleted={handleTransactionCompleted}
                />
              )}

              {activeNav === 'withdrawals' && !isOfficer && (
                <TransactionWorkspace
                  mode="WITHDRAWAL"
                  currentUser={currentUser}
                  accounts={accounts}
                  onCompleted={handleTransactionCompleted}
                />
              )}

              {/* ==================== REPORTS & AUDIT LOGS ==================== */}
              {activeNav === 'reports' && !isCustomer && summary && (
                <div className="space-y-6">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div className="rounded-2xl border border-slate-200 bg-white p-5">
                      <p className="text-xs font-medium text-slate-500">
                        Total Deposit Volume
                      </p>
                      <p className="mt-2 font-mono text-2xl font-bold text-blue-800 tabular-nums">
                        {formatCurrency(
                          summary.metrics.totalDepositsVolume ?? 0
                        )}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-slate-200 bg-white p-5">
                      <p className="text-xs font-medium text-slate-500">
                        Total Withdrawal Volume
                      </p>
                      <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                        {formatCurrency(
                          summary.metrics.totalWithdrawalsVolume ?? 0
                        )}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-slate-200 bg-white p-5">
                      <p className="text-xs font-medium text-slate-500">
                        Accounts Below $500.00
                      </p>
                      <p className="mt-2 font-mono text-2xl font-bold text-amber-700 tabular-nums">
                        {lowBalanceAccounts.length}
                      </p>
                    </div>
                  </div>

                  {/* Low Balance Report Table */}
                  <div className="rounded-2xl border border-slate-200 bg-white p-6">
                    <div className="flex items-center gap-2">
                      <AlertTriangle className="h-5 w-5 text-amber-600" />
                      <h2 className="font-display text-base font-semibold text-slate-900">
                        Low Balance Monitoring Report (&lt; $500.00)
                      </h2>
                    </div>
                    {lowBalanceAccounts.length === 0 ? (
                      <p className="mt-4 text-sm text-emerald-700">
                        All active accounts maintain balances at or above
                        $500.00.
                      </p>
                    ) : (
                      <div className="mt-4 overflow-x-auto">
                        <table className="w-full text-left text-sm">
                          <thead className="border-b border-slate-200 text-xs text-slate-500">
                            <tr>
                              <th className="py-2 pr-4 font-semibold">Acc #</th>
                              <th className="py-2 pr-4 font-semibold">Holder</th>
                              <th className="py-2 pr-4 font-semibold">Role</th>
                              <th className="py-2 pr-4 font-semibold">Phone</th>
                              <th className="py-2 pr-4 font-semibold text-right">
                                Balance
                              </th>
                              <th className="py-2 text-right font-semibold">
                                Deficit to $500
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {lowBalanceAccounts.map((acc) => (
                              <tr key={acc.accountNumber}>
                                <td className="py-3 pr-4 font-mono font-semibold">
                                  #{acc.accountNumber}
                                </td>
                                <td className="py-3 pr-4 font-medium text-slate-900">
                                  {acc.name}
                                </td>
                                <td className="py-3 pr-4 text-slate-600">
                                  {getRoleShortLabel(acc.role)}
                                </td>
                                <td className="py-3 pr-4 font-mono text-slate-600">
                                  {acc.phone}
                                </td>
                                <td className="py-3 pr-4 text-right font-mono font-bold text-amber-700 tabular-nums">
                                  {formatCurrency(acc.balance)}
                                </td>
                                <td className="py-3 text-right font-mono text-slate-700 tabular-nums">
                                  {formatCurrency(
                                    LOW_BALANCE_LIMIT - acc.balance
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>

                  {/* Audit Logs (Admin & AccountOfficer) */}
                  {(isAdmin || isOfficer) && summary.auditLogs && (
                    <div className="rounded-2xl border border-slate-200 bg-white p-6">
                      <div className="flex items-center gap-2">
                        <UserCheck className="h-5 w-5 text-blue-700" />
                        <h2 className="font-display text-base font-semibold text-slate-900">
                          System Security & Audit Trail
                        </h2>
                      </div>
                      <div className="mt-4 overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead className="border-b border-slate-200 text-slate-500">
                            <tr>
                              <th className="py-2 pr-3 font-semibold">
                                Timestamp
                              </th>
                              <th className="py-2 pr-3 font-semibold">Actor</th>
                              <th className="py-2 pr-3 font-semibold">
                                Action
                              </th>
                              <th className="py-2 font-semibold">Details</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {summary.auditLogs.map((log) => (
                              <tr key={log.id}>
                                <td className="py-2.5 pr-3 font-mono text-slate-500 tabular-nums whitespace-nowrap">
                                  {formatDateTime(log.createdAt)}
                                </td>
                                <td className="py-2.5 pr-3 font-medium text-slate-800 whitespace-nowrap">
                                  {log.actorName} ({log.actorRole})
                                </td>
                                <td className="py-2.5 pr-3 font-mono font-semibold text-blue-800 whitespace-nowrap">
                                  {log.action}
                                </td>
                                <td className="py-2.5 text-slate-700">
                                  {log.details}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* ==================== SETTINGS & PASSWORD RESET ==================== */}
              {activeNav === 'settings' && (
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                  <div className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-5">
                    <h2 className="font-display text-base font-semibold text-slate-900">
                      Profile Information
                    </h2>
                    <p className="mt-1 text-xs text-slate-500">
                      Keep your registered contact details up to date.
                    </p>
                    <dl className="mt-4 space-y-3 text-sm">
                      <div>
                        <dt className="text-xs text-slate-500">Full Name</dt>
                        <dd className="font-medium text-slate-900">
                          {currentUser.name}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500">Email</dt>
                        <dd className="font-medium text-slate-900">
                          {currentUser.email}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500">Phone</dt>
                        <dd className="font-mono text-slate-900">
                          {currentUser.phone}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500">Address</dt>
                        <dd className="text-slate-900">{currentUser.address}</dd>
                      </div>
                    </dl>
                    {!isOfficer && (
                      <button
                        type="button"
                        onClick={() => setEditingAccount(currentUser)}
                        className="mt-5 inline-flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Edit Profile Details
                      </button>
                    )}
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-7">
                    <div className="flex items-center gap-2">
                      <CreditCard className="h-5 w-5 text-blue-700" />
                      <h2 className="font-display text-base font-semibold text-slate-900">
                        Password Reset & Management
                      </h2>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      Passwords require at least 6 characters including 1
                      uppercase letter, 1 lowercase letter, and 1 symbol.
                    </p>

                    {passwordError && (
                      <div
                        role="alert"
                        className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
                      >
                        {passwordError}
                      </div>
                    )}

                    {passwordSuccess && (
                      <div
                        role="status"
                        className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
                      >
                        {passwordSuccess}
                      </div>
                    )}

                    <form
                      onSubmit={handlePasswordUpdateSubmit}
                      className="mt-5 space-y-4"
                    >
                      {isAdmin && (
                        <div>
                          <label
                            htmlFor="admin-reset-target"
                            className="block text-xs font-semibold text-slate-700"
                          >
                            Target Account (Admin Password Management)
                          </label>
                          <select
                            id="admin-reset-target"
                            value={adminResetTarget}
                            onChange={(e) =>
                              setAdminResetTarget(Number(e.target.value))
                            }
                            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-700 focus:outline-none"
                          >
                            {accounts
                              .filter((a) => a.status === 'Active')
                              .map((a) => (
                                <option
                                  key={a.accountNumber}
                                  value={a.accountNumber}
                                >
                                  #{a.accountNumber} · {a.name} ({a.role})
                                </option>
                              ))}
                          </select>
                        </div>
                      )}

                      {(!isAdmin ||
                        adminResetTarget === currentUser.accountNumber) && (
                        <div>
                          <label
                            htmlFor="settings-cur-pass"
                            className="block text-xs font-semibold text-slate-700"
                          >
                            Current Password
                          </label>
                          <div className="relative mt-1">
                            <input
                              id="settings-cur-pass"
                              type={showCurrentPass ? 'text' : 'password'}
                              required
                              value={currentPassword}
                              onChange={(e) =>
                                setCurrentPassword(e.target.value)
                              }
                              className="w-full rounded-lg border border-slate-300 py-2 pr-10 pl-3 text-sm focus:border-blue-700 focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => setShowCurrentPass((v) => !v)}
                              aria-label={
                                showCurrentPass
                                  ? 'Hide current password'
                                  : 'Show current password'
                              }
                              className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-500"
                            >
                              {showCurrentPass ? (
                                <EyeOff className="h-4 w-4" />
                              ) : (
                                <Eye className="h-4 w-4" />
                              )}
                            </button>
                          </div>
                        </div>
                      )}

                      <div>
                        <label
                          htmlFor="settings-new-pass"
                          className="block text-xs font-semibold text-slate-700"
                        >
                          New Password
                        </label>
                        <div className="relative mt-1">
                          <input
                            id="settings-new-pass"
                            type={showNewPass ? 'text' : 'password'}
                            required
                            value={newPassword}
                            onChange={(e) => setNewPassword(e.target.value)}
                            className="w-full rounded-lg border border-slate-300 py-2 pr-10 pl-3 text-sm focus:border-blue-700 focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => setShowNewPass((v) => !v)}
                            aria-label={
                              showNewPass
                                ? 'Hide new password'
                                : 'Show new password'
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

                      <button
                        type="submit"
                        disabled={passwordLoading}
                        className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                      >
                        {passwordLoading && (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        )}
                        Update Password
                      </button>
                    </form>
                  </div>
                </div>
              )}
            </>
          )}
        </main>
      </div>

      {/* Modals */}
      <CreateAccountModal
        open={createModalOpen}
        defaultRole={createDefaultRole}
        onClose={() => setCreateModalOpen(false)}
        onCreated={(acc) => {
          setActionNotice(
            `Account #${acc.accountNumber} (${acc.name}) created successfully.`
          );
          loadWorkspaceData();
        }}
      />

      <UpdateAccountModal
        account={editingAccount}
        canEditIdentity={isAdmin}
        onClose={() => setEditingAccount(null)}
        onUpdated={(acc) => {
          setActionNotice(
            `Account #${acc.accountNumber} (${acc.name}) updated successfully.`
          );
          loadWorkspaceData();
        }}
      />

      <CloseAccountModal
        account={closingAccount}
        onClose={() => setClosingAccount(null)}
        onClosed={(acc) => {
          setActionNotice(
            `Account #${acc.accountNumber} (${acc.name}) has been closed.`
          );
          loadWorkspaceData();
        }}
      />

      <AccountDetailModal
        accountNumber={detailAccountNum}
        onClose={() => setDetailAccountNum(null)}
      />

      <ReceiptModal
        receipt={activeReceipt}
        onClose={() => setActiveReceipt(null)}
      />
    </div>
  );
}
