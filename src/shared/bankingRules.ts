export const LOW_BALANCE_LIMIT = 500.0;

export type UserRole = 'Admin' | 'Cashier' | 'AccountOfficer' | 'Customer';
export type AccountStatus = 'Active' | 'Closed';
export type Gender = 'Male' | 'Female' | 'Other';
export type TransactionType = 'OPENING_DEPOSIT' | 'DEPOSIT' | 'WITHDRAWAL';
export type TransactionStatus = 'Completed' | 'Rejected';

export interface BankAccount {
  accountNumber: number;
  role: UserRole;
  name: string;
  dateOfBirth: string;
  gender: Gender;
  phone: string;
  email: string;
  address: string;
  username: string;
  balance: number;
  status: AccountStatus;
  createdAt: string;
  updatedAt: string;
}

export interface BankTransaction {
  id: string;
  accountNumber: number;
  accountHolder?: string;
  type: TransactionType;
  amount: number;
  previousBalance: number;
  newBalance: number;
  status: TransactionStatus;
  performedByAccount: number | null;
  performedByName: string;
  note: string;
  createdAt: string;
}

export interface AuditLogEntry {
  id: number;
  actorAccountNumber: number | null;
  actorName: string;
  actorRole: string;
  action: string;
  targetAccountNumber: number | null;
  details: string;
  createdAt: string;
}

export function getRoleDisplayName(role: string): string {
  switch (role.toLowerCase()) {
    case 'admin':
      return 'Admin / Bank Manager';
    case 'cashier':
      return 'Cashier / Bank Teller (Staff)';
    case 'accountofficer':
      return 'Account Officer / Auditor (Staff)';
    case 'customer':
    default:
      return 'Customer';
  }
}

export function getRoleShortLabel(role: string): string {
  switch (role.toLowerCase()) {
    case 'admin':
      return 'Bank Manager';
    case 'cashier':
      return 'Bank Teller';
    case 'accountofficer':
      return 'Account Auditor';
    case 'customer':
    default:
      return 'Customer';
  }
}

export function isStaffRole(role: UserRole): boolean {
  return role === 'Cashier' || role === 'AccountOfficer';
}

export function isValidName(name: string): boolean {
  const trimmed = name.trim();
  if (trimmed.length === 0 || trimmed.length > 100) return false;
  let hasAlpha = false;
  for (let i = 0; i < trimmed.length; i++) {
    const ch = trimmed[i];
    if (/[A-Za-z]/.test(ch)) {
      hasAlpha = true;
    } else if (ch !== ' ') {
      return false;
    }
  }
  return hasAlpha;
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function isValidDOB(dob: string): boolean {
  if (dob.length !== 10) return false;
  if (dob[2] !== '/' || dob[5] !== '/') return false;

  for (let i = 0; i < 10; i++) {
    if (i === 2 || i === 5) continue;
    if (!/[0-9]/.test(dob[i])) return false;
  }

  const day = Number(dob.slice(0, 2));
  const month = Number(dob.slice(3, 5));
  const year = Number(dob.slice(6, 10));

  if (year < 1900 || year > 2026) return false;
  if (month < 1 || month > 12) return false;

  const daysInMonth = [0, 31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (isLeapYear(year)) daysInMonth[2] = 29;

  return day >= 1 && day <= daysInMonth[month];
}

export function normalizeGender(input: string): Gender | null {
  const g = input.trim().toLowerCase();
  if (g === 'male' || g === 'm') return 'Male';
  if (g === 'female' || g === 'f') return 'Female';
  if (g === 'other' || g === 'o') return 'Other';
  return null;
}

export function isValidPhone(phone: string): boolean {
  return /^[0-9]{11}$/.test(phone.trim());
}

/**
 * Supports standard emails (user@gmail.com) and multi-domain/hyphenated emails
 * such as 253-35-156@diu.edu.bd from the original C banking validation.
 */
export function isValidEmail(email: string): boolean {
  const len = email.length;
  if (len < 6 || len > 100) return false;

  let atCount = 0;
  let atPos = -1;
  for (let i = 0; i < len; i++) {
    const ch = email[i];
    if (/\s/.test(ch) || ch === ',') return false;
    if (ch === '@') {
      atCount++;
      atPos = i;
    }
  }

  if (atCount !== 1 || atPos <= 0 || atPos >= len - 4) return false;
  if (email[0] === '.' || email[atPos - 1] === '.') return false;

  for (let i = 0; i < atPos; i++) {
    const ch = email[i];
    if (!/[A-Za-z0-9._+-]/.test(ch)) return false;
    if (ch === '.' && email[i + 1] === '.') return false;
  }

  const domainStart = atPos + 1;
  if (
    email[domainStart] === '.' ||
    email[domainStart] === '-' ||
    email[len - 1] === '.' ||
    email[len - 1] === '-'
  ) {
    return false;
  }

  let lastDot = -1;
  for (let i = domainStart; i < len; i++) {
    const ch = email[i];
    if (!/[A-Za-z0-9.-]/.test(ch)) return false;
    if (ch === '.') {
      if (email[i - 1] === '.' || email[i - 1] === '-' || email[i + 1] === '-') {
        return false;
      }
      lastDot = i;
    }
  }

  if (lastDot === -1) return false;
  const tld = email.slice(lastDot + 1);
  if (tld.length < 2) return false;
  return /^[A-Za-z]+$/.test(tld);
}

export function validatePasswordStrength(password: string): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];
  if (password.length < 6) {
    errors.push('Password must be at least 6 characters long.');
  }
  if (!/[A-Z]/.test(password)) {
    errors.push('Must contain at least one uppercase letter (A-Z).');
  }
  if (!/[a-z]/.test(password)) {
    errors.push('Must contain at least one lowercase letter (a-z).');
  }
  if (!/[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?`~]/.test(password)) {
    errors.push('Must contain at least one symbol (!@#$%^&* etc.).');
  }
  return { valid: errors.length === 0, errors };
}

export function isValidUsername(username: string): boolean {
  if (username.length < 4 || username.length > 50) return false;
  if (/\s/.test(username) || username.includes(',')) return false;
  return /^[A-Za-z0-9._-]+$/.test(username);
}

export function sanitizeAddress(address: string): string {
  return address.trim().replace(/,/g, ';');
}

export function verifySufficientBalance(
  currentBalance: number,
  withdrawAmount: number
): { ok: boolean; reason?: string } {
  if (!Number.isFinite(withdrawAmount) || withdrawAmount <= 0) {
    return { ok: false, reason: 'Withdrawal amount must be greater than $0.00.' };
  }
  if (withdrawAmount > currentBalance) {
    return {
      ok: false,
      reason: `Insufficient balance. Available balance is ${formatCurrency(currentBalance)}.`,
    };
  }
  return { ok: true };
}

export function isLowBalance(balance: number): boolean {
  return balance < LOW_BALANCE_LIMIT;
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatDateTime(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}
