import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import {
  AccountStatus,
  AuditLogEntry,
  BankAccount,
  BankTransaction,
  Gender,
  LOW_BALANCE_LIMIT,
  TransactionType,
  UserRole,
  isLowBalance,
  sanitizeAddress,
  verifySufficientBalance,
} from '../src/shared/bankingRules';
import { hashPassword } from './security';

interface AccountRow {
  accountNumber: number;
  role: UserRole;
  name: string;
  dateOfBirth: string;
  gender: Gender;
  phone: string;
  email: string;
  address: string;
  username: string;
  passwordHash: string;
  balance: number;
  status: AccountStatus;
  createdAt: string;
  updatedAt: string;
}

export interface CreateAccountInput {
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
  actorAccountNumber?: number | null;
  actorName?: string;
  actorRole?: string;
}

export interface UpdateAccountInput {
  name: string;
  phone: string;
  email: string;
  address: string;
  dateOfBirth?: string;
  gender?: Gender;
  actorAccountNumber: number;
  actorName: string;
  actorRole: string;
}

export interface TransactionReceipt {
  transactionId: string;
  accountNumber: number;
  accountHolder: string;
  type: TransactionType;
  amount: number;
  previousBalance: number;
  newBalance: number;
  status: 'Completed';
  performedByName: string;
  lowBalanceWarning: boolean;
  note: string;
  createdAt: string;
}

