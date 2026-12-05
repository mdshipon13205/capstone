import { useState } from 'react';
import {
  ArrowRight,
  Building2,
  ClipboardCheck,
  CreditCard,
  Lock,
  ShieldCheck,
  UserCheck,
  Users,
} from 'lucide-react';
import { UserRole } from '../shared/bankingRules';

interface LandingPageProps {
  onSelectPortal: (role: UserRole, mode?: 'login' | 'register' | 'forgot') => void;
}

export function LandingPage({ onSelectPortal }: LandingPageProps) {
  const [heroImgError, setHeroImgError] = useState(false);
  const [vaultImgError, setVaultImgError] = useState(false);

  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-6 py-4">
          <a
            href="#overview"
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            Meridian Bank
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600"
          >
            <a
              href="#overview"
              className="transition-colors hover:text-slate-900 hover:underline underline-offset-4 whitespace-nowrap shrink-0"
            >
              Overview
            </a>
            <a
              href="#portals"
              className="transition-colors hover:text-slate-900 hover:underline underline-offset-4 whitespace-nowrap shrink-0"
            >
              Portals
            </a>
            <a
              href="#security"
              className="transition-colors hover:text-slate-900 hover:underline underline-offset-4 whitespace-nowrap shrink-0"
            >
              Security
            </a>
            <a
              href="#about"
              className="transition-colors hover:text-slate-900 hover:underline underline-offset-4 whitespace-nowrap shrink-0"
            >
              About
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => onSelectPortal('Customer', 'login')}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0"
            >
              Access Portal
            </button>
          </div>
        </div>
      </header>

      <main>
        {/* Hero Section */}
        <section
          id="overview"
          className="mx-auto max-w-7xl px-6 pt-12 pb-16 lg:pt-16 lg:pb-20"
        >
          <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12">
            <div className="flex flex-col justify-between space-y-8 lg:col-span-6 lg:py-4">
              <div className="space-y-6">
                <div className="flex items-center gap-2 text-xs font-medium text-blue-800">
                  <ShieldCheck className="h-4 w-4 shrink-0" />
                  <span>Secure Banking Architecture</span>
                  <span aria-hidden="true">·</span>
                  <span>Role-Based Access Control</span>
                </div>

                <h1 className="font-display text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl lg:text-[52px] lg:leading-[1.08] [text-wrap:balance]">
                  Institutional ledger control for modern banking operations.
                </h1>

                <p className="max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
                  Meridian National Bank unifies executive administration, teller
                  operations, independent auditing, and personal customer
                  banking on a single persistent transaction ledger.
                </p>

                <div className="flex flex-wrap items-center gap-4 pt-2">
                  <button
                    type="button"
                    onClick={() => onSelectPortal('Customer', 'login')}
                    className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-6 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0"
                  >
                    Sign In to Banking Portal
                    <ArrowRight className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectPortal('Customer', 'register')}
                    className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
                  >
                    Open Customer Account
                  </button>
                </div>
              </div>

              <div className="border-t border-slate-200 pt-6 text-xs text-slate-500">
                Protected by salted scrypt authentication, atomic SQLite
                transactions, and automated $500.00 minimum balance alerts.
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative h-full min-h-[320px] overflow-hidden rounded-2xl border border-slate-200 bg-slate-900">
                {!heroImgError ? (
                  <img
                    src="/src/assets/images/hero_banking_atrium_1796489997140.jpg"
                    alt="Meridian National Bank architectural headquarters atrium"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgError(true)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full min-h-[320px] flex-col items-center justify-center bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 p-8 text-white">
                    <Building2 className="h-12 w-12 text-blue-300" />
                    <p className="mt-4 font-display text-lg font-semibold">
                      Meridian National Bank
                    </p>
                  </div>
                )}
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/15 to-transparent" />
                <div className="absolute right-6 bottom-6 left-6 flex items-end justify-between text-white">
                  <div>
                    <p className="text-xs font-medium text-blue-200">
                      Core Ledger Platform
                    </p>
                    <p className="mt-1 font-display text-lg font-semibold">
                      Atomic Balance & Receipt Verification
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Full-width 4-Column Operational Strip */}
          <div className="mt-12 grid grid-cols-2 gap-6 border-y border-slate-200 py-8 lg:grid-cols-4">
            <div>
              <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
                4 Portals
              </p>
              <p className="mt-1 text-sm text-slate-600">
                Admin, Cashier, Auditor & Customer workspaces
              </p>
            </div>
            <div>
              <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
                100% Atomic
              </p>
              <p className="mt-1 text-sm text-slate-600">
                Every balance update writes a permanent ledger entry
              </p>
            </div>
            <div>
              <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
                $500.00
              </p>
              <p className="mt-1 text-sm text-slate-600">
                Automatic threshold for low-balance risk flagging
              </p>
            </div>
            <div>
              <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
                scrypt + HMAC
              </p>
              <p className="mt-1 text-sm text-slate-600">
                Salted credential hashing and signed bearer sessions
              </p>
            </div>
          </div>
        </section>

        {/* Role Portals Section */}
        <section id="portals" className="bg-slate-50 py-16 lg:py-20">
          <div className="mx-auto max-w-7xl px-6">
            <div className="max-w-2xl space-y-3">
              <p className="text-xs font-semibold text-blue-700">
                Role-Scoped Access
              </p>
              <h2 className="font-display text-3xl font-bold tracking-tight text-slate-900 [text-wrap:balance]">
                Select your designated banking portal
              </h2>
              <p className="text-base text-slate-600">
                Permissions are strictly enforced on the server for every API
                endpoint and ledger action.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
              {/* Admin */}
              <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6">
                <div>
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-900 text-white">
                    <ShieldCheck className="h-5 w-5" />
                  </div>
                  <h3 className="mt-5 font-display text-lg font-semibold text-slate-900">
                    Admin / Bank Manager
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    Full bank governance: create staff & customer accounts, close
                    accounts, execute transactions, and inspect audit trails.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectPortal('Admin', 'login')}
                  className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-slate-800 whitespace-nowrap"
                >
                  Admin Login
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>

              {/* Staff - Cashier */}
              <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6">
                <div>
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-700 text-white">
                    <CreditCard className="h-5 w-5" />
                  </div>
                  <h3 className="mt-5 font-display text-lg font-semibold text-slate-900">
                    Cashier / Bank Teller
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    Branch teller workflow: process verified deposits and
                    withdrawals, update customer contact records, and export CSVs.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectPortal('Cashier', 'login')}
                  className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-800 whitespace-nowrap"
                >
                  Staff Login (Cashier)
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>

              {/* Staff - Account Officer */}
              <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6">
                <div>
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-blue-800">
                    <ClipboardCheck className="h-5 w-5" />
                  </div>
                  <h3 className="mt-5 font-display text-lg font-semibold text-slate-900">
                    Account Officer / Auditor
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    Independent oversight: monitor low-balance warnings under
                    $500, review total bank deposits, and verify audit logs.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectPortal('AccountOfficer', 'login')}
                  className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap"
                >
                  Staff Login (Auditor)
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>

              {/* Customer */}
              <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6">
                <div>
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                    <Users className="h-5 w-5" />
                  </div>
                  <h3 className="mt-5 font-display text-lg font-semibold text-slate-900">
                    Customer Banking
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    Personal account access: check available balance, deposit or
                    withdraw funds, update profile, and view receipts.
                  </p>
                </div>
                <div className="mt-6 flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectPortal('Customer', 'login')}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-800 whitespace-nowrap"
                  >
                    Customer Login
                    <ArrowRight className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectPortal('Customer', 'register')}
                    className="inline-flex w-full items-center justify-center rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
                  >
                    Register Customer Account
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Security & System Architecture Section */}
        <section id="security" className="py-16 lg:py-24">
          <div className="mx-auto max-w-7xl px-6">
            <div className="grid grid-cols-1 items-stretch gap-12 lg:grid-cols-12">
              <div className="lg:col-span-5">
                <div className="relative h-full min-h-[300px] overflow-hidden rounded-2xl border border-slate-200 bg-slate-900">
                  {!vaultImgError ? (
                    <img
                      src="/src/assets/images/vault_security_architecture_1796489998206.jpg"
                      alt="Precision steel and navy glass banking vault corridor"
                      referrerPolicy="no-referrer"
                      onError={() => setVaultImgError(true)}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full min-h-[300px] flex-col items-center justify-center bg-slate-900 p-8 text-white">
                      <Lock className="h-10 w-10 text-blue-400" />
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-8 lg:col-span-7">
                <div className="space-y-3">
                  <p className="text-xs font-semibold text-blue-700">
                    Security & Integrity
                  </p>
                  <h2 className="font-display text-3xl font-bold tracking-tight text-slate-900 [text-wrap:balance]">
                    Engineered for verifiable transaction accuracy
                  </h2>
                  <p className="text-base text-slate-600">
                    Rebuilt from the ground up with persistent relational
                    storage, server-side authorization checks, and immutable
                    receipt tracking.
                  </p>
                </div>

                <div className="divide-y divide-slate-200 border-y border-slate-200">
                  <div className="py-5">
                    <h3 className="font-display text-base font-semibold text-slate-900">
                      01. Salted scrypt Credential Protection
                    </h3>
                    <p className="mt-1.5 text-sm text-slate-600">
                      All passwords are protected with per-user 16-byte random
                      salts and scrypt key derivation on the server. Plaintext
                      credentials are never stored or exposed.
                    </p>
                  </div>
                  <div className="py-5">
                    <h3 className="font-display text-base font-semibold text-slate-900">
                      02. Atomic Balance & Transaction Ledger
                    </h3>
                    <p className="mt-1.5 text-sm text-slate-600">
                      Deposits and withdrawals execute inside immediate SQLite
                      database transactions, guaranteeing balances and permanent
                      transaction records never diverge.
                    </p>
                  </div>
                  <div className="py-5">
                    <h3 className="font-display text-base font-semibold text-slate-900">
                      03. Automated $500.00 Low-Balance Threshold
                    </h3>
                    <p className="mt-1.5 text-sm text-slate-600">
                      Accounts dropping below $500.00 trigger immediate warning
                      indicators across customer dashboards, receipts, and
                      auditor monitoring reports.
                    </p>
                  </div>
                  <div className="py-5">
                    <h3 className="font-display text-base font-semibold text-slate-900">
                      04. Strict Privilege Separation
                    </h3>
                    <p className="mt-1.5 text-sm text-slate-600">
                      Public registration is strictly scoped to Customer
                      accounts. Only authenticated Bank Managers can provision
                      Cashier, Auditor, or Admin accounts.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* About the Banking System */}
        <section
          id="about"
          className="border-t border-slate-200 bg-slate-900 py-16 text-white lg:py-20"
        >
          <div className="mx-auto max-w-7xl px-6">
            <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
              <div className="lg:col-span-5">
                <div className="flex items-center gap-2 text-xs font-medium text-blue-300">
                  <UserCheck className="h-4 w-4" />
                  <span>About Meridian National Bank</span>
                </div>
                <h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-white [text-wrap:balance]">
                  Full-stack evolution of the Banking Transaction Management
                  System
                </h2>
              </div>
              <div className="space-y-4 text-sm leading-relaxed text-slate-300 lg:col-span-7 lg:text-base">
                <p>
                  Meridian National Bank preserves every operational rule from
                  the foundational transaction management specification—from
                  calendar leap-year DOB validation, 11-digit phone formats,
                  and multi-domain email checks to sequential 1001+ account
                  numbering and CSV record portability.
                </p>
                <p>
                  Upgraded into a modern client-server architecture, the
                  platform adds permanent transaction receipts, interactive
                  balance analytics, role-specific workspaces, and server-side
                  session enforcement.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-800 bg-slate-950 py-10 text-slate-400">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-6 sm:flex-row sm:items-center">
          <div>
            <p className="font-display text-base font-semibold text-white">
              Meridian National Bank
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Educational Banking Transaction Management Platform · Simulated
              ledger funds only
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs">
            <button
              type="button"
              onClick={() => onSelectPortal('Admin', 'login')}
              className="hover:text-white"
            >
              Admin Portal
            </button>
            <button
              type="button"
              onClick={() => onSelectPortal('Cashier', 'login')}
              className="hover:text-white"
            >
              Cashier Portal
            </button>
            <button
              type="button"
              onClick={() => onSelectPortal('AccountOfficer', 'login')}
              className="hover:text-white"
            >
              Auditor Portal
            </button>
            <button
              type="button"
              onClick={() => onSelectPortal('Customer', 'login')}
              className="hover:text-white"
            >
              Customer Portal
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
