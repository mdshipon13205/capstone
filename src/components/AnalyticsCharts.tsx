import { useState } from 'react';
import {
  BankTransaction,
  UserRole,
  formatCurrency,
  getRoleShortLabel,
} from '../shared/bankingRules';

interface CashflowChartProps {
  transactions: BankTransaction[];
}

export function CashflowChart({ transactions }: CashflowChartProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const completed = transactions
    .filter((t) => t.status === 'Completed')
    .slice(0, 8)
    .reverse();

  if (completed.length === 0) {
    return (
      <div className="flex h-52 items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 text-sm text-slate-500">
        No completed transactions recorded yet.
      </div>
    );
  }

  const maxAmount = Math.max(...completed.map((t) => t.amount), 100);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-xs text-slate-500">
        <span>Recent Ledger Movements (Last {completed.length})</span>
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-blue-700" />
            Deposit / Opening
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-slate-800" />
            Withdrawal
          </span>
        </div>
      </div>

      <div className="relative h-52 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
        <div className="flex h-full items-end justify-between gap-2 sm:gap-3">
          {completed.map((txn, idx) => {
            const pct = Math.max(10, Math.round((txn.amount / maxAmount) * 100));
            const isWithdrawal = txn.type === 'WITHDRAWAL';
            const isHovered = hoveredIdx === idx;
            return (
              <div
                key={txn.id}
                className="relative flex h-full flex-1 flex-col items-center justify-end"
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
              >
                {isHovered && (
                  <div className="absolute -top-2 z-10 -translate-y-full rounded-lg border border-slate-200 bg-slate-900 px-2.5 py-1.5 text-xs text-white shadow-lg whitespace-nowrap">
                    <div className="font-mono font-semibold tabular-nums">
                      {isWithdrawal ? '-' : '+'}
                      {formatCurrency(txn.amount)}
                    </div>
                    <div className="text-[11px] text-slate-300">
                      #{txn.accountNumber} · {txn.type.replace('_', ' ')}
                    </div>
                  </div>
                )}
                <div className="flex w-full max-w-[42px] flex-1 items-end">
                  <div
                    style={{ height: `${pct}%` }}
                    className={`w-full rounded-t-md transition-all duration-150 ${
                      isWithdrawal
                        ? isHovered
                          ? 'bg-slate-700'
                          : 'bg-slate-800'
                        : isHovered
                          ? 'bg-blue-600'
                          : 'bg-blue-700'
                    }`}
                  />
                </div>
                <span className="mt-2 font-mono text-[11px] text-slate-500 tabular-nums">
                  #{txn.accountNumber}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

interface RoleDistributionProps {
  breakdown: Array<{
    role: UserRole;
    count: number;
    balance: number;
  }>;
}

export function RoleBalanceDistribution({ breakdown }: RoleDistributionProps) {
  const total = breakdown.reduce((s, b) => s + b.balance, 0);

  return (
    <div className="space-y-4">
      {breakdown.map((item) => {
        const share = total > 0 ? Math.round((item.balance / total) * 100) : 0;
        const barColor =
          item.role === 'Admin'
            ? 'bg-slate-900'
            : item.role === 'Cashier'
              ? 'bg-blue-700'
              : item.role === 'AccountOfficer'
                ? 'bg-blue-500'
                : 'bg-sky-600';

        return (
          <div key={item.role} className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-800">
                {getRoleShortLabel(item.role)}{' '}
                <span className="text-slate-500">({item.count})</span>
              </span>
              <span className="font-mono font-medium text-slate-900 tabular-nums">
                {formatCurrency(item.balance)}{' '}
                <span className="text-slate-500">({share}%)</span>
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                style={{ width: `${Math.max(share, item.balance > 0 ? 3 : 0)}%` }}
                className={`h-full rounded-full transition-all duration-300 ${barColor}`}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