function toPublicAccount(row: AccountRow): BankAccount {
  return {
    accountNumber: row.accountNumber,
    role: row.role,
    name: row.name,
    dateOfBirth: row.dateOfBirth,
    gender: row.gender,
    phone: row.phone,
    email: row.email,
    address: row.address,
    username: row.username,
    balance: Number(row.balance.toFixed(2)),
    status: row.status,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function generateTransactionId(): string {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `TXN-${y}${m}${d}-${rand}`;
}

export class BankingDatabase {
  private db: DatabaseSync;

  constructor(dbPath?: string) {
    const resolvedPath =
      dbPath ?? path.resolve(process.cwd(), 'data', 'meridian_bank.db');
    if (resolvedPath !== ':memory:') {
      fs.mkdirSync(path.dirname(resolvedPath), { recursive: true });
    }
    this.db = new DatabaseSync(resolvedPath);
    this.db.exec('PRAGMA journal_mode = WAL;');
    this.db.exec('PRAGMA foreign_keys = ON;');
    this.initSchema();
    this.seedDefaultsIfEmpty();
  }

  private initSchema(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS accounts (
        accountNumber INTEGER PRIMARY KEY AUTOINCREMENT,
        role TEXT NOT NULL CHECK(role IN ('Admin', 'Cashier', 'AccountOfficer', 'Customer')),
        name TEXT NOT NULL,
        dateOfBirth TEXT NOT NULL,
        gender TEXT NOT NULL CHECK(gender IN ('Male', 'Female', 'Other')),
        phone TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE COLLATE NOCASE,
        address TEXT NOT NULL,
        username TEXT NOT NULL UNIQUE,
        passwordHash TEXT NOT NULL,
        balance REAL NOT NULL DEFAULT 0 CHECK(balance >= 0),
        status TEXT NOT NULL DEFAULT 'Active' CHECK(status IN ('Active', 'Closed')),
        createdAt TEXT NOT NULL,
        updatedAt TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS transactions (
        id TEXT PRIMARY KEY,
        accountNumber INTEGER NOT NULL,
        accountHolder TEXT NOT NULL,
        type TEXT NOT NULL CHECK(type IN ('OPENING_DEPOSIT', 'DEPOSIT', 'WITHDRAWAL')),
        amount REAL NOT NULL CHECK(amount >= 0),
        previousBalance REAL NOT NULL,
        newBalance REAL NOT NULL,
        status TEXT NOT NULL CHECK(status IN ('Completed', 'Rejected')),
        performedByAccount INTEGER,
        performedByName TEXT NOT NULL,
        note TEXT NOT NULL DEFAULT '',
        createdAt TEXT NOT NULL,
        FOREIGN KEY (accountNumber) REFERENCES accounts(accountNumber)
      );

      CREATE TABLE IF NOT EXISTS audit_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        actorAccountNumber INTEGER,
        actorName TEXT NOT NULL,
        actorRole TEXT NOT NULL,
        action TEXT NOT NULL,
        targetAccountNumber INTEGER,
        details TEXT NOT NULL,
        createdAt TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS sessions (
        id TEXT PRIMARY KEY,
        accountNumber INTEGER NOT NULL,
        role TEXT NOT NULL,
        expiresAt TEXT NOT NULL,
        createdAt TEXT NOT NULL,
        FOREIGN KEY (accountNumber) REFERENCES accounts(accountNumber)
      );

      CREATE INDEX IF NOT EXISTS idx_transactions_account ON transactions(accountNumber, createdAt DESC);
      CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(createdAt DESC);
    `);
  }

  private seedDefaultsIfEmpty(): void {
    const row = this.db
      .prepare('SELECT COUNT(*) AS count FROM accounts')
      .get() as { count: number };
    if (row.count > 0) return;

    const baseTime = new Date(Date.now() - 86400000 * 6);
    const seedAccounts: Array<{
      accountNumber: number;
      role: UserRole;
      name: string;
      dateOfBirth: string;
      gender: Gender;
      phone: string;
      email: string;
      address: string;
      username: string;
      plainPass: string;
      balance: number;
      dayOffset: number;
    }> = [
      {
        accountNumber: 1001,
        role: 'Admin',
        name: 'Ikhtiar Ahmed',
        dateOfBirth: '10/05/2003',
        gender: 'Male',
        phone: '01711000001',
        email: 'admin@bank.com',
        address: 'Ashulia; Dhaka',
        username: 'admin',
        plainPass: process.env.SEED_ADMIN_PASSWORD || 'Admin@123',
        balance: 50000.0,
        dayOffset: 0,
      },
      {
        accountNumber: 1002,
        role: 'Cashier',
        name: 'Samiul Islam',
        dateOfBirth: '15/08/2002',
        gender: 'Male',
        phone: '01711000002',
        email: 'cashier@bank.com',
        address: 'Savar; Dhaka',
        username: 'cashier',
        plainPass: process.env.SEED_CASHIER_PASSWORD || 'Cash@123',
        balance: 15000.0,
        dayOffset: 1,
      },
      {
        accountNumber: 1003,
        role: 'AccountOfficer',
        name: 'Siam Hasan',
        dateOfBirth: '20/11/2002',
        gender: 'Male',
        phone: '01711000003',
        email: 'officer@bank.com',
        address: 'Mirpur; Dhaka',
        username: 'officer',
        plainPass: process.env.SEED_OFFICER_PASSWORD || 'Offi@123',
        balance: 20000.0,
        dayOffset: 2,
      },
      {
        accountNumber: 1004,
        role: 'Customer',
        name: 'Rahim Uddin',
        dateOfBirth: '12/03/2000',
        gender: 'Male',
        phone: '01711000004',
        email: 'rahim@gmail.com',
        address: 'Dhanmondi; Dhaka',
        username: 'customer1',
        plainPass: process.env.SEED_CUSTOMER1_PASSWORD || 'Cust@123',
        balance: 5000.0,
        dayOffset: 3,
      },
      {
        accountNumber: 1005,
        role: 'Customer',
        name: 'Karim Mia',
        dateOfBirth: '25/07/2001',
        gender: 'Male',
        phone: '01711000005',
        email: 'karim@gmail.com',
        address: 'Uttara; Dhaka',
        username: 'customer2',
        plainPass: process.env.SEED_CUSTOMER2_PASSWORD || 'LowB@123',
        balance: 300.0,
        dayOffset: 4,
      },
    ];

    this.db.exec('BEGIN IMMEDIATE');
    try {
      const insertAcc = this.db.prepare(`
        INSERT INTO accounts (
          accountNumber, role, name, dateOfBirth, gender, phone, email,
          address, username, passwordHash, balance, status, createdAt, updatedAt
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Active', ?, ?)
      `);

      const insertTxn = this.db.prepare(`
        INSERT INTO transactions (
          id, accountNumber, accountHolder, type, amount, previousBalance,
          newBalance, status, performedByAccount, performedByName, note, createdAt
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 'Completed', ?, ?, ?, ?)
      `);

      for (const acc of seedAccounts) {
        const ts = new Date(
          baseTime.getTime() + acc.dayOffset * 86400000
        ).toISOString();
        insertAcc.run(
          acc.accountNumber,
          acc.role,
          acc.name,
          acc.dateOfBirth,
          acc.gender,
          acc.phone,
          acc.email,
          acc.address,
          acc.username,
          hashPassword(acc.plainPass),
          acc.balance,
          ts,
          ts
        );
        insertTxn.run(
          generateTransactionId(),
          acc.accountNumber,
          acc.name,
          'OPENING_DEPOSIT',
          acc.balance,
          0,
          acc.balance,
          acc.accountNumber,
          acc.name,
          'Migrated initial ledger opening deposit',
          ts
        );
      }

      // Add a realistic seeded deposit & withdrawal on Rahim & Karim so charts and history look rich out of the box
      const day5 = new Date(baseTime.getTime() + 5 * 86400000).toISOString();
      insertTxn.run(
        generateTransactionId(),
        1004,
        'Rahim Uddin',
        'DEPOSIT',
        1200.0,
        3800.0,
        5000.0,
        1002,
        'Samiul Islam',
        'Branch counter cash deposit',
        day5
      );
      const day6 = new Date(baseTime.getTime() + 5.5 * 86400000).toISOString();
      insertTxn.run(
        generateTransactionId(),
        1005,
        'Karim Mia',
        'WITHDRAWAL',
        200.0,
        500.0,
        300.0,
        1005,
        'Karim Mia',
        'Utility disbursement withdrawal',
        day6
      );

      this.db
        .prepare(
          `INSERT INTO audit_logs (actorAccountNumber, actorName, actorRole, action, targetAccountNumber, details, createdAt)
           VALUES (?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          1001,
          'System Migration',
          'System',
          'DATABASE_INITIALIZED',
          null,
          'Migrated 5 baseline banking records (Accounts #1001-#1005) with scrypt password protection.',
          new Date().toISOString()
        );

      this.db.exec('COMMIT');
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }
  }

  recordAuditLog(entry: {
    actorAccountNumber: number | null;
    actorName: string;
    actorRole: string;
    action: string;
    targetAccountNumber?: number | null;
    details: string;
  }): void {
    this.db
      .prepare(
        `INSERT INTO audit_logs (actorAccountNumber, actorName, actorRole, action, targetAccountNumber, details, createdAt)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        entry.actorAccountNumber,
        entry.actorName,
        entry.actorRole,
        entry.action,
        entry.targetAccountNumber ?? null,
        entry.details,
        new Date().toISOString()
      );
  }

  getAccountRowByEmail(email: string): AccountRow | null {
    const row = this.db
      .prepare('SELECT * FROM accounts WHERE LOWER(email) = LOWER(?)')
      .get(email.trim()) as AccountRow | undefined;
    return row ?? null;
  }

  getAccountRowByNumber(accountNumber: number): AccountRow | null {
    const row = this.db
      .prepare('SELECT * FROM accounts WHERE accountNumber = ?')
      .get(accountNumber) as AccountRow | undefined;
    return row ?? null;
  }

  getAccountByNumber(accountNumber: number): BankAccount | null {
    const row = this.getAccountRowByNumber(accountNumber);
    return row ? toPublicAccount(row) : null;
  }

  emailExists(email: string, ignoreAccountNumber?: number): boolean {
    if (ignoreAccountNumber !== undefined) {
      const row = this.db
        .prepare(
          'SELECT accountNumber FROM accounts WHERE LOWER(email) = LOWER(?) AND accountNumber != ?'
        )
        .get(email.trim(), ignoreAccountNumber);
      return Boolean(row);
    }
    const row = this.db
      .prepare('SELECT accountNumber FROM accounts WHERE LOWER(email) = LOWER(?)')
      .get(email.trim());
    return Boolean(row);
  }

  usernameExists(username: string): boolean {
    const row = this.db
      .prepare('SELECT accountNumber FROM accounts WHERE LOWER(username) = LOWER(?)')
      .get(username.trim());
    return Boolean(row);
  }

  listAccounts(filters?: {
    search?: string;
    role?: string;
    status?: string;
    lowBalanceOnly?: boolean;
  }): BankAccount[] {
    const conditions: string[] = [];
    const params: Array<string | number> = [];

    if (filters?.role && filters.role !== 'ALL') {
      conditions.push('role = ?');
      params.push(filters.role);
    }
    if (filters?.status && filters.status !== 'ALL') {
      conditions.push('status = ?');
      params.push(filters.status);
    }
    if (filters?.lowBalanceOnly) {
      conditions.push("balance < ? AND status = 'Active'");
      params.push(LOW_BALANCE_LIMIT);
    }
    if (filters?.search && filters.search.trim().length > 0) {
      const q = `%${filters.search.trim()}%`;
      conditions.push(
        '(CAST(accountNumber AS TEXT) LIKE ? OR name LIKE ? OR email LIKE ? OR phone LIKE ? OR username LIKE ?)'
      );
      params.push(q, q, q, q, q);
    }

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const rows = this.db
      .prepare(`SELECT * FROM accounts ${whereClause} ORDER BY accountNumber ASC`)
      .all(...params) as unknown as AccountRow[];

    return rows.map(toPublicAccount);
  }

  createAccountAtomic(input: CreateAccountInput): {
    account: BankAccount;
    openingTransaction: BankTransaction | null;
  } {
    const now = new Date().toISOString();
    const cleanedAddress = sanitizeAddress(input.address);
    const roundedDeposit = Number(input.initialDeposit.toFixed(2));
    const passwordHash = hashPassword(input.plainPassword);

    this.db.exec('BEGIN IMMEDIATE');
    try {
      const maxRow = this.db
        .prepare('SELECT COALESCE(MAX(accountNumber), 1000) AS maxAcc FROM accounts')
        .get() as { maxAcc: number };
      const nextAccNumber = maxRow.maxAcc + 1;

      this.db
        .prepare(
          `INSERT INTO accounts (
            accountNumber, role, name, dateOfBirth, gender, phone, email,
            address, username, passwordHash, balance, status, createdAt, updatedAt
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Active', ?, ?)`
        )
        .run(
          nextAccNumber,
          input.role,
          input.name.trim(),
          input.dateOfBirth.trim(),
          input.gender,
          input.phone.trim(),
          input.email.trim(),
          cleanedAddress,
          input.username.trim(),
          passwordHash,
          roundedDeposit,
          now,
          now
        );

      let openingTxn: BankTransaction | null = null;
      if (roundedDeposit >= 0) {
        const txnId = generateTransactionId();
        const actorNum = input.actorAccountNumber ?? nextAccNumber;
        const actorName = input.actorName ?? input.name.trim();
        this.db
          .prepare(
            `INSERT INTO transactions (
              id, accountNumber, accountHolder, type, amount, previousBalance,
              newBalance, status, performedByAccount, performedByName, note, createdAt
            ) VALUES (?, ?, ?, 'OPENING_DEPOSIT', ?, 0, ?, 'Completed', ?, ?, ?, ?)`
          )
          .run(
            txnId,
            nextAccNumber,
            input.name.trim(),
            roundedDeposit,
            roundedDeposit,
            actorNum,
            actorName,
            'Initial account opening deposit',
            now
          );
        openingTxn = {
          id: txnId,
          accountNumber: nextAccNumber,
          accountHolder: input.name.trim(),
          type: 'OPENING_DEPOSIT',
          amount: roundedDeposit,
          previousBalance: 0,
          newBalance: roundedDeposit,
          status: 'Completed',
          performedByAccount: actorNum,
          performedByName: actorName,
          note: 'Initial account opening deposit',
          createdAt: now,
        };
      }

      this.db
        .prepare(
          `INSERT INTO audit_logs (actorAccountNumber, actorName, actorRole, action, targetAccountNumber, details, createdAt)
           VALUES (?, ?, ?, 'ACCOUNT_CREATED', ?, ?, ?)`
        )
        .run(
          input.actorAccountNumber ?? nextAccNumber,
          input.actorName ?? input.name.trim(),
          input.actorRole ?? input.role,
          nextAccNumber,
          `Created ${input.role} account #${nextAccNumber} (${input.name.trim()}) with opening balance $${roundedDeposit.toFixed(2)}.`,
          now
        );

      this.db.exec('COMMIT');
      const created = this.getAccountByNumber(nextAccNumber)!;
      return { account: created, openingTransaction: openingTxn };
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }
  }

  updateAccountAtomic(
    accountNumber: number,
    input: UpdateAccountInput
  ): BankAccount {
    const now = new Date().toISOString();
    const cleanedAddress = sanitizeAddress(input.address);

    this.db.exec('BEGIN IMMEDIATE');
    try {
      const existing = this.getAccountRowByNumber(accountNumber);
      if (!existing) {
        throw new Error('ACCOUNT_NOT_FOUND');
      }

      const dob = input.dateOfBirth ? input.dateOfBirth.trim() : existing.dateOfBirth;
      const gender = input.gender ?? existing.gender;

      this.db
        .prepare(
          `UPDATE accounts
           SET name = ?, phone = ?, email = ?, address = ?, dateOfBirth = ?, gender = ?, updatedAt = ?
           WHERE accountNumber = ?`
        )
        .run(
          input.name.trim(),
          input.phone.trim(),
          input.email.trim(),
          cleanedAddress,
          dob,
          gender,
          now,
          accountNumber
        );

      this.db
        .prepare(
          `INSERT INTO audit_logs (actorAccountNumber, actorName, actorRole, action, targetAccountNumber, details, createdAt)
           VALUES (?, ?, ?, 'ACCOUNT_UPDATED', ?, ?, ?)`
        )
        .run(
          input.actorAccountNumber,
          input.actorName,
          input.actorRole,
          accountNumber,
          `Updated profile information for account #${accountNumber} (${input.name.trim()}).`,
          now
        );

      this.db.exec('COMMIT');
      return this.getAccountByNumber(accountNumber)!;
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }
  }

  closeAccountAtomic(
    accountNumber: number,
    actor: { accountNumber: number; name: string; role: string }
  ): BankAccount {
    const now = new Date().toISOString();
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const existing = this.getAccountRowByNumber(accountNumber);
      if (!existing) throw new Error('ACCOUNT_NOT_FOUND');
      if (existing.status === 'Closed') throw new Error('ALREADY_CLOSED');

      this.db
        .prepare(
          `UPDATE accounts SET status = 'Closed', updatedAt = ? WHERE accountNumber = ?`
        )
        .run(now, accountNumber);

      this.db
        .prepare('DELETE FROM sessions WHERE accountNumber = ?')
        .run(accountNumber);

      this.db
        .prepare(
          `INSERT INTO audit_logs (actorAccountNumber, actorName, actorRole, action, targetAccountNumber, details, createdAt)
           VALUES (?, ?, ?, 'ACCOUNT_CLOSED', ?, ?, ?)`
        )
        .run(
          actor.accountNumber,
          actor.name,
          actor.role,
          accountNumber,
          `Closed account #${accountNumber} (${existing.name}, ${existing.role}) with final balance $${existing.balance.toFixed(2)}.`,
          now
        );

      this.db.exec('COMMIT');
      return this.getAccountByNumber(accountNumber)!;
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }
  }

  depositAtomic(params: {
    accountNumber: number;
    amount: number;
    note?: string;
    actorAccountNumber: number;
    actorName: string;
    actorRole: string;
  }): TransactionReceipt {
    const cleanAmount = Number(params.amount.toFixed(2));
    if (!Number.isFinite(cleanAmount) || cleanAmount <= 0) {
      throw new Error('INVALID_AMOUNT');
    }

    const now = new Date().toISOString();
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const acc = this.getAccountRowByNumber(params.accountNumber);
      if (!acc) throw new Error('ACCOUNT_NOT_FOUND');
      if (acc.status !== 'Active') throw new Error('ACCOUNT_CLOSED');

      const prevBalance = Number(acc.balance.toFixed(2));
      const newBalance = Number((prevBalance + cleanAmount).toFixed(2));
      const txnId = generateTransactionId();
      const noteText =
        params.note?.trim() || 'Counter / Portal deposit transaction';

      this.db
        .prepare(
          `UPDATE accounts SET balance = ?, updatedAt = ? WHERE accountNumber = ?`
        )
        .run(newBalance, now, acc.accountNumber);

      this.db
        .prepare(
          `INSERT INTO transactions (
            id, accountNumber, accountHolder, type, amount, previousBalance,
            newBalance, status, performedByAccount, performedByName, note, createdAt
          ) VALUES (?, ?, ?, 'DEPOSIT', ?, ?, ?, 'Completed', ?, ?, ?, ?)`
        )
        .run(
          txnId,
          acc.accountNumber,
          acc.name,
          cleanAmount,
          prevBalance,
          newBalance,
          params.actorAccountNumber,
          params.actorName,
          noteText,
          now
        );

      this.db
        .prepare(
          `INSERT INTO audit_logs (actorAccountNumber, actorName, actorRole, action, targetAccountNumber, details, createdAt)
           VALUES (?, ?, ?, 'DEPOSIT', ?, ?, ?)`
        )
        .run(
          params.actorAccountNumber,
          params.actorName,
          params.actorRole,
          acc.accountNumber,
          `Deposited $${cleanAmount.toFixed(2)} into account #${acc.accountNumber} (${prevBalance.toFixed(2)} -> ${newBalance.toFixed(2)}).`,
          now
        );

      this.db.exec('COMMIT');

      return {
        transactionId: txnId,
        accountNumber: acc.accountNumber,
        accountHolder: acc.name,
        type: 'DEPOSIT',
        amount: cleanAmount,
        previousBalance: prevBalance,
        newBalance,
        status: 'Completed',
        performedByName: params.actorName,
        lowBalanceWarning: isLowBalance(newBalance),
        note: noteText,
        createdAt: now,
      };
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }
  }

  withdrawAtomic(params: {
    accountNumber: number;
    amount: number;
    note?: string;
    actorAccountNumber: number;
    actorName: string;
    actorRole: string;
  }): TransactionReceipt {
    const cleanAmount = Number(params.amount.toFixed(2));
    if (!Number.isFinite(cleanAmount) || cleanAmount <= 0) {
      throw new Error('INVALID_AMOUNT');
    }

    const now = new Date().toISOString();
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const acc = this.getAccountRowByNumber(params.accountNumber);
      if (!acc) throw new Error('ACCOUNT_NOT_FOUND');
      if (acc.status !== 'Active') throw new Error('ACCOUNT_CLOSED');

      const prevBalance = Number(acc.balance.toFixed(2));
      const check = verifySufficientBalance(prevBalance, cleanAmount);

      if (!check.ok) {
        const rejectedTxnId = generateTransactionId();
        this.db
          .prepare(
            `INSERT INTO transactions (
              id, accountNumber, accountHolder, type, amount, previousBalance,
              newBalance, status, performedByAccount, performedByName, note, createdAt
            ) VALUES (?, ?, ?, 'WITHDRAWAL', ?, ?, ?, 'Rejected', ?, ?, ?, ?)`
          )
          .run(
            rejectedTxnId,
            acc.accountNumber,
            acc.name,
            cleanAmount,
            prevBalance,
            prevBalance,
            params.actorAccountNumber,
            params.actorName,
            check.reason || 'Insufficient balance verification failed',
            now
          );

        this.db
          .prepare(
            `INSERT INTO audit_logs (actorAccountNumber, actorName, actorRole, action, targetAccountNumber, details, createdAt)
             VALUES (?, ?, ?, 'WITHDRAWAL_REJECTED', ?, ?, ?)`
          )
          .run(
            params.actorAccountNumber,
            params.actorName,
            params.actorRole,
            acc.accountNumber,
            `Rejected withdrawal of $${cleanAmount.toFixed(2)} on account #${acc.accountNumber}. Available: $${prevBalance.toFixed(2)}.`,
            now
          );

        this.db.exec('COMMIT');
        const err = new Error(check.reason || 'Insufficient balance');
        (err as Error & { code?: string }).code = 'INSUFFICIENT_BALANCE';
        throw err;
      }

      const newBalance = Number((prevBalance - cleanAmount).toFixed(2));
      const txnId = generateTransactionId();
      const noteText =
        params.note?.trim() || 'Counter / Portal withdrawal transaction';

      this.db
        .prepare(
          `UPDATE accounts SET balance = ?, updatedAt = ? WHERE accountNumber = ?`
        )
        .run(newBalance, now, acc.accountNumber);

      this.db
        .prepare(
          `INSERT INTO transactions (
            id, accountNumber, accountHolder, type, amount, previousBalance,
            newBalance, status, performedByAccount, performedByName, note, createdAt
          ) VALUES (?, ?, ?, 'WITHDRAWAL', ?, ?, ?, 'Completed', ?, ?, ?, ?)`
        )
        .run(
          txnId,
          acc.accountNumber,
          acc.name,
          cleanAmount,
          prevBalance,
          newBalance,
          params.actorAccountNumber,
          params.actorName,
          noteText,
          now
        );

      this.db
        .prepare(
          `INSERT INTO audit_logs (actorAccountNumber, actorName, actorRole, action, targetAccountNumber, details, createdAt)
           VALUES (?, ?, ?, 'WITHDRAWAL', ?, ?, ?)`
        )
        .run(
          params.actorAccountNumber,
          params.actorName,
          params.actorRole,
          acc.accountNumber,
          `Withdrew $${cleanAmount.toFixed(2)} from account #${acc.accountNumber} (${prevBalance.toFixed(2)} -> ${newBalance.toFixed(2)}).`,
          now
        );

      this.db.exec('COMMIT');

      return {
        transactionId: txnId,
        accountNumber: acc.accountNumber,
        accountHolder: acc.name,
        type: 'WITHDRAWAL',
        amount: cleanAmount,
        previousBalance: prevBalance,
        newBalance,
        status: 'Completed',
        performedByName: params.actorName,
        lowBalanceWarning: isLowBalance(newBalance),
        note: noteText,
        createdAt: now,
      };
    } catch (err) {
      if ((err as Error & { code?: string }).code !== 'INSUFFICIENT_BALANCE') {
        try {
          this.db.exec('ROLLBACK');
        } catch {
          // already committed or rolled back
        }
      }
      throw err;
    }
  }

  updatePasswordAtomic(
    accountNumber: number,
    newPlainPassword: string,
    actor: { accountNumber: number | null; name: string; role: string }
  ): void {
    const now = new Date().toISOString();
    const newHash = hashPassword(newPlainPassword);

    this.db.exec('BEGIN IMMEDIATE');
    try {
      const existing = this.getAccountRowByNumber(accountNumber);
      if (!existing) throw new Error('ACCOUNT_NOT_FOUND');

      this.db
        .prepare(
          'UPDATE accounts SET passwordHash = ?, updatedAt = ? WHERE accountNumber = ?'
        )
        .run(newHash, now, accountNumber);

      this.db
        .prepare(
          `INSERT INTO audit_logs (actorAccountNumber, actorName, actorRole, action, targetAccountNumber, details, createdAt)
           VALUES (?, ?, ?, 'PASSWORD_RESET', ?, ?, ?)`
        )
        .run(
          actor.accountNumber,
          actor.name,
          actor.role,
          accountNumber,
          `Password updated securely for account #${accountNumber} (${existing.email}).`,
          now
        );

      this.db.exec('COMMIT');
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }
  }

  listTransactions(filters?: {
    accountNumber?: number;
    type?: string;
    status?: string;
    search?: string;
    limit?: number;
  }): BankTransaction[] {
    const conditions: string[] = [];
    const params: Array<string | number> = [];

    if (filters?.accountNumber !== undefined) {
      conditions.push('accountNumber = ?');
      params.push(filters.accountNumber);
    }
    if (filters?.type && filters.type !== 'ALL') {
      conditions.push('type = ?');
      params.push(filters.type);
    }
    if (filters?.status && filters.status !== 'ALL') {
      conditions.push('status = ?');
      params.push(filters.status);
    }
    if (filters?.search && filters.search.trim().length > 0) {
      const q = `%${filters.search.trim()}%`;
      conditions.push(
        '(id LIKE ? OR CAST(accountNumber AS TEXT) LIKE ? OR accountHolder LIKE ? OR note LIKE ?)'
      );
      params.push(q, q, q, q);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const limit = Math.min(filters?.limit ?? 200, 500);
    params.push(limit);

    const rows = this.db
      .prepare(
        `SELECT * FROM transactions ${where} ORDER BY createdAt DESC LIMIT ?`
      )
      .all(...params) as unknown as BankTransaction[];

    return rows.map((r) => ({
      ...r,
      amount: Number(r.amount.toFixed(2)),
      previousBalance: Number(r.previousBalance.toFixed(2)),
      newBalance: Number(r.newBalance.toFixed(2)),
    }));
  }

  listAuditLogs(limit = 100): AuditLogEntry[] {
    return this.db
      .prepare('SELECT * FROM audit_logs ORDER BY id DESC LIMIT ?')
      .all(Math.min(limit, 250)) as unknown as AuditLogEntry[];
  }

  createSession(sessionId: string, accountNumber: number, role: UserRole, ttlMs: number): void {
    const now = new Date();
    const expiresAt = new Date(now.getTime() + ttlMs).toISOString();
    this.db
      .prepare(
        'INSERT INTO sessions (id, accountNumber, role, expiresAt, createdAt) VALUES (?, ?, ?, ?, ?)'
      )
      .run(sessionId, accountNumber, role, expiresAt, now.toISOString());
  }

  isSessionActive(sessionId: string): boolean {
    const row = this.db
      .prepare('SELECT expiresAt FROM sessions WHERE id = ?')
      .get(sessionId) as { expiresAt: string } | undefined;
    if (!row) return false;
    if (new Date(row.expiresAt).getTime() < Date.now()) {
      this.db.prepare('DELETE FROM sessions WHERE id = ?').run(sessionId);
      return false;
    }
    return true;
  }

  deleteSession(sessionId: string): void {
    this.db.prepare('DELETE FROM sessions WHERE id = ?').run(sessionId);
  }

  getDashboardSummary(user: BankAccount) {
    if (user.role === 'Customer') {
      const ownTxns = this.listTransactions({
        accountNumber: user.accountNumber,
        limit: 50,
      });
      const completed = ownTxns.filter((t) => t.status === 'Completed');
      const totalDeposited = completed
        .filter((t) => t.type === 'DEPOSIT' || t.type === 'OPENING_DEPOSIT')
        .reduce((sum, t) => sum + t.amount, 0);
      const totalWithdrawn = completed
        .filter((t) => t.type === 'WITHDRAWAL')
        .reduce((sum, t) => sum + t.amount, 0);

      return {
        role: user.role,
        account: user,
        metrics: {
          availableBalance: user.balance,
          totalDeposited: Number(totalDeposited.toFixed(2)),
          totalWithdrawn: Number(totalWithdrawn.toFixed(2)),
          transactionCount: ownTxns.length,
          lowBalanceAlert: isLowBalance(user.balance),
        },
        recentTransactions: ownTxns.slice(0, 10),
        lowBalanceAccounts: isLowBalance(user.balance) ? [user] : [],
      };
    }

    const allAccounts = this.listAccounts();
    const activeAccounts = allAccounts.filter((a) => a.status === 'Active');
    const closedAccounts = allAccounts.filter((a) => a.status === 'Closed');
    const totalBalance = activeAccounts.reduce((s, a) => s + a.balance, 0);
    const totalCustomers = activeAccounts.filter((a) => a.role === 'Customer').length;
    const totalStaff = activeAccounts.filter(
      (a) => a.role === 'Cashier' || a.role === 'AccountOfficer'
    ).length;
    const totalAdmins = activeAccounts.filter((a) => a.role === 'Admin').length;
    const lowBalanceAccounts = activeAccounts.filter((a) =>
      isLowBalance(a.balance)
    );
    const recentTransactions = this.listTransactions({ limit: 15 });

    const allTxns = this.listTransactions({ limit: 500 });
    const completedTxns = allTxns.filter((t) => t.status === 'Completed');
    const totalDepositsVolume = completedTxns
      .filter((t) => t.type === 'DEPOSIT' || t.type === 'OPENING_DEPOSIT')
      .reduce((s, t) => s + t.amount, 0);
    const totalWithdrawalsVolume = completedTxns
      .filter((t) => t.type === 'WITHDRAWAL')
      .reduce((s, t) => s + t.amount, 0);

    const roleBreakdown = (
      ['Admin', 'Cashier', 'AccountOfficer', 'Customer'] as UserRole[]
    ).map((r) => {
      const subset = activeAccounts.filter((a) => a.role === r);
      return {
        role: r,
        count: subset.length,
        balance: Number(subset.reduce((s, a) => s + a.balance, 0).toFixed(2)),
      };
    });

    return {
      role: user.role,
      account: user,
      metrics: {
        totalAccounts: allAccounts.length,
        activeAccounts: activeAccounts.length,
        closedAccounts: closedAccounts.length,
        totalBalance: Number(totalBalance.toFixed(2)),
        totalCustomers,
        totalStaff,
        totalAdmins,
        totalTransactions: allTxns.length,
        lowBalanceCount: lowBalanceAccounts.length,
        totalDepositsVolume: Number(totalDepositsVolume.toFixed(2)),
        totalWithdrawalsVolume: Number(totalWithdrawalsVolume.toFixed(2)),
      },
      roleBreakdown,
      lowBalanceAccounts,
      recentTransactions,
      auditLogs:
        user.role === 'Admin' || user.role === 'AccountOfficer'
          ? this.listAuditLogs(25)
          : [],
    };
  }
}
