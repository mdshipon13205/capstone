import { AlertTriangle, CheckCircle2, Printer, X } from 'lucide-react';
import { TransactionReceipt } from '../lib/api';
import { formatCurrency, formatDateTime } from '../shared/bankingRules';

interface ReceiptModalProps {
  receipt: TransactionReceipt | null;
  onClose: () => void;
}

export function ReceiptModal({ receipt, onClose }: ReceiptModalProps) {
  if (!receipt) return null;

  const typeLabel =
    receipt.type === 'OPENING_DEPOSIT'
      ? 'Opening Deposit'
      : receipt.type === 'DEPOSIT'
        ? 'Deposit'
        : 'Withdrawal';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="receipt-modal-title"
    >
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="receipt-modal-title"
                className="text-base font-semibold text-slate-900"
              >
                Transaction Receipt
              </h2>
              <p className="font-mono text-xs text-slate-500 tabular-nums">
                {receipt.transactionId}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close receipt"
            className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-5 p-6">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-center">
            <p className="text-xs font-medium text-slate-500">
              {typeLabel} Amount
            </p>
            <p className="mt-1 font-mono text-3xl font-bold text-slate-900 tabular-nums">
              {receipt.type === 'WITHDRAWAL' ? '-' : '+'}
              {formatCurrency(receipt.amount)}
            </p>
            <p className="mt-1 text-xs font-medium text-emerald-700">
              Status: {receipt.status}
            </p>
          </div>

          {receipt.lowBalanceWarning && (
            <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-amber-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <div className="text-xs leading-relaxed">
                <p className="font-semibold">Low Balance Warning</p>
                <p className="mt-0.5 text-amber-800">
                  Account balance is now below the $500.00 institutional minimum
                  threshold.
                </p>
              </div>
            </div>
          )}

          <dl className="divide-y divide-slate-100 rounded-xl border border-slate-200 text-sm">
            <div className="flex items-center justify-between px-4 py-3">
              <dt className="text-slate-500">Account Number</dt>
              <dd className="font-mono font-semibold text-slate-900 tabular-nums">
                #{receipt.accountNumber}
              </dd>
            </div>
            <div className="flex items-center justify-between px-4 py-3">
              <dt className="text-slate-500">Account Holder</dt>
              <dd className="font-medium text-slate-900">
                {receipt.accountHolder}
              </dd>
            </div>
            <div className="flex items-center justify-between px-4 py-3">
              <dt className="text-slate-500">Previous Balance</dt>
              <dd className="font-mono text-slate-700 tabular-nums">
                {formatCurrency(receipt.previousBalance)}
              </dd>
            </div>
            <div className="flex items-center justify-between px-4 py-3">
              <dt className="text-slate-500">New Balance</dt>
              <dd className="font-mono font-semibold text-blue-800 tabular-nums">
                {formatCurrency(receipt.newBalance)}
              </dd>
            </div>
            <div className="flex items-center justify-between px-4 py-3">
              <dt className="text-slate-500">Authorized By</dt>
              <dd className="text-slate-800">{receipt.performedByName}</dd>
            </div>
            <div className="flex items-center justify-between px-4 py-3">
              <dt className="text-slate-500">Date & Time</dt>
              <dd className="font-mono text-xs text-slate-700 tabular-nums">
                {formatDateTime(receipt.createdAt)}
              </dd>
            </div>
            {receipt.note && (
              <div className="flex items-start justify-between gap-4 px-4 py-3">
                <dt className="shrink-0 text-slate-500">Reference Note</dt>
                <dd className="text-right text-slate-700">{receipt.note}</dd>
              </div>
            )}
          </dl>

          <div className="flex items-center justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <Printer className="h-4 w-4" />
              Print Receipt
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg bg-slate-900 px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
