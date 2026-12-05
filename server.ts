import crypto from 'node:crypto';
import path from 'node:path';
import express, { NextFunction, Request, Response } from 'express';
import { createServer as createViteServer } from 'vite';
import 'dotenv/config';
import {
  BankAccount,
  Gender,
  UserRole,
  isValidDOB,
  isValidEmail,
  isValidName,
  isValidPhone,
  isValidUsername,
  normalizeGender,
  validatePasswordStrength,
} from './src/shared/bankingRules';
import { BankingDatabase } from './server/db';
import { signToken, verifyPassword, verifyToken } from './server/security';

const PORT = Number(process.env.PORT) || 3000;
const SESSION_TTL_MS = 1000 * 60 * 60 * 8; // 8 hours
const RESET_TOKEN_TTL_MS = 1000 * 60 * 10; // 10 minutes

const db = new BankingDatabase();

interface AuthenticatedRequest extends Request {
  user?: BankAccount;
  sessionId?: string;
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  return header.slice(7).trim();
}

function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }

  const payload = verifyToken(token, 'session');
  if (!payload || !db.isSessionActive(payload.sid)) {
    res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
    return;
  }

  const account = db.getAccountByNumber(payload.accountNumber);
  if (!account || account.status !== 'Active') {
    db.deleteSession(payload.sid);
    res.status(401).json({ error: 'Account is inactive or closed.' });
    return;
  }

  req.user = account;
  req.sessionId = payload.sid;
  next();
}

function requireRoles(...allowedRoles: UserRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!allowedRoles.includes(req.user.role)) {
      res.status(403).json({
        error: `Access denied. Required role: ${allowedRoles.join(' or ')}.`,
      });
      return;
    }
    next();
  };
}

