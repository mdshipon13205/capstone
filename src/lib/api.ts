import {
  AuditLogEntry,
  BankAccount,
  BankTransaction,
  Gender,
  UserRole,
} from '../shared/bankingRules';

let inMemoryAuthToken: string | null = null;

export function setAuthToken(token: string): void {
  inMemoryAuthToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryAuthToken;
}

export function clearAuthToken(): void {
  inMemoryAuthToken = null;
}

export interface TransactionReceipt {
  transactionId: string;
  accountNumber: number;
  accountHolder: string;
  type: 'OPENING_DEPOSIT' | 'DEPOSIT' | 'WITHDRAWAL';
  amount: number;
  previousBalance: number;
  newBalance: number;
  status: 'Completed';
  performedByName: string;
  lowBalanceWarning: boolean;
  note: string;
  createdAt: string;
}

export interface AuthResponse {
  token: string;
  user: BankAccount;
  lowBalanceAlert: boolean;
  openingTransaction?: BankTransaction | null;
}

export interface DashboardSummary {
  role: UserRole;
  account: BankAccount;
  metrics: {
    totalAccounts?: number;
    activeAccounts?: number;
    closedAccounts?: number;
    totalBalance?: number;
    totalCustomers?: number;
    totalStaff?: number;
    totalAdmins?: number;
    totalTransactions?: number;
    lowBalanceCount?: number;
    totalDepositsVolume?: number;
    totalWithdrawalsVolume?: number;
    availableBalance?: number;
    totalDeposited?: number;
    totalWithdrawn?: number;
    transactionCount?: number;
    lowBalanceAlert?: boolean;
  };
  roleBreakdown?: Array<{
    role: UserRole;
    count: number;
    balance: number;
  }>;
  lowBalanceAccounts: BankAccount[];
  recentTransactions: BankTransaction[];
  auditLogs?: AuditLogEntry[];
}

async function apiRequest<T>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (inMemoryAuthToken) {
    headers.set('Authorization', `Bearer ${inMemoryAuthToken}`);
  }

  const response = await fetch(url, {
    ...options,
    headers,
  });

  const contentType = response.headers.get('content-type') || '';
  if (!response.ok) {
    if (contentType.includes('application/json')) {
      const errData = (await response.json()) as { error?: string };
      throw new Error(errData.error || `Request failed (${response.status})`);
    }
    throw new Error(`Request failed with status ${response.status}`);
  }

  if (contentType.includes('application/json')) {
    return (await response.json()) as T;
  }
  return (await response.text()) as unknown as T;
}

export const bankingApi = {
  login(payload: {
    email: string;
    password: string;
    expectedRole?: UserRole;
  }): Promise<AuthResponse> {
    return apiRequest<AuthResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  registerCustomer(payload: {
    name: string;
    dateOfBirth: string;
    gender: Gender;
    phone: string;
    email: string;
    address: string;
    username: string;
    password: string;
    initialDeposit: number;
  }): Promise<AuthResponse> {
    return apiRequest<AuthResponse>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ ...payload, role: 'Customer' }),
    });
  },

  verifyForgotIdentity(payload: {
    accountNumber: number;
    email: string;
    dateOfBirth: string;
  }): Promise<{
    verified: boolean;
    resetToken: string;
    accountName: string;
    accountNumber: number;
  }> {
    return apiRequest('/api/auth/forgot-password/verify', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  resetForgottenPassword(payload: {
    resetToken: string;
    newPassword: string;
  }): Promise<{ message: string }> {
    return apiRequest('/api/auth/forgot-password/reset', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  changePassword(payload: {
    accountNumber?: number;
    currentPassword?: string;
    newPassword: string;
  }): Promise<{ message: string }> {
    return apiRequest('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  logout(): Promise<{ ok: boolean }> {
    return apiRequest('/api/auth/logout', { method: 'POST' });
  },

  getMe(): Promise<{ user: BankAccount }> {
    return apiRequest('/api/auth/me');
  },

  getDashboardSummary(): Promise<DashboardSummary> {
    return apiRequest('/api/dashboard/summary');
  },

  getAccounts(params?: {
    search?: string;
    role?: string;
    status?: string;
    lowBalanceOnly?: boolean;
  }): Promise<{ accounts: BankAccount[]; totalBalance: number; count: number }> {
    const query = new URLSearchParams();
    if (params?.search) query.set('search', params.search);
    if (params?.role) query.set('role', params.role);
    if (params?.status) query.set('status', params.status);
    if (params?.lowBalanceOnly) query.set('lowBalanceOnly', 'true');
    const qs = query.toString();
    return apiRequest(`/api/accounts${qs ? `?${qs}` : ''}`);
  },

  getAccountDetails(accountNumber: number): Promise<{
    account: BankAccount;
    transactions: BankTransaction[];
  }> {
    return apiRequest(`/api/accounts/${accountNumber}`);
  },

  createAccount(payload: {
    role: UserRole;
    name: string;
    dateOfBirth: string;
    gender: Gender;
    phone: string;
    email: string;
    address: string;
    username: string;
    password: string;
    initialDeposit: number;
  }): Promise<{
    account: BankAccount;
    openingTransaction: BankTransaction | null;
  }> {
    return apiRequest('/api/accounts', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateAccount(
    accountNumber: number,
    payload: {
      name: string;
      phone: string;
      email: string;
      address: string;
      dateOfBirth?: string;
      gender?: Gender;
    }
  ): Promise<{ account: BankAccount }> {
    return apiRequest(`/api/accounts/${accountNumber}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  closeAccount(accountNumber: number): Promise<{ account: BankAccount }> {
    return apiRequest(`/api/accounts/${accountNumber}/close`, {
      method: 'POST',
    });
  },

  async exportAccountsCsv(): Promise<string> {
    return apiRequest<string>('/api/accounts/export/csv');
  },

  getTransactions(params?: {
    accountNumber?: number;
    type?: string;
    status?: string;
    search?: string;
  }): Promise<{ transactions: BankTransaction[] }> {
    const query = new URLSearchParams();
    if (params?.accountNumber) {
      query.set('accountNumber', String(params.accountNumber));
    }
    if (params?.type) query.set('type', params.type);
    if (params?.status) query.set('status', params.status);
    if (params?.search) query.set('search', params.search);
    const qs = query.toString();
    return apiRequest(`/api/transactions${qs ? `?${qs}` : ''}`);
  },

  deposit(payload: {
    accountNumber: number;
    amount: number;
    note?: string;
  }): Promise<{ receipt: TransactionReceipt }> {
    return apiRequest('/api/transactions/deposit', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  withdraw(payload: {
    accountNumber: number;
    amount: number;
    note?: string;
  }): Promise<{ receipt: TransactionReceipt }> {
    return apiRequest('/api/transactions/withdraw', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getReportsOverview(): Promise<DashboardSummary> {
    return apiRequest('/api/reports/overview');
  },
};
