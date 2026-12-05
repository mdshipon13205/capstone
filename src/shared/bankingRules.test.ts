import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LOW_BALANCE_LIMIT,
  isValidName,
  isLeapYear,
  isValidDOB,
  normalizeGender,
  isValidPhone,
  isValidEmail,
  validatePasswordStrength,
  isValidUsername,
  verifySufficientBalance,
  isLowBalance,
  sanitizeAddress,
} from './bankingRules';

test('validates names with letters and spaces only', () => {
  assert.equal(isValidName('Ikhtiar Ahmed'), true);
  assert.equal(isValidName('Rahim'), true);
  assert.equal(isValidName('Rahim123'), false);
  assert.equal(isValidName('   '), false);
  assert.equal(isValidName('John_Doe'), false);
});

test('validates leap years and DD/MM/YYYY dates strictly', () => {
  assert.equal(isLeapYear(2024), true);
  assert.equal(isLeapYear(2000), true);
  assert.equal(isLeapYear(1900), false);
  assert.equal(isValidDOB('29/02/2024'), true);
  assert.equal(isValidDOB('29/02/2023'), false);
  assert.equal(isValidDOB('31/04/2022'), false);
  assert.equal(isValidDOB('10/05/2003'), true);
  assert.equal(isValidDOB('2003-05-10'), false);
});

test('normalizes gender inputs', () => {
  assert.equal(normalizeGender('M'), 'Male');
  assert.equal(normalizeGender('female'), 'Female');
  assert.equal(normalizeGender('O'), 'Other');
  assert.equal(normalizeGender('Unknown'), null);
});

test('validates 11-digit phone numbers', () => {
  assert.equal(isValidPhone('01711000001'), true);
  assert.equal(isValidPhone('0171100000'), false);
  assert.equal(isValidPhone('0171100000a'), false);
});

test('validates standard and multi-domain hyphenated emails', () => {
  assert.equal(isValidEmail('admin@bank.com'), true);
  assert.equal(isValidEmail('253-35-156@diu.edu.bd'), true);
  assert.equal(isValidEmail('bad..email@gmail.com'), false);
  assert.equal(isValidEmail('bad@domain'), false);
  assert.equal(isValidEmail('bad,comma@gmail.com'), false);
});

test('enforces password complexity (length >= 6, upper, lower, symbol)', () => {
  assert.equal(validatePasswordStrength('Admin@123').valid, true);
  assert.equal(validatePasswordStrength('short@A').valid, true);
  assert.equal(validatePasswordStrength('Ab@1').valid, false);
  assert.equal(validatePasswordStrength('admin@123').valid, false);
  assert.equal(validatePasswordStrength('ADMIN@123').valid, false);
  assert.equal(validatePasswordStrength('Admin1234').valid, false);
});

test('validates usernames and CSV address sanitization', () => {
  assert.equal(isValidUsername('customer1'), true);
  assert.equal(isValidUsername('abc'), false);
  assert.equal(isValidUsername('has space'), false);
  assert.equal(sanitizeAddress('Ashulia, Dhaka'), 'Ashulia; Dhaka');
});

test('verifies sufficient balance and $500 low balance threshold', () => {
  assert.equal(LOW_BALANCE_LIMIT, 500);
  assert.equal(isLowBalance(499.99), true);
  assert.equal(isLowBalance(500.0), false);
  assert.equal(verifySufficientBalance(500, 500).ok, true);
  assert.equal(verifySufficientBalance(300, 300.01).ok, false);
  assert.equal(verifySufficientBalance(300, 0).ok, false);
  assert.equal(verifySufficientBalance(300, -50).ok, false);
});
