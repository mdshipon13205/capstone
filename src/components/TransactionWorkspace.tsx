import { FormEvent, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  Loader2,
  Search,
} from 'lucide-react';
import { TransactionReceipt, bankingApi } from '../lib/api';
import {
  BankAccount,
  formatCurrency,
  getRoleShortLabel,
  isLowBalance,
  verifySufficientBalance,
} from '../shared/bankingRules';

interface TransactionWorkspaceProps {
  mode: 'DEPOSIT' | 'WITHDRAWAL';
  currentUser: BankAccount;
  accounts: BankAccount[];
  onCompleted: (receipt: TransactionReceipt) => void;
}

export function TransactionWorkspace({
  mode,
  currentUser,
  accounts,
  onCompleted,
}: TransactionWorkspaceProps) {
  const isCustomer = currentUser.role === 'Customer';
  const activeAccounts = useMemo(
    () => accounts.filter((a) => a.status === 'Active'),
    [accounts]
  );

  const [accountQuery, setAccountQuery] = useState('');
  const [selectedAccountNum, setSelectedAccountNum] = useState<number>(
    isCustomer
      ? currentUser.accountNumber
      : activeAccounts[0]?.accountNumber ?? currentUser.accountNumber
  );
  const [amountInput, setAmountInput] = useState('');
  const [note, setNote] = useState('');
  const [step, setStep] = useState<'entry' | 'confirm'>('entry');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filteredAccounts = useMemo(() => {
    const q = accountQuery.trim().toLowerCase();
    if (!q) return activeAccounts;
    return activeAccounts.filter(
      (a) =>
        String(a.accountNumber).includes(q) ||
        a.name.toLowerCase().includes(q) ||
        a.email.toLowerCase().includes(q)
    );
  }, [activeAccounts, accountQuery]);

  const targetAccount = useMemo(() => {
    if (isCustomer) return currentUser;
    return (
      activeAccounts.find((a) => a.accountNumber === selectedAccountNum) ??
      filteredAccounts[0] ??
      null
    );
  }, [isCustomer, currentUser, activeAccounts, selectedAccountNum, filteredAccounts]);

  const numericAmount = Number(amountInput);
  const isAmountValid = Number.isFinite(numericAmount) && numericAmount > 0;

  const balanceCheck = useMemo(() => {
    if (!targetAccount || !isAmountValid) return { ok: true };
    if (mode === 'WITHDRAWAL') {
      return verifySufficientBalance(targetAccount.balance, numericAmount);
    }
    return { ok: true };
  }, [mode, targetAccount, isAmountValid, numericAmount]);

  const projectedBalance = useMemo(() => {
    if (!targetAccount || !isAmountValid) return targetAccount?.balance ?? 0;
    return mode === 'DEPOSIT'
      ? targetAccount.balance + numericAmount
      : Math.max(0, targetAccount.balance - numericAmount);
  }, [mode, targetAccount, isAmountValid, numericAmount]);

  function handleProceedToConfirm(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (!targetAccount) {
      setError('Please select a valid active account.');
      return;
    }
    if (!isAmountValid) {
      setError('Please enter a valid positive amount greater than $0.00.');
      return;
    }
    if (mode === 'WITHDRAWAL') {
      const check = verifySufficientBalance(targetAccount.balance, numericAmount);
      if (!check.ok) {
        setError(check.reason || 'Insufficient balance.');
        return;
      }
    }
    setStep('confirm');
  }

  async function handleConfirmSubmit() {
    if (!targetAccount || !isAmountValid) return;
    setLoading(true);
    setError(null);
    try {
      const res =
        mode === 'DEPOSIT'
          ? await bankingApi.deposit({
              accountNumber: targetAccount.accountNumber,
              amount: numericAmount,
              note: note.trim() || undefined,
            })
          : await bankingApi.withdraw({
              accountNumber: targetAccount.accountNumber,
              amount: numericAmount,
              note: note.trim() || undefined,
            });

      setAmountInput('');
      setNote('');
      setStep('entry');
      onCompleted(res.receipt);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Transaction processing failed.'
      );
      setStep('entry');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left: Account Selector (for Staff/Admin) or Personal Account Summary (Customer) */}
      <div className="space-y-4 lg:col-span-5">
        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="font-display text-base font-semibold text-slate-900">
            {isCustomer ? 'Source / Target Account' : '1. Search & Select Account'}
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            {isCustomer
              ? 'Customer transactions are strictly scoped to your personal account.'
              : 'Select an active bank account by Account Number, Holder Name, or Email.'}
          </p>

          {!isCustomer && (
            <div className="mt-4 space-y-3">
              <div className="relative">
                <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  aria-label="Search accounts for transaction"
                  value={accountQuery}
                  onChange={(e) => setAccountQuery(e.target.value)}
                  placeholder="Search #1004, Rahim, email..."
                  className="w-full rounded-lg border border-slate-300 py-2 pr-3 pl-9 text-sm focus:border-blue-700 focus:outline-none"
                />
              </div>

              <div className="max-h-64 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200">
                {filteredAccounts.length === 0 ? (
                  <p className="p-4 text-center text-xs text-slate-500">
                    No matching active accounts found.
                  </p>
                ) : (
                  filteredAccounts.map((acc) => {
                    const isSelected = targetAccount?.accountNumber === acc.accountNumber;
                    return (
                      <button
                        key={acc.accountNumber}
                        type="button"
                        onClick={() => {
                          setSelectedAccountNum(acc.accountNumber);
                          setStep('entry');
                          setError(null);
                        }}
                        className={`flex w-full items-center justify-between px-4 py-3 text-left transition-colors ${
                          isSelected
                            ? 'bg-blue-50 text-blue-950'
                            : 'bg-white hover:bg-slate-50'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-slate-900">
                            <span className="font-mono text-slate-600">
                              #{acc.accountNumber}
                            </span>{' '}
                            · {acc.name}
                          </p>
                          <p className="truncate text-xs text-slate-500">
                            {getRoleShortLabel(acc.role)} · {acc.email}
                          </p>
                        </div>
                        <div className="ml-3 text-right shrink-0">
                          <p className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                            {formatCurrency(acc.balance)}
                          </p>
                          {isLowBalance(acc.balance) && (
                            <p className="text-[11px] font-medium text-amber-700">
                              Low Balance
                            </p>
                          )}
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {targetAccount && (
            <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">
                  Selected Account
                </span>
                <span className="font-mono text-xs font-semibold text-slate-700">
                  #{targetAccount.accountNumber}
                </span>
              </div>
              <p className="mt-1 font-display text-lg font-semibold text-slate-900">
                {targetAccount.name}
              </p>
              <div className="mt-3 flex items-baseline justify-between border-t border-slate-200 pt-3">
                <span className="text-xs text-slate-500">
                  Available Balance
                </span>
                <span className="font-mono text-xl font-bold text-blue-800 tabular-nums">
                  {formatCurrency(targetAccount.balance)}
                </span>
              </div>
              {isLowBalance(targetAccount.balance) && (
                <div className="mt-3 flex items-center gap-2 text-xs font-medium text-amber-700">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  <span>Currently below $500.00 minimum threshold</span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Right: Deposit / Withdrawal Form & Confirmation */}
      <div className="lg:col-span-7">
        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <div className="flex items-center gap-3 border-b border-slate-200 pb-4">
            <div
              className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                mode === 'DEPOSIT'
                  ? 'bg-blue-50 text-blue-700'
                  : 'bg-slate-900 text-white'
              }`}
            >
              {mode === 'DEPOSIT' ? (
                <ArrowDownLeft className="h-5 w-5" />
              ) : (
                <ArrowUpRight className="h-5 w-5" />
              )}
            </div>
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-900">
                {mode === 'DEPOSIT' ? 'Deposit Funds' : 'Withdraw Funds'}
              </h2>
              <p className="text-xs text-slate-500">
                {mode === 'DEPOSIT'
                  ? 'Credits account balance atomically and generates a transaction receipt.'
                  : 'Verifies sufficient available balance prior to atomic debit.'}
              </p>
            </div>
          </div>

          {error && (mode !== 'WITHDRAWAL' || balanceCheck.ok) && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
            >
              {error}
            </div>
          )}

          {step === 'entry' ? (
            <form onSubmit={handleProceedToConfirm} className="mt-5 space-y-5">
              <div>
                <label
                  htmlFor="txn-amount"
                  className="block text-sm font-medium text-slate-700"
                >
                  {mode === 'DEPOSIT' ? 'Deposit Amount ($)' : 'Withdrawal Amount ($)'}
                </label>
                <input
                  id="txn-amount"
                  type="number"
                  min="0.01"
                  step="0.01"
                  required
                  value={amountInput}
                  onChange={(e) => {
                    setAmountInput(e.target.value);
                    setError(null);
                  }}
                  placeholder="0.00"
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-4 py-3 font-mono text-2xl font-semibold text-slate-900 tabular-nums focus:border-blue-700 focus:ring-2 focus:ring-blue-700/20 focus:outline-none"
                />

                <div className="mt-2.5 flex flex-wrap gap-2">
                  {[50, 100, 250, 500, 1000].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => {
                        setAmountInput(String(preset));
                        setError(null);
                      }}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-mono text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100"
                    >
                      ${preset}
                    </button>
                  ))}
                </div>
              </div>

              {mode === 'WITHDRAWAL' && isAmountValid && !balanceCheck.ok && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-800"
                >
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{balanceCheck.reason}</span>
                </div>
              )}

              <div>
                <label
                  htmlFor="txn-note"
                  className="block text-sm font-medium text-slate-700"
                >
                  Reference Note (Optional)
                </label>
                <input
                  id="txn-note"
                  type="text"
                  maxLength={120}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={
                    mode === 'DEPOSIT'
                      ? 'Branch cash deposit / check clearing'
                      : 'Counter withdrawal / utility settlement'
                  }
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-700 focus:outline-none"
                />
              </div>

              {targetAccount && isAmountValid && balanceCheck.ok && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-600">Current Balance</span>
                    <span className="font-mono font-medium text-slate-900 tabular-nums">
                      {formatCurrency(targetAccount.balance)}
                    </span>
                  </div>
                  <div className="mt-2 flex items-center justify-between border-t border-slate-200 pt-2">
                    <span className="font-medium text-slate-800">
                      Projected Balance
                    </span>
                    <span className="font-mono font-bold text-blue-800 tabular-nums">
                      {formatCurrency(projectedBalance)}
                    </span>
                  </div>
                  {isLowBalance(projectedBalance) && (
                    <p className="mt-2 text-xs font-medium text-amber-700">
                      Note: Projected balance will be below the $500.00 threshold.
                    </p>
                  )}
                </div>
              )}

              <button
                type="submit"
                disabled={!targetAccount}
                className="inline-flex w-full items-center justify-center rounded-lg bg-blue-700 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-60"
              >
                Review & Confirm{' '}
                {mode === 'DEPOSIT' ? 'Deposit' : 'Withdrawal'}
              </button>
            </form>
          ) : (
            <div className="mt-5 space-y-5">
              <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-5">
                <div className="flex items-center gap-2 text-xs font-semibold text-blue-800">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Confirm Transaction Details</span>
                </div>
                <dl className="mt-4 space-y-2.5 text-sm">
                  <div className="flex justify-between">
                    <dt className="text-slate-600">Account</dt>
                    <dd className="font-medium text-slate-900">
                      #{targetAccount?.accountNumber} · {targetAccount?.name}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-slate-600">Operation</dt>
                    <dd className="font-semibold text-slate-900">
                      {mode === 'DEPOSIT' ? 'Deposit' : 'Withdrawal'}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-slate-600">Amount</dt>
                    <dd className="font-mono text-lg font-bold text-slate-900 tabular-nums">
                      {formatCurrency(numericAmount)}
                    </dd>
                  </div>
                  <div className="flex justify-between border-t border-blue-200 pt-2">
                    <dt className="text-slate-700">New Balance</dt>
                    <dd className="font-mono font-bold text-blue-900 tabular-nums">
                      {formatCurrency(projectedBalance)}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setStep('entry')}
                  disabled={loading}
                  className="flex-1 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Back to Edit
                </button>
                <button
                  type="button"
                  onClick={handleConfirmSubmit}
                  disabled={loading}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                >
                  {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                  Authorize & Execute
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
