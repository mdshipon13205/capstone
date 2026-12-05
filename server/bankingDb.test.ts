import test from 'node:test';
import assert from 'node:assert/strict';
import { BankingDatabase } from './db';
import { hashPassword, signToken, verifyPassword, verifyToken } from './security';

test('scrypt password hashing and verification work securely', () => {
  const hash = hashPassword('Bank@2026');
  assert.ok(hash.includes(':'));
  assert.equal(verifyPassword('Bank@2026', hash), true);
  assert.equal(verifyPassword('Wrong@2026', hash), false);
});

test('HMAC token signing verifies purpose and expiration', () => {
  const token = signToken(
    { sid: 's1', accountNumber: 1001, role: 'Admin', purpose: 'session' },
    60_000
  );
  const decoded = verifyToken(token, 'session');
  assert.ok(decoded);
  assert.equal(decoded?.accountNumber, 1001);
  assert.equal(verifyToken(token, 'reset'), null);
});

test('seeds original 5 accounts and enforces atomic deposits & withdrawals', () => {
  const db = new BankingDatabase(':memory:');
  const accounts = db.listAccounts();
  assert.equal(accounts.length, 5);
  assert.equal(accounts[0].accountNumber, 1001);
  assert.equal(accounts[0].role, 'Admin');
  assert.equal(accounts[4].accountNumber, 1005);
  assert.equal(accounts[4].balance, 300);

  // Low balance check (< $500)
  const lowBalance = db.listAccounts({ lowBalanceOnly: true });
  assert.equal(lowBalance.length, 1);
  assert.equal(lowBalance[0].accountNumber, 1005);

  // Deposit to #1005 ($300 + $250 = $550 -> clears low balance)
  const depReceipt = db.depositAtomic({
    accountNumber: 1005,
    amount: 250,
    actorAccountNumber: 1002,
    actorName: 'Samiul Islam',
    actorRole: 'Cashier',
  });
  assert.equal(depReceipt.previousBalance, 300);
  assert.equal(depReceipt.newBalance, 550);
  assert.equal(depReceipt.lowBalanceWarning, false);

  // Insufficient withdrawal fails cleanly without changing balance
  assert.throws(
    () =>
      db.withdrawAtomic({
        accountNumber: 1005,
        amount: 900,
        actorAccountNumber: 1005,
        actorName: 'Karim Mia',
        actorRole: 'Customer',
      }),
    /Insufficient balance/i
  );
  assert.equal(db.getAccountByNumber(1005)?.balance, 550);

  // Valid withdrawal below $500 triggers low balance warning
  const wReceipt = db.withdrawAtomic({
    accountNumber: 1005,
    amount: 200,
    actorAccountNumber: 1005,
    actorName: 'Karim Mia',
    actorRole: 'Customer',
  });
  assert.equal(wReceipt.newBalance, 350);
  assert.equal(wReceipt.lowBalanceWarning, true);

  // Close account #1005 and verify future deposit is blocked
  const closed = db.closeAccountAtomic(1005, {
    accountNumber: 1001,
    name: 'Ikhtiar Ahmed',
    role: 'Admin',
  });
  assert.equal(closed.status, 'Closed');
  assert.throws(
    () =>
      db.depositAtomic({
        accountNumber: 1005,
        amount: 50,
        actorAccountNumber: 1001,
        actorName: 'Ikhtiar Ahmed',
        actorRole: 'Admin',
      }),
    /ACCOUNT_CLOSED/
  );
});