function validateNewAccountPayload(
  body: Record<string, unknown>,
  forcedRole?: UserRole
): { ok: true; data: {
  role: UserRole;
  name: string;
  dateOfBirth: string;
  gender: Gender;
  phone: string;
  email: string;
  address: string;
  username: string;
  plainPassword: string;
  initialDeposit: number;
} } | { ok: false; error: string } {
  const rawRole = forcedRole ?? String(body.role ?? 'Customer');
  const validRoles: UserRole[] = ['Admin', 'Cashier', 'AccountOfficer', 'Customer'];
  if (!validRoles.includes(rawRole as UserRole)) {
    return { ok: false, error: 'Invalid account role selected.' };
  }

  const name = typeof body.name === 'string' ? body.name.trim() : '';
  if (!isValidName(name)) {
    return { ok: false, error: 'Invalid name. Use alphabets and spaces only.' };
  }

  const dateOfBirth = typeof body.dateOfBirth === 'string' ? body.dateOfBirth.trim() : '';
  if (!isValidDOB(dateOfBirth)) {
    return {
      ok: false,
      error: 'Invalid Date of Birth. Must be a valid calendar date in DD/MM/YYYY format.',
    };
  }

  const gender = normalizeGender(typeof body.gender === 'string' ? body.gender : '');
  if (!gender) {
    return { ok: false, error: 'Invalid gender. Choose Male, Female, or Other.' };
  }

  const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
  if (!isValidPhone(phone)) {
    return { ok: false, error: 'Invalid phone number. Must be exactly 11 digits (0-9).' };
  }

  const email = typeof body.email === 'string' ? body.email.trim() : '';
  if (!isValidEmail(email)) {
    return {
      ok: false,
      error: 'Invalid email address format (e.g., user@gmail.com or 253-35-156@diu.edu.bd).',
    };
  }
  if (db.emailExists(email)) {
    return { ok: false, error: 'Email is already registered to another account.' };
  }

  const address = typeof body.address === 'string' ? body.address.trim() : '';
  if (!address) {
    return { ok: false, error: 'Full address cannot be empty.' };
  }

  const username = typeof body.username === 'string' ? body.username.trim() : '';
  if (!isValidUsername(username)) {
    return {
      ok: false,
      error: 'Username must be at least 4 characters with no spaces or commas.',
    };
  }
  if (db.usernameExists(username)) {
    return { ok: false, error: 'Username already exists. Choose another.' };
  }

  const password = typeof body.password === 'string' ? body.password : '';
  const passCheck = validatePasswordStrength(password);
  if (!passCheck.valid) {
    return { ok: false, error: passCheck.errors.join(' ') };
  }

  const rawDeposit = Number(body.initialDeposit ?? 0);
  if (!Number.isFinite(rawDeposit) || rawDeposit < 0) {
    return { ok: false, error: 'Initial deposit must be a valid non-negative number.' };
  }

  return {
    ok: true,
    data: {
      role: rawRole as UserRole,
      name,
      dateOfBirth,
      gender,
      phone,
      email,
      address,
      username,
      plainPassword: password,
      initialDeposit: rawDeposit,
    },
  };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'Meridian National Bank API' });
  });

  /* ==================== AUTHENTICATION ROUTES ==================== */

  app.post('/api/auth/login', (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const expectedRole =
      typeof req.body?.expectedRole === 'string' ? req.body.expectedRole.trim() : '';

    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (!password) {
      res.status(400).json({ error: 'Password is required.' });
      return;
    }

    const row = db.getAccountRowByEmail(email);
    if (!row || !verifyPassword(password, row.passwordHash)) {
      db.recordAuditLog({
        actorAccountNumber: row?.accountNumber ?? null,
        actorName: row?.name ?? email,
        actorRole: row?.role ?? 'Unknown',
        action: 'LOGIN_FAILED',
        targetAccountNumber: row?.accountNumber ?? null,
        details: `Failed login attempt for email ${email}.`,
      });
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    if (row.status !== 'Active') {
      res.status(403).json({
        error: `Account #${row.accountNumber} has been closed. Contact bank administration.`,
      });
      return;
    }

    if (expectedRole && row.role.toLowerCase() !== expectedRole.toLowerCase()) {
      res.status(403).json({
        error: `Access denied. This account is registered as ${row.role}, not ${expectedRole}.`,
      });
      return;
    }

    const sid = crypto.randomUUID();
    db.createSession(sid, row.accountNumber, row.role, SESSION_TTL_MS);
    const token = signToken(
      {
        sid,
        accountNumber: row.accountNumber,
        role: row.role,
        purpose: 'session',
      },
      SESSION_TTL_MS
    );

    db.recordAuditLog({
      actorAccountNumber: row.accountNumber,
      actorName: row.name,
      actorRole: row.role,
      action: 'LOGIN_SUCCESS',
      targetAccountNumber: row.accountNumber,
      details: `Signed in to ${row.role} portal.`,
    });

    const publicAccount = db.getAccountByNumber(row.accountNumber)!;
    res.json({
      token,
      user: publicAccount,
      lowBalanceAlert: publicAccount.balance < 500,
    });
  });

  app.post('/api/auth/register', (req, res) => {
    const requestedRole = typeof req.body?.role === 'string' ? req.body.role : 'Customer';
    if (requestedRole !== 'Customer') {
      res.status(403).json({
        error: 'Public registration is restricted to Customer accounts. Privileged roles require administrator creation.',
      });
      return;
    }

    const validation = validateNewAccountPayload(req.body ?? {}, 'Customer');
    if (!validation.ok) {
      res.status(400).json({ error: validation.error });
      return;
    }

    const { account, openingTransaction } = db.createAccountAtomic(validation.data);
    const sid = crypto.randomUUID();
    db.createSession(sid, account.accountNumber, account.role, SESSION_TTL_MS);
    const token = signToken(
      {
        sid,
        accountNumber: account.accountNumber,
        role: account.role,
        purpose: 'session',
      },
      SESSION_TTL_MS
    );

    res.status(201).json({
      token,
      user: account,
      openingTransaction,
      lowBalanceAlert: account.balance < 500,
    });
  });

  app.post('/api/auth/forgot-password/verify', (req, res) => {
    const accountNumber = Number(req.body?.accountNumber);
    const email = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
    const dateOfBirth =
      typeof req.body?.dateOfBirth === 'string' ? req.body.dateOfBirth.trim() : '';

    if (!Number.isInteger(accountNumber) || accountNumber <= 0) {
      res.status(400).json({ error: 'Please enter a valid numeric Account Number.' });
      return;
    }
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (!isValidDOB(dateOfBirth)) {
      res.status(400).json({ error: 'Please enter Date of Birth in DD/MM/YYYY format.' });
      return;
    }

    const row = db.getAccountRowByNumber(accountNumber);
    if (
      !row ||
      row.status !== 'Active' ||
      row.email.toLowerCase() !== email.toLowerCase() ||
      row.dateOfBirth !== dateOfBirth
    ) {
      res.status(400).json({
        error: 'Identity verification failed. Account Number, Email, or Date of Birth does not match.',
      });
      return;
    }

    const resetToken = signToken(
      {
        sid: crypto.randomUUID(),
        accountNumber: row.accountNumber,
        role: row.role,
        purpose: 'reset',
      },
      RESET_TOKEN_TTL_MS
    );

    res.json({
      verified: true,
      resetToken,
      accountName: row.name,
      accountNumber: row.accountNumber,
    });
  });

  app.post('/api/auth/forgot-password/reset', (req, res) => {
    const resetToken =
      typeof req.body?.resetToken === 'string' ? req.body.resetToken : '';
    const newPassword =
      typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

    const payload = verifyToken(resetToken, 'reset');
    if (!payload) {
      res.status(400).json({
        error: 'Password reset token is expired or invalid. Please re-verify your identity.',
      });
      return;
    }

    const check = validatePasswordStrength(newPassword);
    if (!check.valid) {
      res.status(400).json({ error: check.errors.join(' ') });
      return;
    }

    const target = db.getAccountByNumber(payload.accountNumber);
    if (!target || target.status !== 'Active') {
      res.status(404).json({ error: 'Account not found or closed.' });
      return;
    }

    db.updatePasswordAtomic(payload.accountNumber, newPassword, {
      accountNumber: payload.accountNumber,
      name: target.name,
      role: target.role,
    });

    res.json({ message: 'Password reset successfully. You may now sign in.' });
  });

  app.post('/api/auth/change-password', requireAuth, (req: AuthenticatedRequest, res) => {
    const actor = req.user!;
    const targetAccountNumber = req.body?.accountNumber
      ? Number(req.body.accountNumber)
      : actor.accountNumber;
    const currentPassword =
      typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPassword =
      typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

    if (targetAccountNumber !== actor.accountNumber && actor.role !== 'Admin') {
      res.status(403).json({ error: 'You may only reset your own password.' });
      return;
    }

    const check = validatePasswordStrength(newPassword);
    if (!check.valid) {
      res.status(400).json({ error: check.errors.join(' ') });
      return;
    }

    const targetRow = db.getAccountRowByNumber(targetAccountNumber);
    if (!targetRow || targetRow.status !== 'Active') {
      res.status(404).json({ error: 'Target account not found or closed.' });
      return;
    }

    // Require currentPassword when changing own password
    if (targetAccountNumber === actor.accountNumber) {
      if (!currentPassword || !verifyPassword(currentPassword, targetRow.passwordHash)) {
        res.status(400).json({ error: 'Current password is incorrect.' });
        return;
      }
    }

    db.updatePasswordAtomic(targetAccountNumber, newPassword, {
      accountNumber: actor.accountNumber,
      name: actor.name,
      role: actor.role,
    });

    res.json({
      message: `Password updated securely for Account #${targetAccountNumber}.`,
    });
  });

  app.post('/api/auth/logout', requireAuth, (req: AuthenticatedRequest, res) => {
    if (req.sessionId) {
      db.deleteSession(req.sessionId);
    }
    if (req.user) {
      db.recordAuditLog({
        actorAccountNumber: req.user.accountNumber,
        actorName: req.user.name,
        actorRole: req.user.role,
        action: 'LOGOUT',
        targetAccountNumber: req.user.accountNumber,
        details: 'Signed out of session.',
      });
    }
    res.json({ ok: true });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    res.json({ user: req.user });
  });

  /* ==================== DASHBOARD & ANALYTICS ==================== */

  app.get('/api/dashboard/summary', requireAuth, (req: AuthenticatedRequest, res) => {
    const summary = db.getDashboardSummary(req.user!);
    res.json(summary);
  });

  /* ==================== ACCOUNTS MANAGEMENT ==================== */

  app.get(
    '/api/accounts',
    requireAuth,
    requireRoles('Admin', 'Cashier', 'AccountOfficer'),
    (req: AuthenticatedRequest, res) => {
      const search = typeof req.query.search === 'string' ? req.query.search : '';
      const role = typeof req.query.role === 'string' ? req.query.role : 'ALL';
      const status = typeof req.query.status === 'string' ? req.query.status : 'ALL';
      const lowBalanceOnly = req.query.lowBalanceOnly === 'true';

      const accounts = db.listAccounts({ search, role, status, lowBalanceOnly });
      const activeTotal = accounts
        .filter((a) => a.status === 'Active')
        .reduce((s, a) => s + a.balance, 0);

      res.json({
        accounts,
        totalBalance: Number(activeTotal.toFixed(2)),
        count: accounts.length,
      });
    }
  );

  app.get(
    '/api/accounts/export/csv',
    requireAuth,
    requireRoles('Admin', 'Cashier', 'AccountOfficer'),
    (req: AuthenticatedRequest, res) => {
      const accounts = db.listAccounts();
      const header =
        'AccountNumber,Role,Name,DateOfBirth,Gender,Phone,Email,Address,Username,Status,Balance';
      const escapeCsv = (val: string | number) => {
        const str = String(val);
        if (str.includes(',') || str.includes('"') || str.includes('\n')) {
          return `"${str.replace(/"/g, '""')}"`;
        }
        return str;
      };
      const lines = accounts.map((a) =>
        [
          a.accountNumber,
          a.role,
          escapeCsv(a.name),
          a.dateOfBirth,
          a.gender,
          a.phone,
          escapeCsv(a.email),
          escapeCsv(a.address),
          escapeCsv(a.username),
          a.status,
          a.balance.toFixed(2),
        ].join(',')
      );

      db.recordAuditLog({
        actorAccountNumber: req.user!.accountNumber,
        actorName: req.user!.name,
        actorRole: req.user!.role,
        action: 'RECORDS_EXPORTED',
        details: `Exported ${accounts.length} account records to CSV.`,
      });

      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="meridian_bank_accounts.csv"'
      );
      res.send([header, ...lines].join('\n'));
    }
  );

  app.get('/api/accounts/:accountNumber', requireAuth, (req: AuthenticatedRequest, res) => {
    const accountNumber = Number(req.params.accountNumber);
    if (!Number.isInteger(accountNumber) || accountNumber <= 0) {
      res.status(400).json({ error: 'Invalid account number.' });
      return;
    }

    if (
      req.user!.role === 'Customer' &&
      req.user!.accountNumber !== accountNumber
    ) {
      res.status(403).json({ error: 'Customers can only view their own account details.' });
      return;
    }

    const account = db.getAccountByNumber(accountNumber);
    if (!account) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }

    const transactions = db.listTransactions({ accountNumber, limit: 50 });
    res.json({ account, transactions });
  });

  app.post(
    '/api/accounts',
    requireAuth,
    requireRoles('Admin'),
    (req: AuthenticatedRequest, res) => {
      const validation = validateNewAccountPayload(req.body ?? {});
      if (!validation.ok) {
        res.status(400).json({ error: validation.error });
        return;
      }

      const result = db.createAccountAtomic({
        ...validation.data,
        actorAccountNumber: req.user!.accountNumber,
        actorName: req.user!.name,
        actorRole: req.user!.role,
      });

      res.status(201).json(result);
    }
  );

  app.patch('/api/accounts/:accountNumber', requireAuth, (req: AuthenticatedRequest, res) => {
    const accountNumber = Number(req.params.accountNumber);
    if (!Number.isInteger(accountNumber) || accountNumber <= 0) {
      res.status(400).json({ error: 'Invalid account number.' });
      return;
    }

    if (req.user!.role === 'AccountOfficer') {
      res.status(403).json({
        error: 'Account Officers have read-only audit access and cannot modify account details.',
      });
      return;
    }

    if (
      req.user!.role === 'Customer' &&
      req.user!.accountNumber !== accountNumber
    ) {
      res.status(403).json({ error: 'Customers can only update their own profile.' });
      return;
    }

    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const phone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
    const address = typeof req.body?.address === 'string' ? req.body.address.trim() : '';

    if (!isValidName(name)) {
      res.status(400).json({ error: 'Invalid name. Use alphabets and spaces only.' });
      return;
    }
    if (!isValidPhone(phone)) {
      res.status(400).json({ error: 'Invalid phone number. Must be exactly 11 digits.' });
      return;
    }
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Invalid email address format.' });
      return;
    }
    if (db.emailExists(email, accountNumber)) {
      res.status(400).json({ error: 'Email is already registered to another account.' });
      return;
    }
    if (!address) {
      res.status(400).json({ error: 'Address cannot be empty.' });
      return;
    }

    let dateOfBirth: string | undefined;
    let gender: Gender | undefined;
    if (req.user!.role === 'Admin') {
      if (typeof req.body?.dateOfBirth === 'string' && req.body.dateOfBirth.trim()) {
        if (!isValidDOB(req.body.dateOfBirth.trim())) {
          res.status(400).json({ error: 'Invalid Date of Birth (DD/MM/YYYY).' });
          return;
        }
        dateOfBirth = req.body.dateOfBirth.trim();
      }
      if (typeof req.body?.gender === 'string' && req.body.gender.trim()) {
        const g = normalizeGender(req.body.gender);
        if (!g) {
          res.status(400).json({ error: 'Invalid gender.' });
          return;
        }
        gender = g;
      }
    }

    try {
      const updated = db.updateAccountAtomic(accountNumber, {
        name,
        phone,
        email,
        address,
        dateOfBirth,
        gender,
        actorAccountNumber: req.user!.accountNumber,
        actorName: req.user!.name,
        actorRole: req.user!.role,
      });
      res.json({ account: updated });
    } catch (err) {
      if ((err as Error).message === 'ACCOUNT_NOT_FOUND') {
        res.status(404).json({ error: 'Account not found.' });
        return;
      }
      res.status(500).json({ error: 'Failed to update account.' });
    }
  });

  app.post(
    '/api/accounts/:accountNumber/close',
    requireAuth,
    requireRoles('Admin'),
    (req: AuthenticatedRequest, res) => {
      const accountNumber = Number(req.params.accountNumber);
      if (!Number.isInteger(accountNumber) || accountNumber <= 0) {
        res.status(400).json({ error: 'Invalid account number.' });
        return;
      }
      if (accountNumber === req.user!.accountNumber) {
        res.status(400).json({
          error: 'You cannot close your own active administrator session account.',
        });
        return;
      }

      try {
        const closed = db.closeAccountAtomic(accountNumber, {
          accountNumber: req.user!.accountNumber,
          name: req.user!.name,
          role: req.user!.role,
        });
        res.json({ account: closed });
      } catch (err) {
        const msg = (err as Error).message;
        if (msg === 'ACCOUNT_NOT_FOUND') {
          res.status(404).json({ error: 'Account not found.' });
          return;
        }
        if (msg === 'ALREADY_CLOSED') {
          res.status(400).json({ error: 'Account is already closed.' });
          return;
        }
        res.status(500).json({ error: 'Failed to close account.' });
      }
    }
  );

  /* ==================== TRANSACTIONS (ATOMIC LEDGER) ==================== */

  app.get('/api/transactions', requireAuth, (req: AuthenticatedRequest, res) => {
    const type = typeof req.query.type === 'string' ? req.query.type : 'ALL';
    const status = typeof req.query.status === 'string' ? req.query.status : 'ALL';
    const search = typeof req.query.search === 'string' ? req.query.search : '';

    let accountNumber: number | undefined;
    if (req.user!.role === 'Customer') {
      accountNumber = req.user!.accountNumber;
    } else if (req.query.accountNumber) {
      const parsed = Number(req.query.accountNumber);
      if (Number.isInteger(parsed) && parsed > 0) accountNumber = parsed;
    }

    const transactions = db.listTransactions({
      accountNumber,
      type,
      status,
      search,
      limit: 250,
    });
    res.json({ transactions });
  });

  app.post('/api/transactions/deposit', requireAuth, (req: AuthenticatedRequest, res) => {
    if (req.user!.role === 'AccountOfficer') {
      res.status(403).json({
        error: 'Account Officers / Auditors cannot execute deposit transactions.',
      });
      return;
    }

    const targetAcc =
      req.user!.role === 'Customer'
        ? req.user!.accountNumber
        : Number(req.body?.accountNumber);
    const amount = Number(req.body?.amount);
    const note = typeof req.body?.note === 'string' ? req.body.note : '';

    if (!Number.isInteger(targetAcc) || targetAcc <= 0) {
      res.status(400).json({ error: 'Please specify a valid Account Number.' });
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      res.status(400).json({ error: 'Deposit amount must be greater than $0.00.' });
      return;
    }

    try {
      const receipt = db.depositAtomic({
        accountNumber: targetAcc,
        amount,
        note,
        actorAccountNumber: req.user!.accountNumber,
        actorName: req.user!.name,
        actorRole: req.user!.role,
      });
      res.status(201).json({ receipt });
    } catch (err) {
      const msg = (err as Error).message;
      if (msg === 'ACCOUNT_NOT_FOUND') {
        res.status(404).json({ error: `Account #${targetAcc} was not found.` });
        return;
      }
      if (msg === 'ACCOUNT_CLOSED') {
        res.status(400).json({ error: `Account #${targetAcc} is closed.` });
        return;
      }
      res.status(400).json({ error: 'Unable to process deposit.' });
    }
  });

  app.post('/api/transactions/withdraw', requireAuth, (req: AuthenticatedRequest, res) => {
    if (req.user!.role === 'AccountOfficer') {
      res.status(403).json({
        error: 'Account Officers / Auditors cannot execute withdrawal transactions.',
      });
      return;
    }

    const targetAcc =
      req.user!.role === 'Customer'
        ? req.user!.accountNumber
        : Number(req.body?.accountNumber);
    const amount = Number(req.body?.amount);
    const note = typeof req.body?.note === 'string' ? req.body.note : '';

    if (!Number.isInteger(targetAcc) || targetAcc <= 0) {
      res.status(400).json({ error: 'Please specify a valid Account Number.' });
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      res.status(400).json({ error: 'Withdrawal amount must be greater than $0.00.' });
      return;
    }

    try {
      const receipt = db.withdrawAtomic({
        accountNumber: targetAcc,
        amount,
        note,
        actorAccountNumber: req.user!.accountNumber,
        actorName: req.user!.name,
        actorRole: req.user!.role,
      });
      res.status(201).json({ receipt });
    } catch (err) {
      const typedErr = err as Error & { code?: string };
      if (typedErr.code === 'INSUFFICIENT_BALANCE') {
        res.status(400).json({ error: typedErr.message });
        return;
      }
      if (typedErr.message === 'ACCOUNT_NOT_FOUND') {
        res.status(404).json({ error: `Account #${targetAcc} was not found.` });
        return;
      }
      if (typedErr.message === 'ACCOUNT_CLOSED') {
        res.status(400).json({ error: `Account #${targetAcc} is closed.` });
        return;
      }
      res.status(400).json({ error: 'Unable to process withdrawal.' });
    }
  });

  /* ==================== REPORTS & AUDIT LOGS ==================== */

  app.get(
    '/api/reports/overview',
    requireAuth,
    requireRoles('Admin', 'Cashier', 'AccountOfficer'),
    (req: AuthenticatedRequest, res) => {
      const summary = db.getDashboardSummary(req.user!);
      const auditLogs =
        req.user!.role === 'Admin' || req.user!.role === 'AccountOfficer'
          ? db.listAuditLogs(120)
          : [];
      res.json({
        ...summary,
        auditLogs,
      });
    }
  );

  /* ==================== VITE / STATIC SERVING ==================== */

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Meridian National Bank server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
